import { titleDate } from '../../shared/day-title'
import type * as T from '../../shared/types'
import { plainLine } from '../../shared/task-scan'
import type { AppContext } from '../context'
import { likeEscape, type Row, type Sqlite } from '../db/sqlite'
import { tr } from '../../shared/i18n'
import { todaySeed } from './entries'

/** [[제목]], [[제목|표시]], [[제목#헤딩]]. 편집기처럼 '[완료] 견적'같이 대괄호가 든 제목도 읽는다 */
export const WIKI = /\[\[((?:(?!\[\[|\]\])[^\r\n])+)\]\]/g
/** 링크 안에 적으면 다른 제목으로 읽히는 제목. 적으면 이름을 되돌려도 링크가 돌아오지 않는다 */
export const UNLINKABLE = /\||\[\[|\]\]|\]$/
/** 이 제목을 링크에 적을 수 없는 이유. 적을 수 있으면 null */
function whyNot(title: string): string | null {
  const t = title.trim()
  if (!UNLINKABLE.test(t)) return null
  return t.includes('|') ? tr('‘|’가 든 제목은 링크로 적을 수 없습니다.') : t.includes('[[') ? tr('‘[[’가 든 제목은 링크로 적을 수 없습니다.') : t.endsWith(']') ? tr('‘]’로 끝나는 제목은 링크로 적을 수 없습니다.') : tr('‘]]’가 든 제목은 링크로 적을 수 없습니다.')
}
export function wikiTargets(content: string): string[] {
  return [...content.matchAll(WIKI)].map((m) => targetOf(m[1]!)).filter(Boolean)
}
function targetOf(inner: string): string {
  return inner.split('|')[0]!.trim()
}
/** 본문에서 바꿀 자리와 넣을 글 */
export interface Edit { from: number; to: number; text: string }
export function applyEdits(text: string, edits: readonly Edit[]): string {
  let out = ''
  let at = 0
  for (const e of edits) {
    out += text.slice(at, e.from) + e.text
    at = e.to
  }
  return out + text.slice(at)
}
/** 옛 제목(소문자) → 새 제목. 대소문자만 달라진 제목은 링크가 그대로 통하므로 빼고, 링크에 적을 수 없는 제목이면 링크를 그대로 둔다 */
export function renameMap(pairs: Iterable<readonly [from: string, to: string]>): Map<string, string> {
  const to = new Map<string, string>()
  for (const [a, b] of pairs) if (a.trim() && b.trim() && a.trim().toLowerCase() !== b.trim().toLowerCase() && !UNLINKABLE.test(b.trim())) to.set(a.trim().toLowerCase(), b.trim())
  return to
}
/** 바뀐 제목을 가리키는 링크에서 고칠 자리. 새 제목이 다른 기록의 옛 제목과 같아도 링크는 한 번만 바뀐다. sharp는 '회의 #1'처럼 #이 든 제목(소문자)이다 */
export function linkEdits(content: string, to: ReadonlyMap<string, string>, sharp: ReadonlySet<string>): Edit[] {
  if (!to.size) return []
  return [...content.matchAll(WIKI)].flatMap((m) => {
    const target = m[1]!.split('|')[0]!
    const from = m.index + 2
    const whole = to.get(target.trim().toLowerCase())
    if (whole !== undefined) return [{ from, to: from + target.length, text: whole }]
    const at = target.indexOf('#')
    if (at < 0 || sharp.has(target.trim().toLowerCase())) return []
    // [[제목#절]]은 제목의 글자만 바꾼다. 새 제목에도 #이 있으면 어디까지가 제목인지 알 수 없어 그대로 둔다
    const base = target.slice(0, at)
    const part = to.get(base.trim().toLowerCase())
    if (part === undefined || part.includes('#')) return []
    return [{ from: from + base.length - base.trimStart().length, to: from + base.trimEnd().length, text: part }]
  })
}
/** 날짜만 적은 제목을 앱이 적는 다른 모양: '2026년 12월 23일'이면 '2026-12-23' */
export function dayForms(title: string): string[] {
  const day = titleDate(title)
  return day ? [todaySeed(day, 'ko').title, day].filter((f) => f !== title.trim()) : []
}
/** 그날의 일지이면 날짜. 날짜만 적은 제목이라도 다른 날의 기록이면 일지가 아니다(EntryRepo.findByTitle과 같다) */
export function journalDay(title: string, date: unknown): string | null {
  const day = titleDate(title)
  return day === date ? day : null
}
/** 이 제목의 기록을 가리키는 링크가 있는지 */
function pointsTo(text: string, title: string, sharp: ReadonlySet<string>): boolean {
  return linkEdits(text, new Map([[title.toLowerCase(), '']]), sharp).length > 0
}
/** 지금 있는 기록의 제목 가운데 #이 든 것(소문자) */
export function sharpTitles(db: Sqlite): Set<string> {
  return new Set(db.all<{ title: string }>("SELECT title FROM entries WHERE deleted_at IS NULL AND title LIKE '%#%'").map((r) => r.title.trim().toLowerCase()))
}

