/** 시간표에 놓는 것: 할 일, 시간을 정한 기록(회의), 알림 */
import { DEFAULT_MINUTES, taskParts, toMinutes, type TaskParts } from '../../../../../shared/task-time'
import type { GoogleEvent } from '../../../../../shared/google'
import type { EntrySummary, Reminder, ScheduledTask } from '../../../../../shared/types'
import { addDays, localDate } from '../../../../../shared/text'
import { workWeekStart } from './query'

interface Base {
  /** 화면에서 찾는 이름. 기록은 `e:`, 할 일은 `t:`, 알림은 `r:`, 구글 일정은 `g:`로 시작한다 */
  key: string
  date: string
  /** 0시부터 센 분. 시간을 정하지 않았으면 null */
  start: number | null
  end: number | null
}
export type PlanItem = Base & ({ kind: 'task'; task: ScheduledTask; parts: TaskParts } | { kind: 'entry'; entry: EntrySummary } | { kind: 'reminder'; reminder: Reminder } | { kind: 'google'; event: GoogleEvent })

export const taskItem = (task: ScheduledTask): PlanItem => {
  const parts = taskParts(task.text)
  return { kind: 'task', key: `t:${task.id}`, date: task.dueDate, start: parts.start, end: parts.end, task, parts }
}
export const entryItem = (entry: EntrySummary): PlanItem => ({ kind: 'entry', key: `e:${entry.id}`, date: entry.entryDate, start: entry.startTime && toMinutes(entry.startTime), end: entry.endTime && toMinutes(entry.endTime), entry }) as PlanItem
export const reminderItem = (reminder: Reminder): PlanItem => {
  const d = new Date(reminder.remindAt)
  return { kind: 'reminder', key: `r:${reminder.id}`, date: localDate(d), start: d.getHours() * 60 + d.getMinutes(), end: null, reminder }
}
/** 차지하는 자리. 끝을 적지 않은 일은 한 시간, 알림은 30분으로 본다. 시작과 끝이 같은 구글 일정도 누를 수 있게 15분을 준다 */
export const endOf = (x: PlanItem): number => Math.min(x.kind === 'google' ? Math.max(x.end ?? 0, x.start! + 15) : x.end ?? x.start! + (x.kind === 'reminder' ? 30 : DEFAULT_MINUTES), 1440)

/** 그날 시간을 정한 기록, 알림, 구글 일정을 시간순으로. 할 일은 할 일 목록에 보이므로 넣지 않는다 */
export const daySchedule = (date: string, entries: readonly EntrySummary[], reminders: readonly Reminder[], google: readonly PlanItem[] = []): PlanItem[] =>
  [...entries.map(entryItem), ...reminders.map(reminderItem), ...google].filter((x) => x.date === date && x.start !== null).sort((a, b) => a.start! - b.start! || endOf(a) - endOf(b))

/** 보여 줄 시간. 바깥에 놓인 일이 있으면 그 시간까지 넓힌다 */
export function hourRange(items: readonly PlanItem[], from: number, to: number): [number, number] {
  const timed = items.filter((x) => x.start !== null)
  return [Math.floor(Math.min(from, ...timed.map((x) => x.start!)) / 60) * 60, Math.ceil(Math.max(to, ...timed.map(endOf)) / 60) * 60]
}
/** 길이를 지키며 시작을 옮긴다. 하루를 넘기지 않는다 */
export function moveSpan(x: { start: number | null; end: number | null }, start: number, step = 15): { start: number; end: number | null } {
  const at = Math.max(0, Math.min(1440 - step, start))
  return { start: at, end: x.start === null || x.end === null ? null : Math.min(at + x.end - x.start, 1440) }
}
/** 월요일부터 이레. 업무 계획은 월요일에 시작한다 */
export function workWeek(date: string): string[] {
  const start = workWeekStart(date)
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}
