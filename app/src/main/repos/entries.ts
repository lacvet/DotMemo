import { lang, type Lang, tr } from '../../shared/i18n'
import { titleDate } from '../../shared/day-title'
import { randomUUID } from 'node:crypto'
import type * as T from '../../shared/types'
import { squeeze } from '../../shared/spacing'
import { countWords, derive, localDate, type Derived } from '../../shared/text'
import type { AppContext } from '../context'
import { chunk, likeEscape, qs, type Row } from '../db/sqlite'
import { MANY, type TagRepo } from './tags'
import type { Core } from '../core'
import { recoverReplace } from './replace'
import { previewLine } from '../../shared/task-scan'
import { syncTasks } from './tasks'
import { indexBlocks } from './blocks'
import { followVoices } from './voice'
import { stableId } from '../services/data/files'

const NAMES = ['id', 'title', 'entry_date', 'project_id', 'parent_id', 'icon', 'cover', 'status', 'priority',
  'is_pinned', 'is_favorite', 'is_archived', 'is_locked', 'word_count', 'word_goal', 'sort_order',
  'start_time', 'end_time', 'created_at', 'updated_at', 'deleted_at'] as const
const COLUMNS = NAMES.map((n) => `e.${n}`).join(', ')
const META = `${COLUMNS}, EXISTS(SELECT 1 FROM attachments a WHERE a.entry_id = e.id) AS has_attachment`

const STATUS_BY_LOWER = new Map(['Active', 'Waiting', 'Done', 'Hold'].map((s) => [s.toLowerCase(), s as T.EntryStatus]))
const PRIORITY_BY_LOWER = new Map(['Low', 'Normal', 'High', 'Critical'].map((s) => [s.toLowerCase(), s as T.EntryPriority]))

const SORT_SQL: Record<T.EntrySortKey, string> = {
  entryDate: 'e.entry_date',
  updatedAt: 'e.updated_at',
  createdAt: 'e.created_at',
  title: 'e.title COLLATE NOCASE',
  priority: "CASE e.priority WHEN 'Critical' THEN 3 WHEN 'High' THEN 2 WHEN 'Normal' THEN 1 ELSE 0 END",
  wordCount: 'e.word_count',
  manual: 'e.sort_order'
}

const COLS: Partial<Record<keyof T.EntryPatch, string>> = {
  title: 'title', content: 'content', entryDate: 'entry_date', startTime: 'start_time', endTime: 'end_time', projectId: 'project_id', parentId: 'parent_id',
  icon: 'icon', cover: 'cover', status: 'status', priority: 'priority', isPinned: 'is_pinned',
  isFavorite: 'is_favorite', isArchived: 'is_archived', isLocked: 'is_locked', wordGoal: 'word_goal', sortOrder: 'sort_order'
}
/**
 * 자동으로 만드는 하루 기록의 id와 첫 내용. 한국어 화면은 `2026년 12월 23일`, 다른 언어는 모두 `2026-12-23`이다.
 * 둘 다 titleDate가 읽고, 5.21까지의 앱도 일지로 알아본다. 보일 때는 showTitle이 화면의 언어로 바꾼다
 */
export const todayId = (date: string): string => stableId('today', date)
export function todaySeed(date: string, as: Lang = lang()): { title: string; content: string } {
  const [y, m, d] = date.split('-')
  const title = as === 'ko' ? `${y}년 ${m}월 ${d}일` : date
  return { title, content: `# ${title}\n\n` }
}
const summary = (content: string): Derived => derive(content, undefined, previewLine)
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const TIME_RE = /^(?:(?:[01]\d|2[0-3]):[0-5]\d|24:00)$/

export class EntryRepo {
  /** 본문 파생 정보 캐시. updated_at이 같으면 본문을 다시 읽지 않는다. */
  private derived = new Map<string, { stamp: string; d: Derived }>()

  constructor(
    private ctx: AppContext,
    private tags: TagRepo
  ) {}