/** 제목과 겹치지 않는 열쇠. 날짜를 적은 모양이 달라도 같은 일지를 찾는다 */
const dayKey = (day: string): string => `\n${day}`

export class LinkRepo {
  constructor(private ctx: AppContext) {}

  /** 제목(소문자) → 기록. 같은 제목이면 최근 수정 기록 우선 */
  private titleMap(): Map<string, Row> {
    const m = new Map<string, Row>()
    for (const r of this.ctx.db.all('SELECT id, title, icon, project_id, entry_date FROM entries WHERE deleted_at IS NULL ORDER BY updated_at')) {
      const t = String(r.title).trim().toLowerCase()
      if (t) m.set(t, r)
      const day = journalDay(t, r.entry_date)
      if (day) m.set(dayKey(day), r)
    }
    return m
  }
  private lookup(titles: Map<string, Row>, target: string): Row | undefined {
    const head = target.split('#')[0]!.trim()
    const day = titleDate(head)
    return titles.get(target.toLowerCase()) ?? titles.get(head.toLowerCase()) ?? (day ? titles.get(dayKey(day)) : undefined)
  }

  forEntry(id: string): T.EntryLinks {
    const self = this.ctx.db.get('SELECT id, title, content, entry_date FROM entries WHERE id = ?', [id])
    const out: T.EntryLinks = { backlinks: [], outgoing: [], unresolved: [], unlinkedMentions: [] }
    if (!self) return out
    const titles = this.titleMap()
    const seen = new Set<string>()
    for (const t of wikiTargets(self['content'])) {
      if (seen.has(t.toLowerCase())) continue
      seen.add(t.toLowerCase())
      const r = this.lookup(titles, t)
      if (!r) out.unresolved.push(t)
      else if (r['id'] !== id && !out.outgoing.some((o) => o.entryId === r['id'])) out.outgoing.push(this.item(r, `[[${t}]]`))
    }
    const title = String(self['title']).trim()
    if (title.length < 1) return out
    // 일지를 가리키는 링크는 날짜를 어느 모양으로 적었어도 찾는다
    const forms = [title, ...(journalDay(title, self['entry_date']) ? dayForms(title) : [])]
    const rows = this.ctx.db.all(
      `SELECT id, title, icon, entry_date, content FROM entries WHERE deleted_at IS NULL AND id <> ? AND (${forms.map(() => "content LIKE ? ESCAPE '\\'").join(' OR ')}) ORDER BY entry_date DESC LIMIT 200`,
      [id, ...forms.map((f) => `%${likeEscape(f)}%`)])
    const low = new Set(forms.map((f) => f.toLowerCase()))
    for (const r of rows) {
      const linked = wikiTargets(r.content).map((t) => (low.has(t.toLowerCase()) ? t : t.split('#')[0]!.trim())).find((t) => low.has(t.toLowerCase()))
      if (linked) { if (out.backlinks.length < 50) out.backlinks.push(this.item(r, context(r.content, linked, true))) }
      else if (title.length >= 2 && out.unlinkedMentions.length < 20) out.unlinkedMentions.push(this.item(r, context(r.content, forms.find((f) => String(r.content).toLowerCase().includes(f.toLowerCase())) ?? title, false)))
    }
    return out
  }
  private item(r: Row, ctx: string): T.LinkItem {
    return { entryId: r['id'], title: r['title'], icon: r['icon'] || null, entryDate: r['entry_date'], context: ctx }
  }

  graph(): T.GraphData {
    const titles = this.titleMap()
    const nodes = new Map<string, T.GraphData['nodes'][number]>()
    for (const r of this.ctx.db.all('SELECT id, title, icon, project_id FROM entries WHERE deleted_at IS NULL AND is_archived = 0'))
      nodes.set(r.id, { id: r.id, title: r.title, icon: r.icon || null, projectId: r.project_id, degree: 0 })
    const edges = new Map<string, { source: string; target: string }>()
    const link = (a: string, b: string): void => {
      if (a === b || !nodes.has(a) || !nodes.has(b)) return
      const k = `${a}>${b}`
      if (edges.has(k)) return
      edges.set(k, { source: a, target: b })
      nodes.get(a)!.degree++
      nodes.get(b)!.degree++
    }
    for (const r of this.ctx.db.all("SELECT id, content FROM entries WHERE deleted_at IS NULL AND content LIKE '%[[%'"))
      for (const t of wikiTargets(r.content)) {
        const hit = this.lookup(titles, t)
        if (hit) link(r.id, hit['id'])
      }
    for (const r of this.ctx.db.all('SELECT id, parent_id FROM entries WHERE parent_id IS NOT NULL AND deleted_at IS NULL')) link(r.parent_id, r.id)
    return { nodes: [...nodes.values()], edges: [...edges.values()] }
  }

  /** 다른 기록이 가리키는 기록. 그래프를 통째로 화면에 옮기지 않으려고 id만 고른다 */
  targets(): string[] {
    return [...new Set(this.graph().edges.map((e) => e.target))]
  }

