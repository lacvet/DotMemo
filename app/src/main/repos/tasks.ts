import { randomUUID } from 'node:crypto'
import { readDone } from '../../shared/task-done'
import { NO_MARKS, type ProjectMarks } from '../../shared/project-line'
import { scanTasks } from '../../shared/task-scan'
import { personKey, taskParts, toClock } from '../../shared/task-time'
import { addDays, localDate } from '../../shared/text'
import { type CarryList, type FinishedTask, type OpenTask, ORDER_VIEW, type PlanAlert, type ScheduledTask, type TaskRef, type ViewConfig } from '../../shared/types'
import type { WorkDays } from '../../shared/workdays'
import type { AppContext } from '../context'
import type { Sqlite } from '../db/sqlite'
import type { EntryRepo } from './entries'
import { TaskMemo } from './task-memo'
import { checkLine, repeatLine } from './task-lines'
import { parseTasks, taskText } from './task-parse'

export { parseTasks, taskText }

export function syncTasks(db: Sqlite, entryId: string, content: string): void {
  const next = parseTasks(content)
  const cur = db.all('SELECT id, task_text, due_date, is_done FROM scheduled_tasks WHERE entry_id = ?', [entryId])
  if (!next.length && !cur.length) return
  // 같은 작업은 id를 유지한다 (구버전은 매번 전부 재생성)
  const pool = new Map<string, string[]>()
  for (const r of cur) {
    const k = `${taskText(r.task_text)}\n${r.due_date}`
    pool.set(k, [...(pool.get(k) ?? []), r.id])
  }
  const added = next.filter((t) => {
    const id = pool.get(`${t.text}\n${t.due}`)?.shift()
    if (id) db.run('UPDATE scheduled_tasks SET task_text = ?, is_done = ? WHERE id = ?', [t.saved, +t.done, id])
    return !id
  })
  const gone = [...pool.values()].flat()
  // 하나만 달라졌으면 같은 할 일의 글이나 날짜를 고친 것이다. id를 남겨야 화면이 이어서 고칠 수 있다
  if (added.length === 1 && gone.length === 1) {
    const [t] = added
    db.run('UPDATE scheduled_tasks SET task_text = ?, due_date = ?, is_done = ? WHERE id = ?', [t!.saved, t!.due, +t!.done, gone[0]!])
    return
  }
  for (const t of added) db.run('INSERT INTO scheduled_tasks (id, entry_id, task_text, due_date, is_done) VALUES (?,?,?,?,?)', [randomUUID(), entryId, t.saved, t.due, +t.done])
  for (const id of gone) db.run('DELETE FROM scheduled_tasks WHERE id = ?', [id])
}

/** 5.6까지는 번호 목록의 할 일을 모으지 않았다. 그때 적은 기록만 한 번 다시 모은다. 본문은 읽기만 한다 */
export const NUMBERED_KEY = 'v5_tasks_numbered'
export function collectNumbered(db: Sqlite): void {
  if (db.get('SELECT 1 AS x FROM app_settings WHERE key = ?', [NUMBERED_KEY])) return
  for (const r of db.all<{ id: string; content: string }>("SELECT id, content FROM entries WHERE content LIKE '%. [_] % >____-__-__%' OR content LIKE '%) [_] % >____-__-__%'"))
    if (/^[ \t]*\d+[.)] \[[ xX]\]/m.test(r.content)) syncTasks(db, r.id, r.content)
  db.run('INSERT INTO app_settings (key, value) VALUES (?, ?)', [NUMBERED_KEY, '1'])
}

const scheduled = (r: Record<string, any>, project: string | undefined): ScheduledTask =>
  ({
    id: r['id'], entryId: r['entry_id'], entryTitle: r['entry_title'], projectId: project ?? r['project_id'] ?? null, ...(project && { entryProjectId: r['project_id'] ?? null }),
    text: taskText(r['task_text']), dueDate: r['due_date'], isDone: !!r['is_done'], createdAt: r['created_at'] })

