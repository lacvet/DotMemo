/**
 * 할 일 목록이 본문에서 읽는 것: 끝내지 않은 할 일과 줄의 프로젝트(shared/project-line).
 * 본문을 꺼내는 데 시간이 가장 많이 들어, 고치지 않은 기록의 답은 기억해 두고 본문을 다시 꺼내지 않는다.
 * 기억은 기록의 고친 시각이 달라지거나, 기록이 바뀌었다는 알림(저장, 맞추기, 복원)을 받거나, 프로젝트가 바뀌면 버린다
 */
import type { DataScope } from '../../shared/api'
import { type ProjectMarks, type ProjectName, projectMarks, shareMarks } from '../../shared/project-line'
import { lineProjects } from '../../shared/project-scope'
import { scanTasks, type TaskLine } from '../../shared/task-scan'
import type { AppContext } from '../context'
import { chunk, qs, type Row } from '../db/sqlite'
import { parseTasks } from './task-parse'

export interface OpenLine extends Pick<TaskLine, 'line' | 'text' | 'due'> {
  project: string | undefined
}
/** scheduled_tasks의 글, 기한, 완료 → 본문에 나오는 차례대로의 프로젝트. 표에는 줄 번호가 없다 */
type Saved = ReadonlyMap<string, (string | undefined)[]>
interface Answer<T> {
  stamp: string
  value: T
}
const NOTHING: Saved = new Map()
const savedKey = (text: string, due: string, done: boolean): string => `${text}\n${due}\n${+done}`

function savedIn(content: string, marks: ProjectMarks): Saved {
  const lines = lineProjects(content, marks)
  if (!lines.size) return NOTHING
  const out = new Map<string, (string | undefined)[]>()
  const body = content.replace(/\r\n/g, '\n')
  let line = 0
  let seen = 0
  for (const t of parseTasks(content)) {
    for (let at = body.indexOf('\n', seen); at >= 0 && at < t.index; at = body.indexOf('\n', at + 1)) line++
    seen = t.index
    const key = savedKey(t.saved, t.due, t.done)
    const list = out.get(key)
    if (list) list.push(lines.get(line))
    else out.set(key, [lines.get(line)])
  }
  return out
}
/** scheduled_tasks의 줄(entry_id, task_text, due_date, is_done)을 읽은 차례로 물으면 그 줄의 프로젝트를 답한다 */
function inTurn(of: (entry: string) => Saved | undefined): (r: Row) => string | undefined {
  const used = new Map<string, number>()
  return (r) => {
    const value = of(r['entry_id'])
    if (!value?.size) return undefined
    const key = savedKey(r['task_text'], r['due_date'], !!r['is_done'])
    const list = value.get(key)
    if (!list) return undefined
    const at = `${r['entry_id']}\n${key}`
    const n = used.get(at) ?? 0
    used.set(at, n + 1)
    return list[n]
  }
}
/** 기억해 두지 않고 읽는 곳(보고서, 정리)의 것. 줄에는 본문(content)이 함께 있어야 한다 */
export function savedReader(rows: readonly Row[], marks: ProjectMarks): (r: Row) => string | undefined {
  const byEntry = new Map<string, Saved>()
  for (const r of rows) if (!byEntry.has(r['entry_id'])) byEntry.set(r['entry_id'], savedIn(r['content'], marks))
  return inTurn((entry) => byEntry.get(entry))
}
function openLines(content: string, marks: ProjectMarks): OpenLine[] {
  const lines = lineProjects(content, marks)
  return scanTasks(content).filter((t) => !t.done).map((t) => ({ line: t.line, text: t.text, due: t.due, project: lines.get(t.line) }))
}

export class TaskMemo {
  private current: ProjectMarks | null = null
  private saved = new Map<string, Answer<Saved>>()
  private open = new Map<string, Answer<readonly OpenLine[]>>()
  private release = (): void => {}

  constructor(private ctx: AppContext) {}

  private readonly marks = (): ProjectMarks => (this.current ??= projectMarks(this.ctx.db.all<ProjectName>('SELECT id, name, parent_id AS parentId FROM projects')))