  /** 이 제목을 적은 링크가 있을 수 있는 기록 */
  private mentioning(...titles: string[]): { id: string; content: string }[] {
    return this.ctx.db.all<{ id: string; content: string }>(`SELECT id, content FROM entries WHERE deleted_at IS NULL AND (${titles.map(() => "content LIKE ? ESCAPE '\\'").join(' OR ')})`, titles.map((t) => `%[[${likeEscape(t.trim())}%`))
  }
  /** 제목 변경 시 갱신할 (기록 id, 새 본문) 목록 */
  renamed(
    oldTitle: string, newTitle: string, /** 그 기록의 날짜 */ date?: string | null
  ): { items: { id: string; content: string }[]; kept: number; why: string | null; undo: T.RenameUndo } {
    const [from, next] = [oldTitle.trim(), newTitle.trim()]
    const undo: T.RenameUndo = { from, to: next, entries: [] }
    const items: { id: string; content: string }[] = []
    if (!from || !next || from.toLowerCase() === next.toLowerCase()) return { items, kept: 0, why: null, undo }
    // 같은 날짜를 다른 모양으로 적은 링크도 이 일지를 열었다. 그날의 다른 일지가 남아 있으면 그쪽으로 이어지므로 그대로 둔다
    const titles = journalDay(from, date) ? this.titleMap() : null
    const also = titles ? dayForms(from).filter((f) => !this.lookup(titles, f)) : []
    const to = renameMap([from, ...also].map((f) => [f, next] as const))
    const sharp = sharpTitles(this.ctx.db)
    let kept = 0
    for (const { id, content } of this.mentioning(from, ...also, next)) {
      const after = applyEdits(content, linkEdits(content, to, sharp))
      if (after !== content) items.push({ id, content: after })
      if ([from, ...also].some((f) => pointsTo(after, f, sharp))) kept++
      // 링크는 한 줄 안에 있고 줄 수는 바뀌지 않는다
      const old = content.split('\n')
      const lines = after.split('\n').flatMap((now, i): [string, string][] => (pointsTo(now, next, sharp) ? [[now, old[i]!]] : []))
      if (lines.length) undo.entries.push({ id, lines })
    }
    return { items, kept, why: kept ? (whyNot(next) ?? tr('‘#’이 든 제목은 ‘[[제목#절]]’처럼 절까지 적은 링크로 쓸 수 없습니다.')) : null, undo }
  }
  /** 바꾼 제목을 되돌릴 때 갱신할 목록. 전부터 새 제목을 적어 둔 링크는 그대로 둔다. left는 어느 쪽인지 알 수 없어 남긴 기록 수 */
  unrenamed(u: T.RenameUndo): { items: { id: string; content: string }[]; left: number } {
    const to = renameMap([[u.to, u.from]])
    const sharp = sharpTitles(this.ctx.db)
    const known = new Map(u.entries.map((e) => [e.id, e.lines]))
    // 새 제목을 쓰는 다른 기록이 있으면, 그 뒤에 적은 링크는 그 기록의 것일 수 있다
    const taken = !!this.ctx.db.get('SELECT 1 FROM entries WHERE deleted_at IS NULL AND lower(trim(title)) = lower(?)', [u.to])
    const items: { id: string; content: string }[] = []
    let left = 0
    for (const { id, content } of this.mentioning(u.to)) {
      const saved = known.get(id) ?? []
      const mixed = taken || saved.some(([, before]) => pointsTo(before, u.to, sharp))
      const lines = content.split('\n')
      const seen = new Map<string, number>()
      let unsure = false
      const back = lines.map((line) => {
        if (!pointsTo(line, u.to, sharp)) return line
        const was = saved.filter(([now]) => now === line).map(([, before]) => before)
        if (was.length && was.every((b) => b === was[0])) return was[0]!
        // 지금은 같은 글인 줄이 여럿이고 바꾸기 전에는 달랐다. 수가 그대로면 차례로 맞춘다
        if (was.length && was.length === lines.filter((l) => l === line).length) {
          const n = seen.get(line) ?? 0
          seen.set(line, n + 1)
          return was[n]!
        }
        if (!mixed) return applyEdits(line, linkEdits(line, to, sharp))
        unsure ||= saved.length > 0
        return line
      }).join('\n')
      if (unsure) left++
      if (back !== content) items.push({ id, content: back })
    }
    return { items, left }
  }
}

function context(content: string, title: string, linked: boolean): string {
  const needle = (linked ? `[[${title}` : title).toLowerCase()
  const line = content.split(/\r?\n/).find((l) => l.toLowerCase().includes(needle)) ?? ''
  const text = plainLine(line.trim())
  const at = text.toLowerCase().indexOf(title.toLowerCase())
  const s = Math.max(0, at - 40)
  return (s ? '…' : '') + text.slice(s, s + 120) + (text.length > s + 120 ? '…' : '')
}
