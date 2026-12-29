/** 프로젝트 화면의 ‘다른 기록에 적은 것’: 그 프로젝트의 표시를 따르는, 다른 프로젝트 기록의 줄을 자리마다 모은다 */
import { findMarks, stripMarks } from '../../../shared/project-line'
import { lineProjects } from '../../../shared/project-scope'
import { SAVED_REPORT } from '../../../shared/review'
import { taskParts } from '../../../shared/task-time'
import { eachLine, plainLine, scanTasks } from '../../../shared/task-scan'
import { plainInline } from '../../../shared/text'
import type { ProjectLine, ProjectLines } from '../../../shared/types'
import type { Sqlite } from '../../db/sqlite'
import { lineMarks } from '../../repos/line-marks'
import { clean } from './report'

interface Row { id: string; title: string; date: string; pid: string | null; content: string }
const HEADING = /^ {0,3}#{1,6}(?:[ \t]+|$)/
/** 들여쓴 폭. 탭은 4칸 단위로 센다 */
const indent = (line: string): number => [...(/^[ \t]*/.exec(line)![0])].reduce((n, c) => n + (c === '\t' ? 4 - (n % 4) : 1), 0)

export function projectLines(db: Sqlite, id: string): ProjectLines {
  const set = new Set(db.all<{ id: string }>('WITH RECURSIVE sub(id) AS (SELECT ? UNION SELECT p.id FROM projects p JOIN sub ON p.parent_id = sub.id) SELECT id FROM sub', [id]).map((r) => r.id))
  const { marks } = lineMarks(db)
  const out: ProjectLines = { rows: [], done: 0 }
  // 표시는 '#'으로 시작하므로 '#'이 없는 기록은 읽을 것이 없다
  for (const e of db.all<Row>(`SELECT id, title, entry_date AS date, project_id AS pid, content FROM entries
      WHERE deleted_at IS NULL AND is_archived = 0 AND instr(content, '#') > 0 ORDER BY entry_date DESC, created_at`)) {
    if (SAVED_REPORT.test(e.content)) continue
    const at = lineProjects(e.content, marks)
    if (!at.size) continue
    const tasks = scanTasks(e.content)
    const inside = e.pid !== null && set.has(e.pid)
    for (const t of tasks) {
      const to = at.get(t.line)
      if (t.done && to !== undefined && set.has(to) !== inside) out.done += inside ? -1 : 1
    }
    if (!inside && [...at.values()].some((p) => set.has(p))) out.rows.push(...places(e, at, set, new Map(tasks.map((t) => [t.line, t])), marks))
  }
  return out
}
function places(e: Row, at: ReadonlyMap<number, string>, set: ReadonlySet<string>, tasks: ReadonlyMap<number, ReturnType<typeof scanTasks>[number]>,
  marks: ReturnType<typeof lineMarks>['marks']): ProjectLine[] {
  const rows: ProjectLine[] = []
  /** 아랫줄을 붙일 자리: 들여 쓴 윗줄의 것, 없으면 제목의 것 */
  const above: { width: number; row: ProjectLine | undefined }[] = []
  let head: ProjectLine | undefined
  eachLine(e.content, (raw, i) => {
    if (!raw.trim()) return
    const mine = set.has(at.get(i) ?? '')
    const heading = HEADING.exec(raw)
    const width = indent(raw)
    if (heading) above.length = 0
    else while (above.length && above.at(-1)!.width >= width) above.pop()
    const up = above.at(-1)?.row
    if (!mine) {
      if (heading) head = undefined
      else above.push({ width, row: undefined })
      return
    }
    const written = raw.includes('#') && set.has(findMarks(raw, marks)[0]?.id ?? '')
    const task = tasks.get(i)
    const s = raw.trim()
    const words = stripMarks(plainInline(clean(plainLine(heading ? s.replace(HEADING, '') : s))), marks).trim()
    const row = (kind: ProjectLine['kind'], text: string): ProjectLine => ({ entryId: e.id, entryTitle: e.title, entryDate: e.date, line: i, spot: plainInline(s), kind, text, rest: [] })
    let made: ProjectLine | undefined
    if (heading) {
      // 표시를 적은 제목은 한 자리다. 그 아래의 작은 제목은 글처럼 붙인다
      if (written) rows.push((made = head = row('head', words)))
      else if (words) head?.rest.push(words)
      return
    }
    if (task) {
      const { name, person } = taskParts(clean(task.text), marks)
      made = row('task', stripMarks(plainInline(name), marks) || words)
      made.task = { entryId: e.id, line: i, text: task.text, dueDate: task.due, done: task.done, person }
      rows.push(made)
    } else if (/[\p{L}\p{N}]/u.test(words) && !s.startsWith('|')) {
      const into = written ? undefined : (up ?? head)
      if (into) into.rest.push(words)
      else rows.push((made = row('text', words)))
    }
    above.push({ width, row: made ?? (written ? undefined : up) })
  })
  // 표시만 적은 제목은 첫 아랫줄을 제 글로 삼고, 그것도 없으면 뺀다
  return rows.flatMap((r) => (r.text ? [r] : r.rest.length ? [{ ...r, text: r.rest[0]!, rest: r.rest.slice(1) }] : []))
}
