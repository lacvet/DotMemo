import type * as T from '../../shared/types'
import { squeeze, written } from '../../shared/spacing'
import { plainLine } from '../../shared/task-scan'
import type { AppContext } from '../context'
import { chunk, likeEscape, qs, type Row } from '../db/sqlite'
import { entryWhere } from './search-where'

const STATUS: Record<string, T.EntryStatus> = {
  active: 'Active', 진행: 'Active', waiting: 'Waiting', 대기: 'Waiting', done: 'Done', complete: 'Done', completed: 'Done', 완료: 'Done', hold: 'Hold', paused: 'Hold', 보류: 'Hold'
}
const PRIORITY: Record<string, T.EntryPriority> = {
  low: 'Low', 낮음: 'Low', normal: 'Normal', medium: 'Normal', 보통: 'Normal', high: 'High', 높음: 'High', critical: 'Critical', urgent: 'Critical', 긴급: 'Critical'
}
export const parseStatus = (s?: string | null): T.EntryStatus | undefined => STATUS[(s ?? '').trim().toLowerCase()]
export const parsePriority = (s?: string | null): T.EntryPriority | undefined => PRIORITY[(s ?? '').trim().toLowerCase()]

export interface ParsedQuery {
  terms: string[]
  /** 따옴표로 묶어 띄어쓰기까지 그대로 찾을 말 */
  exact: string[]
  /** -단어. 제목과 본문 어디에도 없어야 한다 */
  not: string[]
  title: string[]
  body: string[]
  project?: string
  tag?: string
  after?: string
  before?: string
  due?: string
  updatedAfter?: string
  updatedBefore?: string
  status?: T.EntryStatus
  priority?: T.EntryPriority
  favorite: boolean
  attachment: boolean
  archive: 'active' | 'archived' | 'all'
}

const KEYS: Record<string, string> = { 프로젝트: 'project', 태그: 'tag', 제목: 'title', 본문: 'body', 부터: 'after', 까지: 'before', 기한: 'due', 상태: 'status', 우선순위: 'priority', 포함: 'has', 표시: 'is' }
/** 구버전 검색 연산자를 모두 지원하고, 따옴표로 묶은 구문 검색을 추가했다 */
export function parseQuery(raw: string): ParsedQuery {
  const q: ParsedQuery = { terms: [], exact: [], not: [], title: [], body: [], favorite: false, attachment: false, archive: 'active' }
  const re = /(?:([a-z-]+|[가-힣]+):)?(?:(-?)"([^"]*)"|(\S+))/gi
  for (const m of raw.matchAll(re)) {
    const key = m[1] && (KEYS[m[1]] ?? m[1].toLowerCase())
    const v = (m[3] ?? m[4] ?? '').trim()
    if (!v) continue
    if (!key && (m[2] || /^-[^-\d]/.test(v))) {
      const word = m[2] ? v : v.slice(1)
      q.not.push(word)
      continue
    }
    if (m[3] !== undefined) q.exact.push(v, m[0])
    const date = /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined
    switch (key) {
      case undefined: q.terms.push(v); break
      case 'project': q.project = v; break
      case 'tag': q.tag = v.replace(/^#/, ''); break
      case 'title': q.title.push(v); break
      case 'body': case 'content': q.body.push(v); break
      case 'after': q.after = date; break
      case 'before': q.before = date; break
      case 'due': q.due = date; break
      case 'updated-after': q.updatedAfter = date; break
      case 'updated-before': q.updatedBefore = date; break
      case 'status': q.status = parseStatus(v); break
      case 'priority': q.priority = parsePriority(v); break
      case 'has': if (/^(attachment|첨부)/i.test(v)) q.attachment = true; break
      case 'is':
        if (/^(favorite|즐겨찾기)/i.test(v)) q.favorite = true
        else if (/^(archived|보관)/i.test(v)) q.archive = 'archived'
        else if (/^(all|전체)/i.test(v)) q.archive = 'all'
        break
      default: q.terms.push(m[0]) // http://… 처럼 연산자가 아닌 콜론
    }
  }
  return q
}

/** 점수를 매길 기록의 수 */
const MAX_ROWS = 1000

