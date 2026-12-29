/** 연차. 셈은 shared/leave에 있고 여기서는 읽고 적는 일만 한다 */
import { type Msg, tr, trLater } from '../../../shared/i18n'
import { type Leave, LEAVE_SCOPE, type LeaveBook, type LeaveKind, givenId, leaveDates, leaveId, readLeave, START_ID } from '../../../shared/leave'
import type { SavedView } from '../../../shared/types'
import { api } from './api'
import { queryClient, useViews } from './queries'
import { toast, toastError } from './toast'

const made = new WeakMap<SavedView[], LeaveBook>()
const EMPTY = readLeave([])
const from = (rows: SavedView[] | undefined): LeaveBook => {
  if (!rows) return EMPTY
  if (!made.has(rows)) made.set(rows, readLeave(rows))
  return made.get(rows)!
}
export const useDayLeave = (): LeaveBook => from(useViews(LEAVE_SCOPE).data)

export const LEAVE_LABEL: Record<LeaveKind, Msg> = { day: trLater('연차'), am: trLater('오전 반차'), pm: trLater('오후 반차'), quarter: trLater('반반차') }
/** '오전 반차 · 병원' */
export const leaveLabel = (d: Pick<Leave, 'kind' | 'memo'>): string => [tr(LEAVE_LABEL[d.kind]), d.memo].filter(Boolean).join(' · ')

const ROW = { scope: LEAVE_SCOPE, type: 'list', sortOrder: 0, name: '연차' } as const
type Day = Omit<Leave, 'id'>
const put = (d: Day): Promise<unknown> => api.views.save({ ...ROW, id: leaveId(d.date), config: { leave: { date: d.date, kind: d.kind, ...(d.memo && { memo: d.memo }) } } })
const drop = (date: string): Promise<void> => api.views.remove(leaveId(date))
const now = (): LeaveBook => from(queryClient.getQueryData<SavedView[]>(['views', LEAVE_SCOPE]))

/** 여러 날을 한꺼번에 바꾼다. 없앨 날을 먼저 지우지 않는다. 사이에 멈춰도 적은 연차가 사라지지 않는다 */
async function change(next: readonly Day[], gone: readonly string[], message: string): Promise<void> {
  const touched = new Set([...next.map((d) => d.date), ...gone])
  const before = now().days.filter((d) => touched.has(d.date))
  const back = async (): Promise<void> => {
    for (const d of before) await put(d)
    for (const date of touched) if (!before.some((d) => d.date === date)) await drop(date)
  }
  try {
    for (const d of next) await put(d)
    for (const date of gone) await drop(date)
    toast(message, { label: tr('실행 취소'), run: () => void back().catch(toastError) })
  } catch (e) {
    toastError(e)
  }
}
export const setLeave = (d: Day, when: string): Promise<void> => change([d], [], tr('{date} {leave}를 넣었습니다.', { date: when, leave: tr(LEAVE_LABEL[d.kind]) }))
export const dropLeave = (d: Leave, when: string): Promise<void> => change([], [d.date], tr('{date} {leave}를 지웠습니다.', { date: when, leave: tr(LEAVE_LABEL[d.kind]) }))
/** 옮길 날에 이미 있으면 옮기지 않는다 */
export function moveLeave(d: Leave, to: string, when: string): Promise<void> | void {
  if (now().days.some((x) => x.date === to)) return void toastError(new Error(tr('그날에는 이미 연차가 있습니다.')))
  return change([{ ...d, date: to }], [d.date], tr('{leave}를 {date}로 옮겼습니다.', { date: when, leave: tr(LEAVE_LABEL[d.kind]) }))
}
/** 기간에서 쉬는 날과 이미 연차가 있는 날을 빼고 하루씩 넣는다. 넣은 날의 수를 돌려준다 */
export async function addLeaves(first: string, last: string, isOff: (date: string) => boolean): Promise<number> {
  const has = new Set(now().days.map((d) => d.date))
  const dates = leaveDates(first, last, isOff).filter((d) => !has.has(d))
  if (dates.length) await change(dates.map((date) => ({ date, kind: 'day', memo: '' })), [], tr('연차 {n}일을 넣었습니다.', { n: dates.length }))
  return dates.length
}
export async function setGiven(year: number, given: number | null): Promise<void> {
  await (given === null ? api.views.remove(givenId(year)) : api.views.save({ ...ROW, id: givenId(year), config: { leave: { year, given } } })).catch(toastError)
}
export async function setStart(start: string): Promise<void> {
  await api.views.save({ ...ROW, id: START_ID, config: { leave: { start } } }).catch(toastError)
}