  /** 앞부분의 글에 화면의 언어로 적은 말('표(…)')이 있어, 언어가 바뀌면 버린다 */
  forget(): void {
    this.derived.clear()
  }
  /** DB를 열거나 다른 연결이 고친 뒤 부른다 */
  resetCache(): void {
    this.left = null
    this.derived.clear()
    recoverReplace(this.ctx as Core)
  }
  /** 본문을 직접 쓴 뒤 부른다. 목록이 나중에 한꺼번에 읽지 않도록, 읽은 적이 있는 기록은 바로 다시 읽는다 */
  summarize(id: string, content: string): void {
    const r = this.derived.has(id) && this.ctx.db.get('SELECT updated_at FROM entries WHERE id = ?', [id])
    if (r) this.derived.set(id, { stamp: r['updated_at'], d: summary(content) })
  }

  list(f: T.EntryFilter = {}): T.EntrySummary[] {
    // 프로젝트·상위 기록·날짜로 좁힐 때는 +로 보관·삭제 색인을 막아 그쪽 색인을 쓰게 한다
    const u = f.unassigned || f.projectId || f.parentId || (f.dateFrom && f.dateTo) ? '+' : ''
    const where: string[] = [f.deleted ? 'e.deleted_at IS NOT NULL' : `${u}e.deleted_at IS NULL`]
    const p: (string | number)[] = []
    const inList = (col: string, vals: readonly string[]): void => {
      where.push(`${col} IN (${qs(vals.length)})`)
      p.push(...vals)
    }
    if (f.unassigned) where.push('e.project_id IS NULL')
    else if (f.projectId) {
      if (f.includeSubprojects) {
        where.push(`e.project_id IN (WITH RECURSIVE sub(id) AS (SELECT ? UNION SELECT p.id FROM projects p JOIN sub ON p.parent_id = sub.id) SELECT id FROM sub)`)
      } else where.push('e.project_id = ?')
      p.push(f.projectId)
    }
    if (f.parentId !== undefined) {
      if (f.parentId === null) where.push('e.parent_id IS NULL')
      else {
        where.push('e.parent_id = ?')
        p.push(f.parentId)
      }
    }
    if (f.tag) {
      // 상위 태그를 고르면 하위 태그(업무/개발)도 포함
      where.push(`EXISTS (SELECT 1 FROM entry_tags et JOIN tags t ON t.id = et.tag_id WHERE et.entry_id = e.id AND (t.name = ? OR t.name LIKE ? ESCAPE '\\'))`)
      const tag = f.tag.toLowerCase()
      p.push(tag, `${likeEscape(tag)}/%`)
    }
    if (f.dateFrom) { where.push('e.entry_date >= ?'); p.push(f.dateFrom) }
    if (f.dateTo) { where.push('e.entry_date <= ?'); p.push(f.dateTo) }
    if (f.status?.length) inList('e.status', f.status)
    if (f.priority?.length) inList('e.priority', f.priority)
    if (f.favorite) where.push('e.is_favorite = 1')
    if (f.pinned) where.push('e.is_pinned = 1')
    if (!f.deleted) {
      const arch = f.archived ?? 'exclude'
      if (arch === 'exclude') where.push(`${u}e.is_archived = 0`)
      else if (arch === 'only') where.push(`${u}e.is_archived = 1`)
    }
    if (f.text?.trim()) {
      const like = `%${likeEscape(f.text.trim())}%`
      where.push(`(e.title LIKE ? ESCAPE '\\' OR e.content LIKE ? ESCAPE '\\')`)
      p.push(like, like)
    }
    const dir = f.ascending ? 'ASC' : 'DESC'
    const sort = f.sort ?? 'entryDate'
    let order = `${SORT_SQL[sort]} ${sort === 'manual' ? 'ASC' : dir}, e.created_at ${dir}, e.id`
    if (f.deleted) order = 'e.deleted_at DESC'
    let sql = `SELECT ${COLUMNS} FROM entries e WHERE ${where.join(' AND ')} ORDER BY ${order}`
    if (f.limit) {
      sql += ' LIMIT ? OFFSET ?'
      p.push(f.limit, f.offset ?? 0)
    }
    const rows = this.ctx.db.many(sql, NAMES, p)
    const attached = this.attached(rows)
    for (const r of rows) r.has_attachment = attached.has(r.id)
    return this.hydrate(rows)
  }

