/** 보고서의 ‘프로젝트 현황’ 표: 프로젝트마다 상태, 이 기간에 끝낸 일, 남은 일, 지난 일, 다음 마감 */
import { tr } from '../../../shared/i18n'
import { inlineDay } from '../../../shared/i18n/dates'
import { stripMarks } from '../../../shared/project-line'
import { SAVED_REPORT } from '../../../shared/review'
import { readableTask } from '../../../shared/task-repeat'
import { scanTasks } from '../../../shared/task-scan'
import { personLabel, taskParts, withPerson } from '../../../shared/task-time'
import { type Project, PROJECT_STATUS_LABEL } from '../../../shared/types'
import type { Sqlite } from '../../db/sqlite'
import type { LineMarks } from '../../repos/line-marks'
import { clean, splitWhen } from './clean'

export interface LeftTask { pid: string | null; text: string; due: string | null }
export interface StatusRow { pid: string | null; done: number; left: number; late: number; next: LeftTask | null }

/**
 * 기간의 끝(to)에 남아 있던 일. 이번 기간이면 프로젝트 화면이 세는 것과 같다.
 * 그때 이미 있던 기록만 읽는다: 기록의 날짜나 만든 날이 to보다 늦지 않은 것. 그 뒤에 끝낸 일은 그때는 남은 일이다
 */
export function leftTasks(db: Sqlite, { marks, lines }: LineMarks, to: string, hide?: ReadonlySet<string>): LeftTask[] {
  const rows = db.all<{ id: string; pid: string | null; content: string; archived: number }>(`SELECT id, project_id AS pid, content, is_archived AS archived FROM entries
    WHERE +deleted_at IS NULL AND (content LIKE '% [ ]%' OR instr(content, '✅') > 0)
      AND (substr(entry_date, 1, 10) <= ? OR date(created_at, 'localtime') <= ?)`, [to, to])
  return rows.flatMap((e) => {
    if (hide?.has(e.id) || SAVED_REPORT.test(e.content)) return []
    const at = lines(e.content, e.pid)
    return scanTasks(e.content)
      // 보관한 기록의 날짜 없는 일은 할 일 화면에도 나오지 않는다
      .filter((t) => (!t.done || (t.doneOn && t.doneOn > to)) && (t.due || !e.archived))
      .map((t) => ({ pid: at(t.line), text: stripMarks(clean(t.text), marks) || clean(t.text), due: t.due }))
  })
}

/** 프로젝트마다 센다. 끝낸 일도 남은 일도 없는 프로젝트는 뺀다. today보다 앞의 마감은 지난 일이다 */
export function statusRows(order: readonly (string | null)[], done: ReadonlyMap<string | null, number>, left: readonly LeftTask[], today: string): StatusRow[] {
  const by = Map.groupBy(left, (t) => t.pid)
  return order.filter((pid) => done.has(pid) || by.has(pid)).map((pid) => {
    const mine = by.get(pid) ?? []
    const next = mine.filter((t) => t.due && t.due >= today).sort((a, b) => (a.due! < b.due! ? -1 : a.due! > b.due! ? 1 : 0))[0] ?? null
    return { pid, done: done.get(pid) ?? 0, left: mine.length, late: mine.filter((t) => t.due && t.due < today).length, next }
  })
}

const cell = (s: string): string => s.replace(/\|/g, '\\|').replace(/\s+/g, ' ')
/** `12월 31일(목) 견적 보내기 (김 대리)` */
const nextText = (t: LeftTask): string => {
  const { text } = splitWhen(t.text)
  const { person } = taskParts(text)
  return `${inlineDay(t.due!)} ${readableTask(person ? withPerson(text, null) : text)}${person ? ` (${personLabel(person)})` : ''}`
}
export function statusTable(rows: readonly StatusRow[], label: (pid: string | null) => string, statuses: ReadonlyMap<string, Project['status']>): string[] {
  if (!rows.length) return []
  const line = (cells: string[]): string => `| ${cells.join(' | ')} |`
  return [
    line([tr('프로젝트'), tr('상태'), tr('끝낸 일'), tr('남은 일'), tr('지난 일'), tr('다음 마감')]),
    '|---|---|---:|---:|---:|---|',
    ...rows.map((r) => {
      const status = statuses.get(r.pid ?? '')
      return line([cell(label(r.pid)), status ? tr(PROJECT_STATUS_LABEL[status]) : '-', String(r.done), String(r.left), r.late ? `**${r.late}**` : '0', r.next ? cell(nextText(r.next)) : '-'])
    })
  ]
}
