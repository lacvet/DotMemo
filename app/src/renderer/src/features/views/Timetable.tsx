/** 하루 시간표. 시간을 정한 할 일과 기록, 알림을 놓고, 끌어서 시간을 정한다 */
import { useMemo, useRef, useState, type ReactElement } from 'react'
import { freeMinutes, spanLabel } from '../../../../shared/task-time'
import { useGoogleEvents } from '../../lib/google'
import { useEntries, useReminders, useTasks } from '../../lib/queries'
import { googlePlans } from './google'
import s from './home.module.css'
import { useFieldMap } from './menu'
import { endOf, entryItem, hourRange, reminderItem, taskItem } from './model/plan'
import { Hours, TimeColumn, useKeepFocus } from './TimeGrid'
import t from './timegrid.module.css'
import { tr } from '../../../../shared/i18n'

const HOUR = 58
const DAY_START = 9 * 60
const DAY_END = 18 * 60

export function Timetable({ date, now }: { date: string; now: number | null }): ReactElement {
  const { data: tasks } = useTasks({ from: date, to: date, includeDone: true })
  const { data: entries } = useEntries({ dateFrom: date, dateTo: date })
  const { data: reminders } = useReminders({ includeDone: true })
  const google = useGoogleEvents(date, date)
  const { map } = useFieldMap()
  const box = useRef<HTMLDivElement>(null)
  const keep = useKeepFocus(box)
  const [adding, setAdding] = useState(false)
  const items = useMemo(() => [...(tasks ?? []).map(taskItem), ...(entries ?? []).map(entryItem), ...(reminders ?? []).map(reminderItem), ...googlePlans(google, date, date)].filter((x) => x.start !== null && x.date === date), [tasks, entries, reminders, google, date])
  const [from, to] = hourRange(items, DAY_START, DAY_END)
  const busy = items.filter((x) => x.kind === 'entry' || x.kind === 'google' || (x.kind === 'task' && !x.task.isDone)).map((x) => ({ start: x.start!, end: endOf(x) }))
  const since = Math.max(DAY_START, now ?? DAY_START)
  return (
    <section aria-labelledby="timetable-title">
      <div className={s.head}>
        <h2 id="timetable-title">{now === null ? tr('시간표') : tr('오늘 시간표')}</h2>
        <span className={s.free}>{since < DAY_END ? tr('18시까지 {spanLabel} 비어 있음', { spanLabel: spanLabel(freeMinutes(busy, since, DAY_END)) }) : ''}</span>
      </div>
      <div ref={box} className={t.day} style={{ height: ((to - from) / 60) * HOUR + 1 }}>
        <Hours from={from} to={to} hour={HOUR} />
        <TimeColumn date={date} items={items} from={from} to={to} hour={HOUR} now={now} map={map} keep={keep} onAdding={setAdding} />
      </div>
      {!items.length && !adding && <p className={s.tableHint}>{tr('할 일을 여기로 끌거나 빈 칸을 눌러 시간을 정하세요. ‘내일 14시 업체 전화’처럼 적어도 됩니다.')}</p>}
    </section>
  )
}