  /** 첨부가 있는 기록. 목록이 길면 기록마다 확인하지 않고 색인을 한 번만 훑는다 */
  private attached(rows: Row[]): Set<string> {
    const { db } = this.ctx
    const parts = rows.length > MANY ? [db.all('SELECT DISTINCT entry_id FROM attachments')]
      : chunk(rows.map((r) => r.id as string)).map((ids) => db.all(`SELECT DISTINCT entry_id FROM attachments WHERE entry_id IN (${qs(ids.length)})`, ids))
    return new Set(parts.flat().map((r) => r.entry_id as string))
  }

  private hydrate(rows: Row[]): T.EntrySummary[] {
    const stale = rows.filter((r) => this.derived.get(r.id)?.stamp !== r.updated_at).map((r) => r.id as string)
    for (const ids of chunk(stale)) {
      for (const r of this.ctx.db.all(`SELECT id, updated_at, content FROM entries WHERE id IN (${qs(ids.length)})`, ids))
        this.derived.set(r.id, { stamp: r.updated_at, d: summary(r.content) })
    }
    const tags = this.tags.byEntries(rows.map((r) => r.id))
    return rows.map((r) => this.map(r, this.derived.get(r.id)!.d, tags.get(r.id) ?? []))
  }

  private left: string[] | null = null
  /** 아직 요약하지 않은 기록을 count개까지 요약해 둔다. 더 남았으면 true */
  warm(count: number): boolean {
    this.left ??= this.ctx.db.all('SELECT id FROM entries WHERE deleted_at IS NULL ORDER BY updated_at').map((r) => r.id)
    const ids: string[] = []
    while (this.left.length && ids.length < count) {
      const id = this.left.pop()!
      if (!this.derived.has(id)) ids.push(id)
    }
    if (ids.length)
      for (const r of this.ctx.db.all(`SELECT id, updated_at, content FROM entries WHERE id IN (${qs(ids.length)})`, ids)) this.derived.set(r.id, { stamp: r.updated_at, d: summary(r.content) })
    return this.left.length > 0
  }

  private map(r: Row, d: Derived, tags: T.Tag[]): T.EntrySummary {
    return {
      id: r.id, title: r.title, preview: d.preview, entryDate: String(r.entry_date).slice(0, 10), startTime: r.start_time || null, endTime: (r.start_time && r.end_time) || null,
      projectId: r.project_id, parentId: r.parent_id, icon: r.icon || null, cover: r.cover || null,
      status: STATUS_BY_LOWER.get(String(r.status ?? '').toLowerCase()) ?? 'Active',
      priority: PRIORITY_BY_LOWER.get(String(r.priority ?? '').toLowerCase()) ?? 'Normal',
      isPinned: !!r.is_pinned, isFavorite: !!r.is_favorite, isArchived: !!r.is_archived, isLocked: !!r.is_locked,
      wordCount: r.word_count, wordGoal: r.word_goal ?? null, sortOrder: r.sort_order, tags,
      taskTotal: d.taskTotal, taskDone: d.taskDone, firstImage: d.firstImage, hasAttachment: !!r.has_attachment,
      createdAt: r.created_at, updatedAt: r.updated_at, deletedAt: r.deleted_at ?? null
    }
  }

  /** 휴지통의 기록도 반환한다(미리보기용). deletedAt으로 구분한다. */
  get(id: string): T.Entry | null {
    const r = this.ctx.db.get(`SELECT ${META}, e.content FROM entries e WHERE e.id = ?`, [id])
    if (!r) return null
    const d = summary(r.content)
    this.derived.set(id, { stamp: r.updated_at, d })
    return { ...this.map(r, d, this.tags.byEntries([id]).get(id) ?? []), content: r.content }
  }

