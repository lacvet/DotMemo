/** 달력 화면이 보고 있는 날과 단위. 통계나 주차에서 그날의 달력을 열 수 있게 화면 밖에 둔다 */
import { create } from 'zustand'
import { rowMonday } from '../../../../shared/week'
import { localDate } from '../../lib/format'
import { useUi } from '../../lib/store'

export type CalendarUnit = 'month' | 'week' | 'day'
/** unit이 null이면 마지막에 쓰던 단위(v5_calendar_mode)를 따른다 */
export const useCalendarDate = create<{ date: string; unit: CalendarUnit | null }>()(() => ({ date: localDate(), unit: null }))
export const setCalendarDate = (date: string): void => useCalendarDate.setState({ date })
export function openCalendarAt(date: string): void {
  useCalendarDate.setState({ date })
  useUi.getState().open({ type: 'calendar' })
}
/** 그 주의 주 보기로 간다. 오늘이 든 주면 오늘을 고른다 */
export function openWeek(monday: string): void {
  const today = localDate()
  useCalendarDate.setState({ date: rowMonday(today, 1) === monday ? today : monday, unit: 'week' })
  useUi.getState().open({ type: 'calendar' })
}