export class SearchRepo {
  constructor(private ctx: AppContext) {}

  /**
   * FTS5(unicode61)는 한글을 어절 단위로만 색인하므로 '회의록을'에서 '의록'을 찾지 못한다.
   * 모든 검색어의 부분 일치(LIKE)를 기준으로 삼고, 제목 일치 > FTS 순위 > 최신순으로 정렬한다.
   * 띄어쓰기만 다른 기록은 글자 그대로 맞는 기록이 모두 나온 뒤에 놓는다.
   */
  query(q: T.SearchQuery): T.SearchHit[] {
    const p = parseQuery(q.text ?? '')
    const { db } = this.ctx
    const mode = q.textMode ?? 'all'
    const titleTerms = [...p.title, ...(mode === 'title' ? p.terms : [])]
    const bodyTerms = [...p.body, ...(mode === 'content' ? p.terms : [])]
    const anyTerms = mode === 'all' ? p.terms : []
    const where = ['e.deleted_at IS NULL']
    const v: (string | number)[] = []
    const like = (s: string): string => `%${likeEscape(s)}%`
    const literal = (cols: string[]): string => `(${cols.map((c) => `${c} LIKE ? ESCAPE '\\'`).join(' OR ')})`
    const loose = (t: string): string | null => (p.exact.includes(t) ? null : squeeze(t))
    /** 띄어쓰기만 다른 것까지 받는 조건. 빈칸을 빼는 일은 앞 글자들이 차례로 나오는 글에만 한다 */
    const wide = (cols: string[], t: string): [sql: string, args: string[]] => {
      const s = loose(t)
      if (!s) return [literal(cols), cols.map(() => like(t))]
      const apart = `%${[...s].slice(0, 8).map(likeEscape).join('%')}%`
      return [`(${cols.map((c) => `(${c} LIKE ? ESCAPE '\\' AND replace(${c}, ' ', '') LIKE ? ESCAPE '\\')`).join(' OR ')})`, cols.flatMap(() => [apart, like(s)])]
    }
    /** 글자 그대로 맞는지 */
    const same: string[] = []
    const sameArgs: string[] = []
    const need = (cols: string[], list: string[]): void => {
      for (const t of list) {
        const [sql, args] = wide(cols, t)
        where.push(sql)
        v.push(...args)
        if (!loose(t)) continue
        same.push(literal(cols))
        sameArgs.push(...cols.map(() => like(t)))
      }
    }
    need(['e.title', 'e.content'], anyTerms)
    need(['e.title'], titleTerms)
    need(['e.content'], bodyTerms)
    for (const t of p.not) { where.push(`NOT (e.title LIKE ? ESCAPE '\\' OR e.content LIKE ? ESCAPE '\\')`); v.push(like(t), like(t)) }
    const entry = entryWhere(db, p, q)
    where.push(...entry.where)
    v.push(...entry.args)
    const arch = p.archive !== 'active' ? p.archive : (q.archiveMode ?? 'active')
    if (!v.length && where.length <= 2 && !(q.favoriteOnly || p.favorite || q.hasAttachment || p.attachment || arch !== 'active')) return []

    const terms = [...anyTerms, ...titleTerms, ...bodyTerms]
    const lower = terms.map((t) => t.toLowerCase())
    const phrase = lower.join(' ')
    // 본문까지 들고 정렬하면 느리다. 본문은 보여 줄 기록만 나중에 읽는다
    const pick = (more: string, order: string, extra: string[] = []): Row[] =>
      db.all(
        `SELECT e.rowid AS rid, e.id, e.title, e.icon, e.entry_date, e.project_id, p.name AS project_name, e.status, e.priority,
                e.is_favorite, e.is_archived, e.updated_at, EXISTS(SELECT 1 FROM attachments a WHERE a.entry_id = e.id) AS has_attachment, ${same.join(' AND ') || '1'} AS same
         FROM entries e LEFT JOIN projects p ON p.id = e.project_id WHERE ${[...where, more].filter(Boolean).join(' AND ')} ORDER BY same DESC, ${order}e.updated_at DESC LIMIT ${MAX_ROWS}`, [...sameArgs, ...v, ...extra])
    const found = new Map(pick('', '').map((r) => [r.id as string, r]))
    // 흔한 낱말이면 최근 것만 뽑힌다. 제목에 낱말이 있는 오래된 기록을 따로 더 찾는다
    if (found.size === MAX_ROWS && terms.length) {
      const inTitle = terms.map((t) => wide(['e.title'], t))
      const exactly = terms.map(() => literal(['e.title'])).join(' OR ')
      for (const r of pick(`(${inTitle.map(([sql]) => sql).join(' OR ')})`, `LOWER(TRIM(e.title)) = ? DESC, (${exactly}) DESC, `, [...inTitle.flatMap(([, args]) => args), phrase, ...terms.map(like)])) found.set(r.id, r)
    }
    const rank = this.ftsRank(anyTerms)
    const top = [...found.values()]
      .map((r) => {
        const flat = (s: string): string => (r.same ? s : s.replaceAll(' ', ''))
        const title = flat(String(r.title).trim().toLowerCase())
        let score = (rank.get(r.rid) ?? 0) + (phrase && title === flat(phrase) ? 100 : 0)
        for (const t of lower.map(flat)) if (title.includes(t)) score += title.startsWith(t) ? 60 : 40
        return { r, score }
      })
      .sort((a, b) => b.r.same - a.r.same || b.score - a.score || b.r.updated_at.localeCompare(a.r.updated_at))
      .slice(0, q.limit ?? 50)
    const contents = new Map<string, string>()
    for (const ids of chunk(top.map(({ r }) => r.id as string)))
      for (const r of db.all(`SELECT id, content FROM entries WHERE id IN (${qs(ids.length)})`, ids)) contents.set(r.id, r.content)
    return top.map(({ r, score }): T.SearchHit => {
      const content = contents.get(r.id) ?? ''
      // 색을 칠하고 그 자리로 갈 수 있게, 띄어쓰기만 다른 기록은 실제로 적힌 글을 돌려준다
      const as = (text: string, t: string): string | null => (loose(t) ? written(text, t) : null)
      const words = r.same ? terms : terms.map((t) => as(content, t) ?? as(r.title, t) ?? t)
      return {
        entryId: r.id, title: r.title, icon: r.icon || null, snippet: snippet(content, words.map((t) => t.toLowerCase())), terms: words, titleTerms: terms.map((t) => as(r.title, t) ?? t), spaced: !r.same,
        entryDate: r.entry_date, projectId: r.project_id, projectName: r.project_name, status: parseStatus(r.status) ?? 'Active', priority: parsePriority(r.priority) ?? 'Normal',
        isFavorite: !!r.is_favorite, isArchived: !!r.is_archived, hasAttachment: !!r.has_attachment, score
      }
    })
  }

