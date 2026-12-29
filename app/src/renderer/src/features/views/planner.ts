/** 시간표에서 끌거나 키보드로 옮긴 결과를 저장한다 */
import type { DragEvent } from 'react'
import { api, type Reminder } from '../../lib/api'
import { addDays, friendlyDate } from '../../lib/format'
import { toast, toastError } from '../../lib/toast'
import { toClock } from '../../../../shared/task-time'
import { latestEntry, latestTask, moveTask, timeEntry, timeTask } from './actions'
import { entryItem, moveSpan, taskItem, type PlanItem } from './model/plan'
import { tr } from '../../../../shared/i18n'

export const PLAN_MIME = 'application/x-snotion-plan'
/** 끌고 있는 것. 브라우저는 놓기 전까지 끌어 온 값을 알려 주지 않는다 */
let dragging: { item: PlanItem; grab: number } | null = null
export const dragged = (): typeof dragging => dragging
/** grab은 잡은 자리가 시작 시간에서 몇 분 뒤인지 */
export function dragPlan(e: DragEvent, item: PlanItem, grab = 0): void {
  dragging = { item, grab }
  e.dataTransfer.setData(PLAN_MIME, item.key)
  e.dataTransfer.effectAllowed = 'move'
}
export const isPlan = (e: DragEvent): boolean => e.dataTransfer.types.includes(PLAN_MIME)
export const droppedPlan = (e: DragEvent): typeof dragging => (dragging && e.dataTransfer.getData(PLAN_MIME) === dragging.item.key ? dragging : null)

/** 화면이 다시 그려지기 전이라도 가장 나중 값을 준다 */
const latest = (x: PlanItem): PlanItem => (x.kind === 'task' ? taskItem(latestTask(x.task)) : x.kind === 'entry' ? entryItem(latestEntry(x.entry)) : x)

/** 날짜와 시작 시간을 정한다. start가 null이면 시간을 뺀다. 알림은 시간을 뺄 수 없어 날짜만 옮긴다 */
export function placePlan(x: PlanItem, date: string, start: number | null): Promise<void> {
  if (x.kind === 'google') return Promise.resolve()
  if (x.kind === 'reminder') return moveReminderTo(x.reminder, date, start ?? x.start!)
  const to = start === null ? { start: null, end: null } : moveSpan(x, start)
  if (x.kind === 'entry') return timeEntry(x.entry, to.start, to.end, date)
  return start === null && x.start === null ? moveTask(x.task, date) : timeTask(x.task, to.start, to.end, date)
}
/** 키보드로 옮긴다. 누르고 있으면 그리기보다 먼저 다음 키가 오므로 가장 나중 값에서 옮긴다 */
export function shiftPlan(shown: PlanItem, minutes: number, days = 0): void {
  const x = latest(shown)
  void placePlan(x, addDays(x.date, days), x.start === null ? null : x.start + minutes)
}
async function moveReminderTo(r: Reminder, date: string, minutes: number): Promise<void> {
  const [y, m, d] = date.split('-').map(Number)
  const at = new Date(y!, m! - 1, d!, Math.floor(minutes / 60), minutes % 60).toISOString()
  if (at === r.remindAt) return
  try {
    await api.reminders.update(r.id, { remindAt: at })
    toast(tr('알림을 {friendlyDate} {toClock}로 옮겼습니다.', { friendlyDate: friendlyDate(date), toClock: toClock(minutes) }), { label: tr('실행 취소'), run: () => void api.reminders.update(r.id, { remindAt: r.remindAt }).catch(toastError) })
  } catch (e) {
    toastError(e)
  }
}