  require(id: string): T.Entry {
    const e = this.get(id)
    if (!e) throw new Error(tr('기록을 찾을 수 없습니다.'))
    return e
  }

  findByTitle(title: string): T.EntrySummary | null {
    const rows = this.ctx.db.all(
      `SELECT ${META} FROM entries e WHERE LOWER(e.title) = LOWER(?) AND e.deleted_at IS NULL ORDER BY e.updated_at DESC LIMIT 1`,
      [title.trim()]
    )
    // 날짜만 적은 제목은 적은 모양이 달라도 그날의 일지다: '2026-12-23'과 '2026년 12월 23일'
    const day = rows.length ? null : titleDate(title)
    const journal = day && this.ctx.db.all('SELECT id, title FROM entries WHERE entry_date = ? AND +deleted_at IS NULL ORDER BY +updated_at DESC', [day]).find((r) => titleDate(r.title ?? '') === day)
    return this.hydrate(journal ? this.ctx.db.all(`SELECT ${META} FROM entries e WHERE e.id = ?`, [journal.id]) : rows)[0] ?? null
  }

  suggest(query: string, limit = 20): T.EntrySummary[] {
    const q = query.trim()
    if (!q) return this.list({ sort: 'updatedAt', limit })
    const esc = likeEscape(q)
    const same = `e.title LIKE ? ESCAPE '\\'`
    // 띄어쓰기만 다른 제목은 글자 그대로 맞는 제목 아래에 놓는다
    const s = squeeze(q)
    return this.hydrate(
      this.ctx.db.all(
        `SELECT ${META} FROM entries e WHERE e.deleted_at IS NULL AND (${same}${s ? ` OR replace(e.title, ' ', '') LIKE ? ESCAPE '\\'` : ''})
         ORDER BY (LOWER(e.title) = LOWER(?)) DESC, (${same}) DESC, (${same}) DESC, e.updated_at DESC LIMIT ?`,
        [`%${esc}%`, ...(s ? [`%${likeEscape(s)}%`] : []), q, `${esc}%`, `%${esc}%`, limit]
      )
    )
  }

