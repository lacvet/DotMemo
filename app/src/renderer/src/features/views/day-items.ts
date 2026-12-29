/** 달력에서 날짜를 우클릭하면 열리는 메뉴 */
import { CalendarDays, CalendarOff, CalendarPlus2, CalendarRange, FilePlus2, Sparkles } from 'lucide-react'
import { tr } from '../../../../shared/i18n'
import type { Leave } from '../../../../shared/leave'
import { newSpan } from '../../lib/day-spans'
import { canRun } from '../../lib/shortcuts'
import type { MenuItem } from '../../ui'
import { openPlan } from '../ai'
import { createEntry } from './actions'
import { openWeek, useCalendarDate } from './calendar-date'
import { leaveItems } from './LeavePanel'

export const dayItems = (date: string, leave: Leave | undefined, editOff?: () => void): MenuItem[] => [
  { label: tr('이 날에 새 기록'), icon: FilePlus2, onSelect: () => void createEntry({ entryDate: date }) },
  { separator: true },
  ...leaveItems(date, leave),
  { separator: true },
  { label: tr('여러 날 일정 넣기…'), icon: CalendarPlus2, onSelect: () => newSpan(date) },
  // 이 명령은 AI를 이어 두었을 때만 있다
  ...(canRun('ai_plan') ? [{ label: tr('AI로 일정 만들기'), icon: Sparkles, onSelect: () => openPlan({ date }) }] : []),
  ...(editOff ? [{ label: tr('회사 쉬는 날로 정하기…'), icon: CalendarOff, onSelect: editOff }] : []),
  { label: tr('이 날 보기'), icon: CalendarDays, onSelect: () => useCalendarDate.setState({ date, unit: 'day' }) },
  { label: tr('이 주 보기'), icon: CalendarRange, onSelect: () => openWeek(date) }
]
