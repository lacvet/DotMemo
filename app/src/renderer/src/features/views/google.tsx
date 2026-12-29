/** 구글 달력에서 읽은 일정을 달력에 놓는다. 옮기거나 고치지 않고, 회의 기록으로만 만든다 */
import { CalendarPlus } from 'lucide-react'
import type { ReactElement } from 'react'
import { showTitle } from '../../../../shared/day-title'
import { eventsOn, onDay, type GoogleEvent } from '../../../../shared/google'
import { tr } from '../../../../shared/i18n'
import { addDays } from '../../../../shared/text'
import { toClock } from '../../../../shared/task-time'
import type { MenuItem } from '../../ui'
import { createEntry } from './actions'
import type { PlanItem } from './model/plan'
import type { Ev } from './schedule'
import { itemMenu } from './item-menu'
import s from './google.module.css'

const clock = (e: GoogleEvent, date: string): string => {
  const { start, end } = onDay(e, date)
  return start === null ? tr('종일') : end !== null && end > start ? `${toClock(start)} – ${toClock(end)}` : toClock(start)
}
/** 보이는 날마다 하나씩 나눈다 */
const spread = (events: readonly GoogleEvent[], from: string, to: string): { e: GoogleEvent; date: string }[] =>
  events.flatMap((e) => {
    const out: { e: GoogleEvent; date: string }[] = []
    for (let d = e.from < from ? from : e.from; d <= e.to && d <= to; d = addDays(d, 1)) out.push({ e, date: d })
    return out
  })
export const googleEvs = (events: readonly GoogleEvent[], from: string, to: string): Ev[] => spread(events, from, to).map(({ e, date }) => {
  const { start } = onDay(e, date)
  return { key: `${e.key}@${date}`, kind: 'google', date, title: e.title, time: start === null ? undefined : toClock(start), color: e.color ?? undefined, google: e }
})
export const googlePlans = (events: readonly GoogleEvent[], from: string, to: string): PlanItem[] =>
  spread(events, from, to).map(({ e, date }) => ({ kind: 'google', key: `${e.key}@${date}`, date, ...onDay(e, date), event: e }))

/** 구글의 일정은 그대로 두고, 같은 이름과 시간의 기록을 앱에 만든다 */
export function googleItems(e: GoogleEvent, date: string): MenuItem[] {
  const { start, end } = onDay(e, date)
  return [
    { heading: [clock(e, date), e.place].filter(Boolean).join(' · ') },
    {
      label: tr('회의 기록 만들기'), icon: CalendarPlus,
      onSelect: () => void createEntry({ entryDate: date, title: showTitle(e.title), startTime: start === null ? null : toClock(start), endTime: start === null || end === null || end <= start ? null : toClock(Math.min(end, 1439)) })
    }
  ]
}
/** 고른 날의 자세한 내용에 보이는 줄 */
export function GoogleRows({ events, date }: { events: readonly GoogleEvent[]; date: string }): ReactElement {
  return (
    <ul className={s.rows}>
      {eventsOn(events, date).map((e) => (
        <li key={e.key} {...itemMenu(() => googleItems(e, date))} style={{ '--c': e.color ?? 'var(--accent)' } as React.CSSProperties}>
          <strong>{showTitle(e.title)}</strong>
          <span>{[clock(e, date), e.place].filter(Boolean).join(' · ')}</span>
        </li>
      ))}
    </ul>
  )
}
