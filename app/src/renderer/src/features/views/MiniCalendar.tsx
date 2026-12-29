import { useState, type ReactElement } from 'react'
import { tr } from '../../../../shared/i18n'
import { showTitle } from '../../../../shared/day-title'
import { addDays, localDate } from '../../lib/format'
import { useCalendar } from '../../lib/queries'
import { useWeeks } from '../../lib/weeks'
import { monthGrid, monthOf } from './model/dates'
import { MonthCalendar, type DayMark } from './parts'

/** 기록이 있는 날에 점을 찍는 작은 달력. 사이드바와 기록의 날짜 칸이 쓴다 */
export function MiniCalendar({ value, onSelect, onWeek }: { value: string | null; onSelect: (date: string) => void; onWeek?: (monday: string) => void }): ReactElement {
  const [month, setMonth] = useState(monthOf(value ?? localDate()))
  const [last, setLast] = useState(value)
  // 밖에서 날짜가 바뀌면 그 달을 보여 준다
  if (value !== last) {
    setLast(value)
    if (value) setMonth(monthOf(value))
  }
  const { rule } = useWeeks()
  const from = monthGrid(month, rule.start)[0]!
  const { data } = useCalendar(from, addDays(from, 41))
  const marks = new Map<string, DayMark>((data ?? []).map((d) => [d.date, {
    entries: d.entryCount,
    title: [...d.titles.map((t) => showTitle(t.title)), d.entryCount > d.titles.length ? tr('외 {n}개', { n: d.entryCount - d.titles.length }) : '', d.taskCount ? tr('할 일 {n}개', { n: d.taskCount }) : '', d.reminderCount ? tr('알림 {n}개', { n: d.reminderCount }) : ''].filter(Boolean).join('\n')
  }]))
  return <MonthCalendar value={value} onSelect={onSelect} month={month} onMonth={setMonth} marks={marks} onWeek={onWeek} />
}