/** 정렬에 쓰는 시작 시간. 먼저 5.28.0처럼 읽고, 못 읽었으면 시간 뒤에 표시를 적은 줄인지 본다 */
const startOf = (text: string): number =>
  (text.includes(':') ? (taskParts(text, NO_MARKS).start ?? (text.includes('#') ? taskParts(text).start : null)) : null) ?? 1441

/** 표에 담긴 할 일과 그 기록. stamp는 줄의 프로젝트를 기억에서 찾는 데 쓴다 */
const saved = (cold: boolean): string => `SELECT s.*, e.title AS entry_title, e.project_id, e.updated_at AS stamp
  ${cold ? ", CASE WHEN instr(e.content, '#') > 0 THEN e.content ELSE '' END AS content" : ''}
  FROM scheduled_tasks s JOIN entries e ON e.id = s.entry_id AND e.deleted_at IS NULL`

/** 앱이 만드는 오늘 일지의 제목 */
export const dayTitle = (date: string): string => date.replace(/^(\d+)-(\d+)-(\d+)$/, '$1년 $2월 $3일')
const CARRY_DAYS = 14
/** 맞추는 순서의 최대 개수. 순서를 바꿀 때마다 통째로 올라간다 */
const MAX_ORDER = 1000
/**
 * 순서를 찾는 열쇠. 5.28.0이 이름으로 보는 글이다. 프로젝트 표시를 사람이나 시간 뒤에 적은 줄만
 * 두 버전의 이름이 달라, 지금의 것과 5.28.0의 것을 차례로 본다
 */
export const orderKeys = (text: string, marks?: ProjectMarks): string[] => [...new Set([taskParts(text, marks).head, taskParts(text, NO_MARKS).head])]

export class TaskRepo {
  /** 본문에서 읽은 것의 기억. 목록의 할 일에는 줄의 프로젝트를 붙이고, 줄에 없으면 기록의 프로젝트다 */
  readonly memo: TaskMemo

  constructor(private ctx: AppContext, private entries: Pick<EntryRepo, 'journalId'>) {
    this.memo = new TaskMemo(ctx)
  }

  private scheduled(rows: Record<string, any>[]): ScheduledTask[] {
    const at = this.memo.savedProjects(rows)
    return rows.map((r) => scheduled(r, at(r)))
  }

  list(o: { from?: string; to?: string; includeDone?: boolean } = {}): ScheduledTask[] {
    const pos = this.order()
    const rows = this.ctx.db.all(
      `${saved(this.memo.coldSaved)}
       WHERE s.due_date >= ? AND s.due_date <= ? AND (? = 1 OR s.is_done = 0) ORDER BY s.due_date, s.created_at`,
      [o.from ?? '0000', o.to ?? '9999', +!!o.includeDone])
    return this.scheduled(rows)
      // 시간을 정한 일이 시간순으로 앞에 오고, 나머지는 사용자가 정한 순서를 따른다
      .map((t) => ({ t, at: startOf(t.text), pos: pos(t) }))
      .sort((a, b) => (a.t.dueDate === b.t.dueDate ? a.at - b.at || a.pos - b.pos : a.t.dueDate < b.t.dueDate ? -1 : 1))
      .map((x) => x.t)
  }

  /** 시간을 정한 할 일과 회의. 끝낸 일, 맡긴 일, 휴지통과 보관한 기록은 뺀다 */
  timed(from: string, to: string): PlanAlert[] {
    // +는 날짜 범위 대신 보관·삭제 색인이 쓰이는 것을 막는다
    const live = '+e.deleted_at IS NULL AND +e.is_archived = 0'
    const at = (date: string, clock: string): string | null => {
      const t = new Date(`${date.slice(0, 10)}T${clock}`)
      return Number.isNaN(t.getTime()) ? null : t.toISOString()
    }
    const tasks = this.ctx.db
      .all(`SELECT s.id, s.entry_id, s.task_text, s.due_date, e.title FROM scheduled_tasks s JOIN entries e ON e.id = s.entry_id WHERE s.due_date >= ? AND s.due_date <= ? AND s.is_done = 0 AND ${live}`, [from, to])
      .map((r) => {
        const text = taskText(r.task_text)
        const p = taskParts(text)
        return { id: r.id, entryId: r.entry_id, title: p.name, entryTitle: r.title, start: p.start === null || p.person ? null : at(r.due_date, toClock(p.start)), task: { text, dueDate: r.due_date } }
      })
    const meetings = this.ctx.db
      .all(`SELECT e.id, e.title, e.entry_date, e.start_time FROM entries e WHERE e.entry_date >= ? AND e.entry_date < ? AND e.start_time IS NOT NULL AND e.status <> 'Done' AND ${live}`, [from, addDays(to, 1)])
      .map((r) => ({ id: r.id, entryId: r.id, title: r.title, entryTitle: null, start: at(r.entry_date, r.start_time), task: null }))
    return [...tasks, ...meetings].filter((x) => x.start !== null).sort((a, b) => (a.start! < b.start! ? -1 : 1)) as PlanAlert[]
  }