  /** DB를 연 뒤에 부른다. 줄을 읽는 다른 곳(보고서, 반복)도 같은 프로젝트를 본다 */
  start(): void {
    this.forgetAll()
    this.release = shareMarks(this.marks)
  }
  stop(): void {
    this.release()
  }
  changed(scope: DataScope, ids?: string[]): void {
    if (scope === 'projects' || scope === 'all' || ((scope === 'entries' || scope === 'content') && !ids)) this.forgetAll()
    else if (scope === 'entries' || scope === 'content') for (const id of ids!) { this.saved.delete(id); this.open.delete(id) }
  }
  private forgetAll(): void {
    this.current = null
    this.saved.clear()
    this.open.clear()
  }

  /** 기억이 없거나 고친 기록(stale: id → 고친 시각)의 본문만 꺼내 답을 채운다. 본문을 꺼낼 것이 없는 기록은 empty를 기억한다 */
  private fill<T>(memo: Map<string, Answer<T>>, stale: Map<string, string>, read: (content: string) => T, empty: T, only = ''): void {
    for (const ids of chunk([...stale.keys()])) {
      for (const e of this.ctx.db.all<{ id: string; content: string }>(`SELECT id, content FROM entries WHERE id IN (${qs(ids.length)})${only}`, ids)) {
        memo.set(e.id, { stamp: stale.get(e.id)!, value: read(e.content) })
        stale.delete(e.id)
      }
    }
    for (const [id, stamp] of stale) memo.set(id, { stamp, value: empty })
  }

  /** 아직 아무것도 읽지 않았다. 이때는 목록을 읽는 질의가 본문도 함께 꺼내는 것이 빠르다 */
  get cold(): boolean {
    return !this.open.size
  }
  /** 표에 담긴 할 일 쪽의 cold. 프로젝트가 없으면 본문을 볼 일이 없다 */
  get coldSaved(): boolean {
    return !this.saved.size && !this.marks().empty
  }
  /** 기록(id, updated_at, 있으면 content)의 끝내지 않은 할 일. 돌려주는 함수는 그 기록의 것을 답한다 */
  openTasks(entries: readonly Row[]): (id: string) => readonly OpenLine[] {
    for (const e of entries)
      if (e['content'] !== undefined && this.open.get(e['id'])?.stamp !== e['updated_at'])
        this.open.set(e['id'], { stamp: e['updated_at'], value: openLines(e['content'], this.marks()) })
    const stale = new Map<string, string>()
    for (const e of entries) if (this.open.get(e['id'])?.stamp !== e['updated_at']) stale.set(e['id'], e['updated_at'])
    this.fill(this.open, stale, (c) => openLines(c, this.marks()), [])
    return (id) => this.open.get(id)?.value ?? []
  }
  /** 본문을 이미 꺼낸 기록의 줄 번호 → 프로젝트 */
  lines(content: string): ReadonlyMap<number, string> {
    return lineProjects(content, this.marks())
  }
  /**
   * scheduled_tasks에서 읽은 줄(entry_id, stamp, task_text, due_date, is_done)의 프로젝트를 차례로 답하는 함수
   */
  savedProjects(rows: readonly Row[]): (r: Row) => string | undefined {
    if (this.marks().empty) return () => undefined
    for (const r of rows)
      if (r['content'] !== undefined && this.saved.get(r['entry_id'])?.stamp !== r['stamp'])
        this.saved.set(r['entry_id'], { stamp: r['stamp'], value: savedIn(r['content'], this.marks()) })
    // #이 없는 본문은 꺼내지 않는다
    const stale = new Map<string, string>()
    for (const r of rows) if (this.saved.get(r['entry_id'])?.stamp !== r['stamp']) stale.set(r['entry_id'], r['stamp'])
    this.fill(this.saved, stale, (c) => savedIn(c, this.marks()), NOTHING, " AND instr(content, '#') > 0")
    return inTurn((entry) => this.saved.get(entry)?.value)
  }
}