  create(data: T.EntryCreate): T.Entry {
    const id = data.id ?? randomUUID()
    const content = data.content ?? ''
    const { db } = this.ctx
    db.tx(() => {
      db.run(
        `INSERT INTO entries (id,title,content,entry_date,project_id,parent_id,icon,cover,status,priority,is_pinned,is_favorite,is_archived,word_count,word_goal,sort_order,start_time,end_time)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [id, data.title ?? '', content, this.date(data.entryDate ?? localDate()), data.projectId ?? null, data.parentId ?? null,
          data.icon ?? null, data.cover ?? null, data.status ?? 'Active', data.priority ?? 'Normal',
          +!!data.isPinned, +!!data.isFavorite, +!!data.isArchived, countWords(content), data.wordGoal ?? null, Date.now(),
          ...this.times(data.startTime ?? null, data.endTime ?? null)]
      )
      if (data.tags?.length) this.tags.setForEntry(id, data.tags)
      this.reindex(id, content)
    })
    this.ctx.changed('entries', [id])
    return this.require(id)
  }

  /** how: 본문의 낱말만 바꿔 줄 수가 그대로면 replaced. 녹음의 시각이 줄을 잃지 않는다 */
  update(id: string, patch: T.EntryPatch, how: 'edited' | 'replaced' = 'edited'): T.Entry {
    this.apply(id, patch, how)
    this.ctx.changed(Object.keys(patch).every((k) => k === 'content') ? 'content' : 'entries', [id])
    if (patch.tags) this.ctx.changed('tags')
    return this.require(id)
  }

  updateMany(ids: string[], patch: T.EntryPatch): void {
    this.ctx.db.tx(() => ids.forEach((id) => this.apply(id, patch, 'edited')))
    this.ctx.changed('entries', ids)
    if (patch.tags) this.ctx.changed('tags')
  }

  private apply(id: string, patch: T.EntryPatch, how: 'edited' | 'replaced'): void {
    const { db } = this.ctx
    const cur = db.get('SELECT * FROM entries WHERE id = ?', [id])
    if (!cur) throw new Error(tr('기록을 찾을 수 없습니다.'))
    if (patch.parentId) this.assertNoCycle(id, patch.parentId)
    const sets: string[] = []
    const vals: (string | number | null)[] = []
    if (patch.startTime !== undefined || patch.endTime !== undefined) {
      const start = patch.startTime === undefined ? cur['start_time'] : patch.startTime
      const [startTime, endTime] = this.times(start, patch.endTime === undefined ? cur['end_time'] : patch.endTime)
      patch = { ...patch, startTime, endTime }
    }
    for (const [k, col] of Object.entries(COLS) as [keyof T.EntryPatch, string][]) {
      const v = patch[k]
      if (v === undefined) continue
      let val = (typeof v === 'boolean' ? +v : v) as string | number | null
      if (k === 'entryDate') val = this.date(String(v))
      // 값이 실제로 달라진 컬럼만 쓴다: 수정일과 검색 색인이 불필요하게 갱신되지 않는다
      if (cur[col] === val) continue
      sets.push(`${col} = ?`)
      vals.push(val)
    }
    db.tx(() => {
      const contentChanged = patch.content !== undefined && patch.content !== cur['content']
      if (contentChanged) {
        sets.push('word_count = ?')
        vals.push(countWords(patch.content!))
        this.derived.delete(id)
      }
      if (sets.length) db.run(`UPDATE entries SET ${sets.join(', ')} WHERE id = ?`, [...vals, id])
      if (patch.tags) this.tags.setForEntry(id, patch.tags)
      if (contentChanged) {
        this.reindex(id, patch.content!)
        followVoices(db, id, cur['content'], patch.content!, how)
      }
    })
  }

  /** 동기화가 본문 컬럼을 직접 쓴 뒤 부른다. before: 쓰기 전의 본문. 새로 받은 기록이면 null */
  contentReplaced(id: string, content: string, before: string | null): void {
    this.derived.delete(id)
    this.reindex(id, content)
    if (before !== null && before !== content) followVoices(this.ctx.db, id, before, content, 'received')
  }

  private reindex(id: string, content: string): void {
    syncTasks(this.ctx.db, id, content)
    indexBlocks(this.ctx.db, id, content)
  }

  private assertNoCycle(id: string, parentId: string): void {
    let cur: string | null = parentId
    for (let i = 0; cur && i < 1000; i++) {
      if (cur === id) throw new Error(tr('자기 자신이나 하위 페이지 아래로 옮길 수 없습니다.'))
      cur = this.ctx.db.get<{ parent_id: string | null }>('SELECT parent_id FROM entries WHERE id = ?', [cur])?.parent_id ?? null
    }
  }

  private date(v: string): string {
    if (!DATE_RE.test(v)) throw new Error(tr('날짜 형식이 올바르지 않습니다: {v}', { v }))
    return v
  }

  /** 끝나는 시간은 시작 시간이 있고 그보다 늦을 때만 남긴다 */
  private times(start: string | null, end: string | null): [string | null, string | null] {
    for (const t of [start, end]) if (t !== null && !TIME_RE.test(t)) throw new Error(tr('시간 형식이 올바르지 않습니다: {t}', { t }))
    if (start === '24:00') throw new Error(tr('시작 시간은 23:59까지 적을 수 있습니다.'))
    return [start, start !== null && end !== null && end > start ? end : null]
  }

  duplicate(id: string): T.Entry {
    const s = this.require(id)
    return this.create({
      title: tr('{title} (사본)', { title: s.title }), content: s.content, entryDate: s.entryDate, startTime: s.startTime, endTime: s.endTime, projectId: s.projectId, parentId: s.parentId,
      icon: s.icon, cover: s.cover, status: s.status, priority: s.priority, wordGoal: s.wordGoal, tags: s.tags.map((t) => t.name)
    })
  }

  remove(ids: string[]): void {
    this.each(ids, "UPDATE entries SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL", new Date().toISOString())
  }
  /** 상위 기록과 함께 지운 하위 기록도 되살린다. 휴지통에 남으면 정한 날 뒤에 알리지 않고 지워진다. 되살린 기록을 모두 돌려준다 */
  restore(ids: string[]): string[] {
    const all = new Set(ids)
    for (const id of all) for (const c of this.ctx.db.all('SELECT c.id FROM entries c JOIN entries p ON p.id = c.parent_id WHERE p.id = ? AND c.deleted_at = p.deleted_at', [id])) all.add(c.id)
    this.each([...all], 'UPDATE entries SET deleted_at = ? WHERE id = ?', null)
    return [...all]
  }
  private each(ids: string[], sql: string, first: string | null): void {
    this.ctx.db.tx(() => ids.forEach((id) => this.ctx.db.run(sql, [first, id])))
    this.ctx.changed('entries', ids)
  }

  /** 휴지통에 있는 기록만 영구 삭제한다. 첨부 파일 정리는 AttachmentRepo.cleanup이 담당 */
  purge(ids: string[]): string[] {
    const gone: string[] = []
    this.ctx.db.tx(() => ids.forEach((id) => {
      if (this.ctx.db.run('DELETE FROM entries WHERE id = ? AND deleted_at IS NOT NULL', [id])) gone.push(id)
    }))
    gone.forEach((id) => this.derived.delete(id))
    this.ctx.changed('entries', gone)
    return gone
  }
  /** 빠른 전환용. 본문을 읽지 않아 목록 전체도 가볍다 */
  titles(): T.EntryTitle[] {
    return this.ctx.db
      .all('SELECT id, title, icon, entry_date, project_id, is_pinned, is_favorite FROM entries WHERE deleted_at IS NULL AND is_archived = 0 ORDER BY updated_at DESC, id')
      .map((r) => ({ id: r.id, title: r.title, icon: r.icon || null, entryDate: r.entry_date, projectId: r.project_id, isPinned: !!r.is_pinned, isFavorite: !!r.is_favorite }))
  }

  /** 본문에 이 글이 그대로 들어 있는 기록 */
  mentioning(text: string): Pick<T.Entry, 'id' | 'title' | 'content'>[] {
    return this.ctx.db.all('SELECT id, title, content FROM entries WHERE deleted_at IS NULL AND instr(content, ?) > 0', [text])
      .map((r) => ({ id: r.id, title: r.title, content: r.content }))
  }

  trashedIds(olderThanDays?: number): string[] {
    const cutoff = olderThanDays === undefined ? '9999' : new Date(Date.now() - olderThanDays * 86400000).toISOString()
    return this.ctx.db.all('SELECT id FROM entries WHERE deleted_at IS NOT NULL AND deleted_at < ?', [cutoff]).map((r) => r.id)
  }

  ensureToday(): T.Entry {
    const today = localDate()
    const id = this.journalId(today) ?? this.ctx.db.get(
      'SELECT id FROM entries WHERE entry_date = ? AND +deleted_at IS NULL AND +is_archived = 0 ORDER BY +updated_at DESC LIMIT 1', [today])?.['id']
    return id ? this.require(id) : this.createJournal(today)
  }
  /** 그날의 일지: 제목이 그 날짜뿐인 기록, 없으면 앱이 만든 뒤 제목을 바꾼 기록. 회의록처럼 그날 쓴 다른 기록은 일지로 보지 않는다 */
  journalId(date: string): string | null {
    const own = todayId(date)
    const list = this.ctx.db.all('SELECT id, title FROM entries WHERE entry_date = ? AND +deleted_at IS NULL AND +is_archived = 0 ORDER BY created_at, id', [date])
    return (list.find((r) => titleDate(r.title ?? '') === date) ?? list.find((r) => r.id === own))?.id ?? null
  }
  journal(date: string, create = false): T.Entry | null {
    const id = this.journalId(date)
    return id ? this.require(id) : create ? this.createJournal(date) : null
  }
  private createJournal(date: string): T.Entry {
    // 여러 컴퓨터가 각자 만들어도 같은 기록이 되도록 날짜로 id를 정한다. 그 기록을 지웠으면 새로 만든다
    const id = todayId(date)
    const taken = this.ctx.db.get('SELECT 1 AS x FROM entries WHERE id = ?', [id])
    return this.create({ ...todaySeed(date), id: taken ? undefined : id, entryDate: date })
  }

  reorder(items: { id: string; parentId: string | null; sortOrder: number }[]): void {
    this.updateManyEach(items.map((i) => [i.id, { parentId: i.parentId, sortOrder: i.sortOrder }]))
  }
  private updateManyEach(items: [string, T.EntryPatch][]): void {
    this.ctx.db.tx(() => items.forEach(([id, p]) => this.apply(id, p, 'edited')))
    this.ctx.changed('entries', items.map(([id]) => id))
  }

  calendar(from: string, to: string): T.CalendarDay[] {
    const { db } = this.ctx
    const days = new Map<string, T.CalendarDay>()
    const day = (date: string): T.CalendarDay => {
      let d = days.get(date)
      if (!d) days.set(date, (d = { date, entryCount: 0, titles: [], taskCount: 0, reminderCount: 0 }))
      return d
    }
    for (const r of db.all(
      `SELECT id, title, icon, project_id, entry_date FROM entries
       WHERE entry_date BETWEEN ? AND ? AND +deleted_at IS NULL AND +is_archived = 0 ORDER BY entry_date, created_at`, [from, to])) {
      const d = day(r.entry_date)
      d.entryCount++
      if (d.titles.length < 5) d.titles.push({ id: r.id, title: r.title, icon: r.icon, projectId: r.project_id })
    }
    for (const r of db.all(
      `SELECT s.due_date AS d, COUNT(*) AS n FROM scheduled_tasks s JOIN entries e ON e.id = s.entry_id AND e.deleted_at IS NULL
       WHERE s.due_date BETWEEN ? AND ? AND s.is_done = 0 GROUP BY s.due_date`, [from, to])) day(r.d).taskCount = r.n
    for (const r of db.all('SELECT remind_at FROM reminders WHERE is_done = 0')) {
      const d = localDate(new Date(r.remind_at))
      if (d >= from && d <= to) day(d).reminderCount++
    }
    return [...days.values()].sort((a, b) => a.date.localeCompare(b.date))
  }

  counts(): { all: number; favorite: number; archived: number; trash: number; unassigned: number; today: number } {
    const r = this.ctx.db.get(
      `SELECT
        COALESCE(SUM(deleted_at IS NULL AND is_archived = 0),0) AS all_,
        COALESCE(SUM(deleted_at IS NULL AND is_archived = 0 AND is_favorite = 1),0) AS favorite,
        COALESCE(SUM(deleted_at IS NULL AND is_archived = 1),0) AS archived,
        COALESCE(SUM(deleted_at IS NOT NULL),0) AS trash,
        COALESCE(SUM(deleted_at IS NULL AND is_archived = 0 AND project_id IS NULL),0) AS unassigned,
        COALESCE(SUM(deleted_at IS NULL AND is_archived = 0 AND entry_date = ?),0) AS today FROM entries`, [localDate()])!
    return { all: r.all_, favorite: r.favorite, archived: r.archived, trash: r.trash, unassigned: r.unassigned, today: r.today }
  }
}