  private ftsRank(terms: string[]): Map<number, number> {
    const m = new Map<number, number>()
    const match = terms.map((t) => `"${t.replace(/"/g, '')}"*`).join(' ')
    if (!match) return m
    try {
      for (const r of this.ctx.db.all('SELECT rowid AS rid, bm25(entries_fts, 5.0, 1.0) AS rank FROM entries_fts WHERE entries_fts MATCH ? LIMIT 1000', [match])) m.set(r.rid, Math.min(30, -r.rank))
    } catch (e) {
      console.warn('[search] FTS 순위 생략', e)
    }
    return m
  }

  rebuild(): void {
    this.ctx.db.exec("INSERT INTO entries_fts(entries_fts) VALUES('rebuild')")
  }
}

function snippet(content: string, terms: string[]): string {
  const lines = content.split(/\r?\n/)
  const hit = lines.findIndex((l) => terms.some((t) => l.toLowerCase().includes(t)))
  const text = lines.slice(Math.max(0, hit), Math.max(0, hit) + 4).map((l) => plainLine(l.trim())).filter(Boolean).join(' ')
  const at = Math.max(0, ...terms.slice(0, 1).map((t) => text.toLowerCase().indexOf(t)))
  const start = Math.max(0, at - 40)
  return (start ? '…' : '') + text.slice(start, start + 160) + (text.length > start + 160 ? '…' : '')
}
