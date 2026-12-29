/** 달력의 주·일 보기. 시간을 정한 일은 시간표에, 나머지는 '종일' 칸에 둔다 */
import { listed, tr } from '../../../../shared/i18n'
import { Plus } from 'lucide-react'
import { useMemo, useRef, useState, type DragEvent, type ReactElement } from 'react'
import { dayLabel } from '../../../../shared/day-names'
import { joinLeave, type Leave } from '../../../../shared/leave'
import { useDayLeave } from '../../lib/day-leave'
import { addDays, friendlyDate, parseDate, weekday } from '../../lib/format'
import { useGoogleEvents } from '../../lib/google'
import { useEntries, useReminders, useTasks } from '../../lib/queries'
import { useSpans } from '../../lib/day-spans'
import { useDayMarks } from '../../lib/workdays'
import { IconButton, useTurn } from '../../ui'
import { dayItems } from './day-items'
import { googlePlans } from './google'
import { itemMenu } from './item-menu'
import { LeaveBar } from './LeavePanel'
import { useNow } from './home-date'
import { useFieldMap } from './menu'
import { bandKey, placed, runs } from './model/lanes'
import { entryItem, hourRange, reminderItem, taskItem, type PlanItem } from './model/plan'
import { Failed } from './parts'
import { droppedPlan, isPlan, placePlan } from './planner'
import { SpanBars } from './SpanBar'
import { Hours, PlanChip, SlotAdd, TimeColumn, useKeepFocus } from './TimeGrid'
import t from './timegrid.module.css'

const HOUR = 52
/** 한 날에 보여 줄 '종일' 줄 수 */
const MAX = 4

