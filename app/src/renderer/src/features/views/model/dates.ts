/** 달력·타임라인 날짜 계산 */
import { readDone } from '../../../../../shared/task-done'
import { addDays, localDate } from '../../../../../shared/text'
import { rowStart, type WeekStart } from '../../../../../shared/week'
import { workWeekStart } from './query'
import { lang } from '../../../../../shared/i18n'
import { atTime, weekdays, yearMonth } from '../../../../../shared/i18n/dates'

const utc = (d: string): number => {
  const [y, m, day] = d.split('-').map(Number)
  return Date.UTC(y!, m! - 1, day!)
}
/** b - a (일). 서머타임의 영향을 받지 않는다 */
export const dayDiff = (a: string, b: string): number => Math.round((utc(b) - utc(a)) / 86400000)
export const monthOf = (d: string): string => d.slice(0, 7)
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number)
  return localDate(new Date(y!, m! - 1 + n, 1)).slice(0, 7)
}
/** 같은 날짜를 n개월 옮긴다. 31일이 없는 달은 말일로 맞춘다 */
export function shiftMonth(date: string, n: number): string {
  const month = addMonths(monthOf(date), n)
  const last = dayDiff(`${month}-01`, `${addMonths(month, 1)}-01`)
  return `${month}-${String(Math.min(Number(date.slice(8)), last)).padStart(2, '0')}`
}
/** 그 달이 든 6주. 줄의 첫 요일은 설정을 따르고 처음에는 일요일이다 */
export function monthGrid(month: string, start: WeekStart = 0): string[] {
  const first = rowStart(`${month}-01`, start)
  return Array.from({ length: 42 }, (_, i) => addDays(first, i))
}
/** 달력 머리의 요일. 줄의 첫 요일부터 */
export const weekdaysFrom = (start: WeekStart): readonly string[] => { const all = weekdays(lang() === 'vi' ? 'narrow' : 'short'); return [...all.slice(start), ...all.slice(0, start)] }
/** '12월 23일 수요일'. 올해가 아니면 연도를 적는다 */
export const longDay = (date: string, today = localDate()): string =>
  atTime(new Date(`${date}T00:00:00`), { ...(date.slice(0, 4) !== today.slice(0, 4) && { year: 'numeric' }), month: 'long', day: 'numeric', weekday: 'long' })
export const monthLabel = (month: string): string => yearMonth(month)

/** 막대를 옮기거나 한쪽 끝을 늘린다. 시작이 끝을 넘어가지 않게 한다 */
export function dragBar(mode: 'move' | 'start' | 'end', start: string, end: string, days: number): { start: string; end: string } {
  if (mode === 'move') return { start: addDays(start, days), end: addDays(end, days) }
  if (mode === 'start') {
    const s = addDays(start, days)
    return { start: s > end ? end : s, end }
  }
  const e = addDays(end, days)
  return { start, end: e < start ? start : e }
}

/** 본문에서 예정일이 있는 할 일 한 줄의 날짜만 바꾼다. 줄바꿈 형식과 나머지 글자는 그대로 둔다 */
export function rescheduleTask(content: string, text: string, due: string, next: string): string | null {
  let hit = false
  const out = content.split('\n').map((line) => {
    if (hit) return line
    const m = /^([ \t]*(?:[-*+]|\d+[.)]) \[[ xX]\]\s+)(.+?)(\s+>)(\d{4}-\d{2}-\d{2})([ \t]*\r?)$/.exec(line)
    if (!m || readDone(m[2]!.trim()).text !== text || m[4] !== due) return line
    hit = true
    return `${m[1]}${m[2]}${m[3]}${next}${m[5]}`
  })
  return hit ? out.join('\n') : null
}
export type TaskBucket = 'overdue' | 'today' | 'week' | 'later' | 'done'
export function taskBucket(t: { dueDate: string; isDone: boolean }, today = localDate()): TaskBucket {
  if (t.isDone) return 'done'
  if (t.dueDate < today) return 'overdue'
  if (t.dueDate === today) return 'today'
  return t.dueDate <= addDays(workWeekStart(today), 6) ? 'week' : 'later'
}
export type DoneBucket = 'doneToday' | 'doneWeek' | 'doneLast' | 'doneBefore' | 'done'
/** 끝낸 날로 나눈 묶음. 끝낸 날이 없으면 'done' */
export function doneBucket(on: string | null, today = localDate()): DoneBucket {
  if (!on) return 'done'
  if (on === today) return 'doneToday'
  const week = workWeekStart(today)
  return on >= week ? 'doneWeek' : on >= addDays(week, -7) ? 'doneLast' : 'doneBefore'
}
/** 휴지통 자동 삭제까지 남은 날. 0이면 다음 정리 때 지워진다. days가 0 이하이면 자동 삭제하지 않는다 */
export function trashDaysLeft(deletedAt: string, days: number, now = Date.now()): number | null {
  if (!(days > 0)) return null
  return Math.max(0, Math.ceil((new Date(deletedAt).getTime() + days * 86400000 - now) / 86400000))
}
/** 알림의 날짜만 바꾸고 시각은 유지한다 */
export function moveReminder(iso: string, date: string): string {
  const t = new Date(iso)
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y!, m! - 1, d!, t.getHours(), t.getMinutes(), t.getSeconds()).toISOString()
}
/** 시작 날짜에서 첫 토요일까지의 날수. 시간 줄의 주말 자리를 칠할 때 쓴다 */
export const weekendAt = (from: string): number => (6 - new Date(`${from}T12:00:00`).getDay() + 7) % 7