  /** 끝내지 않은 할 일을 본문에서 찾는다. 빈 체크 상자가 들어 있는 본문만 읽는다. 최근 기록부터 */
  private open(where = '1 = 1', params: string[] = []): OpenTask[] {
    // +는 날짜 범위 대신 보관·삭제 색인이 쓰이는 것을 막는다
    const entries = this.ctx.db
      .all(
        `SELECT id, title, project_id, entry_date, created_at, updated_at${this.memo.cold ? ', content' : ''}
         FROM entries WHERE ${where} AND +deleted_at IS NULL AND +is_archived = 0 AND content LIKE '% [ ]%'`, params)
      .sort((a, b) => (a.entry_date < b.entry_date ? 1 : a.entry_date > b.entry_date ? -1 : a.created_at < b.created_at ? 1 : -1))
    const found = this.memo.openTasks(entries)
    return entries.flatMap((r) => found(r.id).map((t) => ({
      entryId: r.id, entryTitle: r.title, projectId: t.project ?? r.project_id ?? null, ...(t.project && { entryProjectId: r.project_id ?? null }),
      entryDate: String(r.entry_date).slice(0, 10), line: t.line, text: t.text, dueDate: t.due })))
  }
  /** scheduled_tasks는 구버전이 함께 읽고 날짜가 꼭 있어야 하므로, 날짜 없는 할 일은 저장하지 않고 매번 찾는다 */
  undated(): OpenTask[] {
    const pos = this.order()
    return this.open().filter((t) => !t.dueDate).sort((a, b) => pos(a) - pos(b))
  }
  /** 끝낸 날을 적은 할 일. 날짜가 없는 할 일도 있다. 끝낸 날은 본문에만 있어 매번 찾는다. 최근에 끝낸 것부터 */
  finished(): FinishedTask[] {
    return this.dated()
  }
  /**
   * 그날 끝낸 일. 끝낸 날을 적으면 본문이 바뀌므로 그날부터 고친 기록만 읽는다(고친 시각은 UTC라 하루 앞부터 본다).
   * 끝낸 날이 없는 줄(적지 않게 정했거나 예전에 끝낸 일)은 그날이 기한일 때 넣는다.
   */
  finishedOn(date: string): { saved: ScheduledTask[]; finished: FinishedTask[] } {
    const finished = this.dated(date, addDays(date, -1)).filter((t) => t.doneOn === date)
    const rows = this.ctx.db
      .all(
        `${saved(this.memo.coldSaved)}
         WHERE s.is_done = 1 AND (s.due_date = ? OR instr(s.task_text, ?) > 0) ORDER BY s.due_date, s.created_at`, [date, date])
      .filter((r) => { const { on } = readDone(r.task_text); return on === date || (!on && r.due_date === date) })
    return { saved: this.scheduled(rows), finished }
  }
  private dated(on = '', since = ''): FinishedTask[] {
    return this.ctx.db
      .all("SELECT id, title, project_id, entry_date, content FROM entries WHERE +deleted_at IS NULL AND updated_at >= ? AND instr(content, '✅') > 0 AND instr(content, ?) > 0", [since, on])
      .flatMap((r) => {
        const at = this.memo.lines(r.content)
        return scanTasks(r.content).filter((t) => t.doneOn).map((t) => ({
          entryId: r.id, entryTitle: r.title, projectId: at.get(t.line) ?? r.project_id ?? null, ...(at.has(t.line) && { entryProjectId: r.project_id ?? null }), entryDate: String(r.entry_date).slice(0, 10),
          line: t.line, text: t.text, dueDate: t.due, doneOn: t.doneOn! }))
      })
      .sort((a, b) => (a.doneOn === b.doneOn ? (a.entryDate < b.entryDate ? 1 : a.entryDate > b.entryDate ? -1 : 0) : a.doneOn < b.doneOn ? 1 : -1))
  }
  /** 사용자가 정한 순서. 정하지 않은 할 일은 뒤에 원래 차례로 둔다. 시간·사람·반복을 바꿔도 자리를 지키려고 이름으로 찾는다. 예전 버전과 같은 열쇠가 되도록 쉬는 날 표시까지 이름으로 본다 */
  private order(): (t: Pick<TaskRef, 'entryId' | 'text'>) => number {
    const at = new Map(this.ctx.db.all('SELECT entry_id, name, pos FROM task_order').map((r) => [`${r.entry_id}\n${r.name}`, r.pos as number]))
    for (const [id, name, pos] of this.shared()) at.set(`${id}\n${name}`, pos)
    return at.size ? (t) => orderKeys(t.text).map((name) => at.get(`${t.entryId}\n${name}`)).find((x) => x !== undefined) ?? Number.MAX_SAFE_INTEGER : () => 0
  }
  /** 두 컴퓨터가 함께 쓰는 순서. 5.6에서 순서를 바꾸기 전에는 없다 */
  private shared(): NonNullable<ViewConfig['order']> {
    const row = this.ctx.db.get<{ config: string }>('SELECT config FROM saved_views WHERE id = ?', [ORDER_VIEW.id])
    return row ? ((JSON.parse(row.config) as ViewConfig).order ?? []) : []
  }
  /** 이 컴퓨터의 표(예전 버전도 읽는다)와 맞추는 행에 함께 적는다 */
  reorder(tasks: Pick<TaskRef, 'entryId' | 'text'>[]): void {
    const { db } = this.ctx
    db.tx(() => {
      const next = new Map<string, [string, string, number]>()
      tasks.forEach((t, i) => {
        for (const name of orderKeys(t.text)) {
          const sql = 'INSERT INTO task_order (entry_id, name, pos) SELECT id, ?, ? FROM entries WHERE id = ? ON CONFLICT(entry_id, name) DO UPDATE SET pos = excluded.pos'
          if (!db.run(sql, [name, i, t.entryId])) return
          next.set(`${t.entryId}\n${name}`, [t.entryId, name, i])
        }
      })
      if (!next.size) return
      const live = new Set(db.all('SELECT id FROM entries').map((r) => r.id as string))
      const kept = this.shared().filter(([id, name]) => live.has(id) && !next.has(`${id}\n${name}`))
      const { id, scope, name, type } = ORDER_VIEW
      db.run('INSERT INTO saved_views (id,scope,name,type,config) VALUES (?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET config = excluded.config',
        [id, scope, name, type, JSON.stringify({ order: [...next.values(), ...kept].slice(0, MAX_ORDER) } satisfies ViewConfig)])
    })
    this.ctx.changed('tasks')
    this.ctx.changed('views')
  }
  /** 본문의 표시를 다시 적기 전에 저장해 둔 할 일의 글도 같게 바꾼다. 같은 할 일로 남아 id와 만든 차례가 그대로다 */
  renameSaved(entryId: string, rewrite: (text: string) => string): void {
    const { db } = this.ctx
    for (const r of db.all<{ id: string; task_text: string }>('SELECT id, task_text FROM scheduled_tasks WHERE entry_id = ?', [entryId])) {
      const next = rewrite(r.task_text)
      if (next !== r.task_text) db.run('UPDATE scheduled_tasks SET task_text = ? WHERE id = ?', [next, r.id])
    }
  }
  /** 할 일의 글에서 표시가 바뀌면 손으로 정한 차례의 열쇠도 새 글로 옮긴다. [기록 id, 전의 이름, 새 이름] */
  renameOrder(moves: readonly (readonly [string, string, string])[]): void {
    if (!moves.length) return
    const { db } = this.ctx
    const to = new Map(moves.map(([id, from, next]) => [`${id}\n${from}`, next]))
    // 두 이름이 서로 맞바뀔 수 있다. 하나씩 고치면 뒤의 것을 덮으므로 모두 뺀 뒤에 넣는다
    const rows = [...to.keys()].flatMap((key) => {
      const at = key.indexOf('\n')
      const [id, from] = [key.slice(0, at), key.slice(at + 1)]
      const row = db.get<{ pos: number }>('SELECT pos FROM task_order WHERE entry_id = ? AND name = ?', [id, from])
      return row ? [{ id, from, next: to.get(key)!, pos: row.pos }] : []
    })
    for (const r of rows) db.run('DELETE FROM task_order WHERE entry_id = ? AND name = ?', [r.id, r.from])
    for (const r of rows) db.run('INSERT OR REPLACE INTO task_order (entry_id, name, pos) VALUES (?, ?, ?)', [r.id, r.next, r.pos])
    const shared = this.shared()
    if (!shared.some(([id, name]) => to.has(`${id}\n${name}`))) return
    const order = shared.map(([id, name, pos]) => [id, to.get(`${id}\n${name}`) ?? name, pos] as (typeof shared)[number])
    db.run('UPDATE saved_views SET config = ? WHERE id = ?', [JSON.stringify({ order } satisfies ViewConfig), ORDER_VIEW.id])
    this.ctx.changed('views')
  }
  /** 끝낸 일까지 포함해 '@이름'을 적은 할 일에서 찾는다 */
  people(): string[] {
    const n = new Map<string, number>()
    for (const r of this.ctx.db.all("SELECT content FROM entries WHERE deleted_at IS NULL AND content LIKE '%] % @%'"))
      for (const t of scanTasks(r.content)) {
        const { person } = taskParts(t.text)
        if (person) n.set(person, (n.get(person) ?? 0) + 1)
      }
    // 띄어쓰기만 다른 이름은 자주 적은 쪽 하나로 준다
    const best = new Map<string, string>()
    for (const [name] of [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko'))) if (!best.has(personKey(name))) best.set(personKey(name), name)
    return [...best.values()]
  }
  /** 잠근 기록은 고칠 수 없으므로 뺀다 */
  carryList(today = localDate()): CarryList {
    const tasks = this.open('entry_date >= ? AND entry_date < ? AND is_locked = 0', [addDays(today, -CARRY_DAYS), today])
    const now = this.open('entry_date >= ? AND entry_date < ?', [today, addDays(today, 1)])
    return {
      todayId: this.entries.journalId(today), tasks: tasks.filter((t) => !t.dueDate || t.dueDate < today),
      undatedToday: now.filter((t) => !t.dueDate && !taskParts(t.text).person).length
    }
  }

  /** 본문의 체크박스를 바꾼 새 본문을 반환한다. on은 끝낸 줄에 적을 날(적지 않으면 null), cal은 반복할 날을 셀 달력. 저장은 EntryRepo.update가 수행 */
  toggledContent(id: string, done: boolean, on: string | null = null, cal?: WorkDays): { entryId: string; content: string } | null {
    const t = this.ctx.db.get('SELECT s.*, e.content FROM scheduled_tasks s JOIN entries e ON e.id = s.entry_id WHERE s.id = ?', [id])
    if (!t) return null
    const lines = String(t.content).split('\n')
    const text = taskText(t.task_text)
    const at = lines.findIndex((line) => {
      const p = parseTasks(line.replace(/\r$/, ''))[0]
      return p && p.text === text && p.due === t.due_date && p.done !== done
    })
    if (at < 0) return null
    lines[at] = checkLine(lines[at]!, done, on)
    repeatLine(lines, at, done, cal)
    return { entryId: t.entry_id, content: lines.join('\n') }
  }
}