export function WeekTable({ days, onDate, onDay }: { days: readonly string[]; onDate: (d: string) => void; onDay: (d: string) => void }): ReactElement {
  const from = days[0]!
  const to = days.at(-1)!
  const { today, minutes } = useNow()
  const markOf = useDayMarks()
  const { days: leaves } = useDayLeave()
  const off = (d: string): Leave | undefined => leaves.find((x) => x.date === d)
  const joins = useMemo(() => joinLeave(leaves), [leaves])
  const spans = useSpans()
  const bands = placed(days, spans, (d) => !!off(d))
  const names = runs(days, (d) => bands.get(d)!.map(({ span, lane }) => ({ key: bandKey(span, d), band: { id: span.id, lane } })))
  const { map } = useFieldMap()
  const entriesQ = useEntries({ dateFrom: from, dateTo: to, sort: 'createdAt', ascending: true })
  const tasksQ = useTasks({ from, to, includeDone: true })
  const remindQ = useReminders({ includeDone: true })
  const google = useGoogleEvents(from, to)
  const box = useRef<HTMLDivElement>(null)
  const keep = useKeepFocus(box)
  useTurn(box, from)
  const [all, setAll] = useState(false)
  const [adding, setAdding] = useState<string | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const items = useMemo(() => [...(tasksQ.data ?? []).map(taskItem), ...(entriesQ.data ?? []).map(entryItem), ...(remindQ.data ?? []).map(reminderItem), ...googlePlans(google, from, to)].filter((x) => x.date >= from && x.date <= to), [tasksQ.data, entriesQ.data, remindQ.data, google, from, to])
  const byDay = useMemo(() => Map.groupBy(items, (x) => x.date), [items])
  const failed = [entriesQ, tasksQ, remindQ].find((q) => q.isError && !q.data)
  if (failed) return <Failed failed={tr('달력을 불러오지 못했습니다')} error={failed.error} retry={() => { void entriesQ.refetch(); void tasksQ.refetch(); void remindQ.refetch() }} />
  const [top, bottom] = hourRange(items, 9 * 60, 19 * 60)
  const free = (d: string): PlanItem[] => (byDay.get(d) ?? []).filter((x) => x.start === null)
  const hidden = days.reduce((n, d) => n + Math.max(0, free(d).length - MAX), 0)
  // 보이는 날 밖으로 옮기면 그 주를 따라간다
  const move = (by: number, date: string): void => { const d = addDays(date, by); if (!days.includes(d)) onDate(d) }
  const drop = (e: DragEvent, d: string): void => {
    setOver(null)
    const x = droppedPlan(e)
    if (!x) return
    e.preventDefault()
    void placePlan(x.item, d, null)
  }
  return (
    <div ref={box} className={t.table} data-single={days.length === 1} style={{ '--n': days.length } as React.CSSProperties}>
      <div className={t.top}>
        {days.length > 1 && (
          <div className={t.row}>
            <span />
            {days.map((d) => {
              const mark = markOf(d)
              return (
                <button key={d} type="button" className={t.dayHead} {...itemMenu(() => dayItems(d, off(d)))} data-off={!!mark?.off || parseDate(d).getDay() === 0} aria-current={d === today ? 'date' : undefined} aria-label={listed([friendlyDate(d), ...(mark ? [dayLabel(mark)] : []), tr('하루만 보기')])} title={mark ? dayLabel(mark) : tr('하루만 보기')} onClick={() => onDay(d)}>
                  {weekday(d)} <strong>{Number(d.slice(8))}</strong>{mark && <small className="truncate">{dayLabel(mark)}</small>}
                </button>
              )
            })}
          </div>
        )}
        {/* biome-ignore lint/a11y/useSemanticElements: 끌어 놓는 칸이라 table을 쓰지 않는다 */}
        <div className={t.row} role="grid" aria-label={tr('종일')}>
          <span className={t.allDay}>{tr('종일')}</span>
          {/* biome-ignore lint/a11y/useSemanticElements: 위와 같다 */}
          {/* biome-ignore lint/a11y/useFocusableInteractive: 칸 안의 단추가 초점을 받는다 */}
          <div role="row" className={t.allRow}>
            {days.map((d, i) => {
              const list = free(d)
              return (
                // biome-ignore lint/a11y/useSemanticElements: 위와 같다
                // biome-ignore lint/a11y/useKeyWithClickEvents: 키보드로는 칸의 더하기 단추를 쓴다
                // biome-ignore lint/a11y/useFocusableInteractive: 칸 안의 단추가 초점을 받는다
                <div
                  key={d} role="gridcell" className={t.allCell} data-date={d} data-today={d === today} data-over={over === d} aria-label={listed([friendlyDate(d), tr('시간을 정하지 않은 항목 {n}개', { n: list.length })])}
                  onClick={(e) => { if (e.target === e.currentTarget) setAdding(d) }}
                  {...itemMenu(() => dayItems(d, off(d)))}
                  onDragOver={(e) => { if (isPlan(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setOver(d) } }}
                  onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null) }}
                  onDrop={(e) => drop(e, d)}
                >
                  {off(d) && <LeaveBar leave={off(d)!} join={joins.get(d)} first={i === 0} />}
                  <SpanBars date={d} list={bands.get(d)!} names={(x) => names.get(bandKey(x, d))} top={off(d) ? 1 : 0} />
                  {(all ? list : list.slice(0, MAX)).map((x) => <PlanChip key={x.key} item={x} map={map} keep={keep} onDay={move} />)}
                  {!all && list.length > MAX && <button type="button" className={t.more} onClick={() => setAll(true)}>{tr('{n}개 더', { n: list.length - MAX })}</button>}
                  <IconButton icon={Plus} size="sm" className={t.plus} label={tr('{date}에 추가', { date: friendlyDate(d) })} onClick={() => setAdding(d)} />
                  {adding === d && <SlotAdd start={null} top={0} end={i > 3} date={d} onClose={() => setAdding(null)} />}
                </div>
              )
            })}
          </div>
        </div>
        {all && hidden > 0 && <button type="button" className={t.fold} onClick={() => setAll(false)}>{tr('접기')}</button>}
      </div>
      <div className={t.body} style={{ height: ((bottom - top) / 60) * HOUR + 1 }}>
        <Hours from={top} to={bottom} hour={HOUR} />
        {days.map((d, i) => (
          <div key={d} className={t.col} data-today={d === today && days.length > 1}>
            <TimeColumn date={d} items={(byDay.get(d) ?? []).filter((x) => x.start !== null)} from={top} to={bottom} hour={HOUR} now={d === today ? minutes : null} brief={days.length > 1} end={i > 3} map={map} keep={keep} onDay={move} />
          </div>
        ))}
      </div>
    </div>
  )
}
