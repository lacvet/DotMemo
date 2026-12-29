/** 날짜 칸 격자. 항목(기록·할 일·알림)을 끌어 다른 날로 옮긴다. */
import { listed, tr } from '../../../../shared/i18n'
import { DndContext, DragOverlay, PointerSensor, pointerWithin, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { Bell, Calendar, CalendarRange, ChevronLeft, ChevronRight, Plus, Square, SquareCheck, TreePalm } from 'lucide-react'
import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactElement, type ReactNode } from 'react'
import { dayLabel } from '../../../../shared/day-names'
import type { GoogleEvent } from '../../../../shared/google'
import { showTitle } from '../../../../shared/day-title'
import { slashDay } from '../../../../shared/i18n/dates'
import { rowStart } from '../../../../shared/week'
import type { LeaveKind } from '../../../../shared/leave'
import type { DayMark } from '../../../../shared/workdays'
import { addDays, cx, dateRange, friendlyDate, localDate } from '../../lib/format'
import { leaveLabel, useDayLeave } from '../../lib/day-leave'
import { useWeeks } from '../../lib/weeks'
import { useDayMarks } from '../../lib/workdays'
import { Button, Flip, IconButton, Popover, useDropped, useTurn, type MenuItem } from '../../ui'
import { itemMenu } from './item-menu'
import { openWeek, type CalendarUnit } from './calendar-date'
import { isMenuKey, openContextMenu } from './menu'
import { longDay, monthGrid, monthLabel, monthOf, shiftMonth, weekdaysFrom } from './model/dates'
import { type Band, fit, type Fit, runs } from './model/lanes'
import { workWeek } from './model/plan'
import { enter, MonthCalendar, QuickAdd } from './parts'
import p from './parts.module.css'
import s from './schedule.module.css'
import { WeekBadge, WeekNo } from './WeekNo'

export interface Ev {
  key: string
  kind: 'entry' | 'task' | 'reminder' | 'leave' | 'span' | 'google'
  date: string
  title: string
  icon?: string | null
  color?: string
  time?: string
  done?: boolean
  late?: boolean
  /** 이름 뒤에 옅게 적는 말 */
  sub?: string
  /** 연차의 종류. 하루가 아니면 막대의 그만큼만 채운다 */
  part?: LeaveKind
  /** 이어서 쉬는 날. 칸을 넘어 하나의 띠로 보인다. quiet면 앞 칸에 이름이 있다 */
  join?: { prev: boolean; next: boolean; quiet: boolean }
  /** 여러 날 일정의 자리. 한 주에서는 어느 칸에서나 같은 줄이다. until은 마지막 날, when은 기간을 적은 말 */
  band?: Band
  until?: string
  when?: string
  /** 우클릭 메뉴 대상 기록 */
  entryId?: string
  /** 구글 달력의 일정. 옮길 수 없다 */
  google?: GoogleEvent
  on?: boolean
}
export function EvBody({ ev }: { ev: Ev }): ReactElement {
  return (
    <>
      {ev.kind === 'task' ? (ev.done ? <SquareCheck size={12} /> : <Square size={12} />) : ev.kind === 'reminder' ? <Bell size={12} /> : ev.kind === 'leave' ? <TreePalm size={12} /> : ev.kind === 'span' ? <CalendarRange size={12} /> : ev.kind === 'google' && !ev.time ? <Calendar size={12} /> : ev.time && <i aria-hidden />}
      {ev.time && <time>{ev.time}</time>}
      <span className="truncate">{ev.icon && `${ev.icon} `}{showTitle(ev.title)}{ev.sub && <small> {ev.sub}</small>}</span>
    </>
  )
}
/** 모양을 정하는 값. 시간이 없는 기록과 연차는 채운 막대, 시간이 있는 것은 점, 할 일은 네모다 */
const lookOf = (ev: Ev) => ({
  'data-kind': ev.kind, 'data-timed': ev.kind === 'entry' && !!ev.time, 'data-done': ev.done, 'data-late': ev.late, 'data-past': (ev.until ?? ev.date) < localDate(), 'data-part': ev.part,
  'data-prev': ev.join?.prev, 'data-next': ev.join?.next, 'data-quiet': ev.join?.quiet,
  style: ev.color ? ({ '--c': ev.color } as CSSProperties) : undefined
})
const evLabel = (ev: Ev): string => listed([`${{ entry: tr('기록@@하나'), task: tr('할 일'), reminder: tr('알림'), leave: tr('연차'), span: tr('일정'), google: tr('구글 일정') }[ev.kind]}: ${listed([showTitle(ev.title), ev.sub].filter((x) => !!x).map(String))}`, ev.when ?? friendlyDate(ev.date)])
/** 기록은 EntryContext가 메뉴를 연다 */
const menuOf = (ev: Ev, items?: (ev: Ev) => MenuItem[]): ReturnType<typeof itemMenu> | undefined => (items && ev.kind !== 'entry' ? itemMenu(() => items(ev)) : undefined)
/** skip: 위에 비울 줄의 수. run: 띠의 이름을 적을 칸이면 이어진 칸의 수 */
function EvItem({ ev, skip, run, onOpen, onShift, items }: { ev: Ev; skip: number; run?: number; items?: (ev: Ev) => MenuItem[]; onOpen: (ev: Ev, e: MouseEvent | KeyboardEvent) => void; onShift: (ev: Ev, days: number) => void }): ReactElement {
  const d = useDraggable({ id: ev.key, data: { ev }, disabled: ev.kind === 'google' })
  const look = lookOf(ev)
  return (
    <button
      ref={d.setNodeRef} type="button" className={s.ev} {...look} data-quiet={ev.band ? !run : look['data-quiet']} style={{ ...look.style, '--skip': skip || undefined, '--run': run } as CSSProperties} data-ghost={d.isDragging} data-on={ev.on} data-ev={ev.key} data-flip={ev.key} data-entry-id={ev.kind === 'entry' ? ev.entryId : undefined} tabIndex={-1}
      aria-label={evLabel(ev)} title={[ev.time, ev.title, ev.when, ev.sub].filter(Boolean).join(' ')}
      onPointerDown={d.listeners?.['onPointerDown'] as never}
      {...menuOf(ev, items)}
      onClick={(e) => { e.stopPropagation(); onOpen(ev, e) }}
      onKeyDown={(e) => {
        const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]
        if (step && e.altKey) { e.preventDefault(); e.stopPropagation(); if (ev.kind !== 'google') onShift(ev, step) }
        else if (step && Math.abs(step) === 7) {
          e.preventDefault()
          e.stopPropagation()
          const el = (step > 0 ? e.currentTarget.nextElementSibling : e.currentTarget.previousElementSibling) as HTMLElement | null
          if (el) el.focus()
          else e.currentTarget.closest<HTMLElement>('[data-date]')?.focus()
        } else if (e.key === 'Escape') { e.stopPropagation(); e.currentTarget.closest<HTMLElement>('[data-date]')?.focus() }
        else if (isMenuKey(e)) { e.preventDefault(); openContextMenu(e.currentTarget) }
        else if (e.key === 'Enter' || e.key === ' ') e.stopPropagation()
      }}
    >
      <EvBody ev={ev} />
    </button>
  )
}
function Cell({ date, month, items, fitted, max, names, picked, tab, mark, evItems, dayItems, onOpen, onShift, onAdd, onPick, render }: {
  date: string; month: string; items: Ev[]; fitted: Fit; max: number; names: ReadonlyMap<string, number>; picked: boolean; tab: boolean; mark: DayMark | null; evItems?: (ev: Ev) => MenuItem[]; dayItems?: (date: string) => MenuItem[]
  onOpen: (ev: Ev, e: MouseEvent | KeyboardEvent) => void; onShift: (ev: Ev, days: number) => void; onAdd?: (date: string, title: string) => void; onPick?: (date: string) => void
  render: { adding: boolean; setAdding: (on: boolean) => void }
}): ReactElement {
  const drop = useDroppable({ id: date })
  const [more, setMore] = useState(false)
  const shown = items.slice(0, fitted.shown)
  const over = items.length - shown.length
  return (
    // biome-ignore lint/a11y/useSemanticElements: 날짜 칸 격자라 td를 쓸 수 없다
    // biome-ignore lint/a11y/useKeyWithClickEvents: 키보드는 격자의 onKeyDown에서 처리한다
    <div
      {...(dayItems && itemMenu(() => dayItems(date)))}
      ref={drop.setNodeRef} className={s.cell} role="gridcell" tabIndex={tab ? 0 : -1} data-date={date} data-out={monthOf(date) !== month} data-today={date === localDate()} data-over={drop.isOver} data-picked={picked}
      data-off={!!mark?.off} aria-label={listed([friendlyDate(date), ...(mark ? [dayLabel(mark)] : []), tr('항목 {n}개', { n: items.length })])} onClick={() => onPick?.(date)} onDoubleClick={(e) => e.target === e.currentTarget && render.setAdding(true)}
    >
      <div className={s.cellHead}>
        {onAdd && <IconButton className={s.add} icon={Plus} size="sm" label={tr('{date}에 새 기록', { date: friendlyDate(date) })} tabIndex={-1} onClick={(e) => { e.stopPropagation(); render.setAdding(true) }} />}
        {mark && <span className={s.off} title={dayLabel(mark)}>{dayLabel(mark)}</span>}
        <span className={s.num} title={mark ? dayLabel(mark) : undefined}>{date.endsWith('-01') ? slashDay(date) : Number(date.slice(8))}</span>
      </div>
      <div className={s.items} data-roomy={fitted.rows * 38 <= max * 24} data-bands={items.some((x) => x.band)}>
        {render.adding && onAdd && <QuickAdd placeholder={tr('제목')} onAdd={(t) => onAdd(date, t)} onClose={() => render.setAdding(false)} />}
        {shown.map((ev, i) => <EvItem key={ev.key} ev={ev} skip={fitted.skips[i]!} run={names.get(ev.key)} onOpen={onOpen} onShift={onShift} items={evItems} />)}
        {over > 0 && (
          <Popover open={more} onOpenChange={setMore} width={260} className={s.pop} trigger={<button type="button" className={s.rest} tabIndex={-1} onClick={(e) => e.stopPropagation()}>{tr('{n}개 더', { n: over })}</button>}>
            <span className={s.popHead}>{friendlyDate(date)}</span>
            <div className={s.popList}>{items.map((ev) => <button key={ev.key} {...menuOf(ev, evItems)} type="button" className={s.ev} {...lookOf({ ...ev, join: undefined })} data-entry-id={ev.kind === 'entry' ? ev.entryId : undefined} onClick={(e) => { setMore(false); onOpen(ev, e) }}><EvBody ev={ev} /></button>)}</div>
          </Popover>
        )}
      </div>
    </div>
  )
}

/** '2026년 12월', '12월 21일 – 27일', '12월 23일 수요일' */
function unitLabel(date: string, unit: CalendarUnit): string {
  if (unit === 'month') return monthLabel(monthOf(date))
  if (unit === 'day') return longDay(date)
  const days = workWeek(date)
  return dateRange(days[0]!, days[6]!)
}
/** 달 이동 막대. 달 이름을 누르면 연·월을 바로 고른다. title이면 화면의 머리글로 쓴다 */
export function MonthNav({ date, onDate, unit = 'month', title, children }: { date: string; onDate: (d: string) => void; unit?: CalendarUnit; title?: boolean; children?: ReactNode }): ReactElement {
  const [open, setOpen] = useState(false)
  const [month, setMonth] = useState(monthOf(date))
  const markOf = useDayMarks()
  const leave = useDayLeave().days.find((d) => d.date === date)
  const { on: weeks } = useWeeks()
  const step = (d: number): void => onDate(unit === 'month' ? shiftMonth(date, d) : addDays(date, unit === 'week' ? d * 7 : d))
  const [prev, next] = { month: [tr('이전 달'), tr('다음 달')], week: [tr('이전 주'), tr('다음 주')], day: [tr('이전 날'), tr('다음 날')] }[unit]
  const picker = (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); setMonth(monthOf(date)) }} className={s.pop} width={244} trigger={<button type="button" className={s.month} title={tr('연·월 선택')}>{unitLabel(date, unit)}</button>}>
      <MonthCalendar autoFocus value={date} month={month} onMonth={setMonth} onSelect={(d) => { onDate(d); setOpen(false) }} onWeek={title ? (d) => { setOpen(false); openWeek(d) } : undefined} />
    </Popover>
  )
  return (
    <div className={title ? cx(p.head, s.title) : s.nav} data-unit={unit} data-badge={weeks || undefined}>
      {title ? <h1>{picker}</h1> : picker}
      {title && unit !== 'day' && <WeekBadge day={date} month={unit === 'month'} />}
      <IconButton icon={ChevronLeft} label={prev!} onClick={() => step(-1)} />
      <IconButton icon={ChevronRight} label={next!} onClick={() => step(1)} />
      <Button size="sm" variant="ghost" onClick={() => onDate(localDate())}>{unit === 'week' ? tr('이번 주') : tr('오늘')}</Button>
      {unit === 'day' && markOf(date) && <span className={s.dayOff} data-off={markOf(date)!.off}>{dayLabel(markOf(date)!)}</span>}
      {unit === 'day' && leave && <span className={s.dayOff} data-leave>{leaveLabel(leave)}</span>}
      <span style={{ flex: 1 }} />
      {children}
    </div>
  )
}

const EMPTY: Fit = { shown: 0, skips: [], rows: 0 }
export interface DayGridProps {
  /** 보고 있는 날짜(달을 정한다) */
  date: string
  onDate: (d: string) => void
  events: ReadonlyMap<string, Ev[]>
  onOpen: (ev: Ev, e: MouseEvent | KeyboardEvent) => void
  onMove: (ev: Ev, date: string) => void
  onAdd?: (date: string, title: string) => void
  /** 칸을 누르면 고른다(상세 표시용) */
  picked?: string | null
  onPick?: (d: string) => void
  /** 우클릭 메뉴. 항목(기록은 빼고)과 날짜 칸 */
  evItems?: (ev: Ev) => MenuItem[]
  dayItems?: (date: string) => MenuItem[]
}
/** 키보드: 화살표 = 날짜, PageUp/PageDown = 달, Enter = 칸 안의 첫 항목으로, N = 새 기록. 항목에서 Alt+화살표 = 날짜 옮기기 */
export function DayGrid({ date, onDate, events, onOpen, onMove, onAdd, picked, onPick, evItems, dayItems }: DayGridProps): ReactElement {
  const month = monthOf(date)
  const markOf = useDayMarks()
  const { on: weeks, rule } = useWeeks()
  const all = monthGrid(month, rule.start)
  // 마지막 줄이 모두 다음 달이면 그리지 않는다
  const days = monthOf(all[35]!) !== month ? all.slice(0, 35) : all
  const box = useRef<HTMLDivElement>(null)
  const [max, setMax] = useState(3)
  const [adding, setAdding] = useState<string | null>(null)
  const [drag, setDrag] = useState<Ev | null>(null)
  const focus = useRef<{ date?: string; ev?: string } | null>(null)
  const rows = days.length / 7
  // 칸마다 보일 수, 그리고 띠의 이름을 적을 칸
  const fits = useMemo(() => new Map([...events].map(([d, list]) => [d, fit(list, max)])), [events, max])
  const names = useMemo(() => {
    const shown = (d: string): Ev[] => events.get(d)?.slice(0, fits.get(d)!.shown) ?? []
    return new Map(Array.from({ length: rows }, (_, i) => [...runs(days.slice(i * 7, i * 7 + 7), shown)]).flat())
  }, [events, fits, days[0], rows])
  useEffect(() => {
    if (!box.current) return
    const ro = new ResizeObserver(([e]) => setMax(Math.max(1, Math.floor((e!.contentRect.height / rows - 32) / 24))))
    ro.observe(box.current)
    return () => ro.disconnect()
  }, [rows])
  useEffect(() => {
    const f = focus.current
    if (!f) return
    const el = f.ev ? box.current?.querySelector<HTMLElement>(`[data-ev="${CSS.escape(f.ev)}"]`) : box.current?.querySelector<HTMLElement>(`[data-date="${f.date}"]`)
    if (el) { focus.current = null; el.focus() }
  })
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))
  const onKey = (e: KeyboardEvent<HTMLDivElement>): void => {
    const cell = e.target as HTMLElement
    const d = cell.dataset?.['date']
    if (!d || e.altKey || e.metaKey || e.ctrlKey) return
    const next: Record<string, () => string> = {
      ArrowLeft: () => addDays(d, -1), ArrowRight: () => addDays(d, 1), ArrowUp: () => addDays(d, -7), ArrowDown: () => addDays(d, 7),
      Home: () => rowStart(d, rule.start), End: () => addDays(rowStart(d, rule.start), 6), PageUp: () => shiftMonth(d, -1), PageDown: () => shiftMonth(d, 1)
    }
    if (next[e.key]) {
      const to = next[e.key]!()
      focus.current = { date: to }
      onDate(to)
      onPick?.(to)
    } else if (e.code === 'KeyN' && onAdd) setAdding(d)
    else if (enter(e)) (cell.querySelector<HTMLElement>('[data-ev]') ?? cell).focus()
    else return
    e.preventDefault()
    e.stopPropagation()
  }
  const move = (ev: Ev, to: string): void => { if (to !== ev.date) onMove(ev, to) }
  const dropped = useDropped((key, d) => box.current?.querySelector(`[data-date="${d}"] [data-ev="${CSS.escape(key)}"]`))
  const onEnd = ({ active, over }: DragEndEvent): void => {
    setDrag(null)
    const { ev } = active.data.current as { ev: Ev }
    dropped(ev.key, String(over?.id ?? ev.date), active.rect.current.translated)
    if (over) move(ev, String(over.id))
  }
  useTurn(box, month)
  const tab = days.includes(picked ?? '') ? picked! : days.includes(date) ? date : days[0]!
  return (
    <DndContext sensors={sensors} collisionDetection={pointerWithin} onDragStart={(e) => setDrag((e.active.data.current as { ev: Ev }).ev)} onDragEnd={onEnd} onDragCancel={() => setDrag(null)}>
      <div className={s.wd} data-weeks={weeks || undefined} aria-hidden>{weeks && <span>{tr('주@@달력의 열')}</span>}{weekdaysFrom(rule.start).map((w, i) => <span key={w} data-sun={(rule.start + i) % 7 === 0 || undefined}>{w}</span>)}</div>
      {/* biome-ignore lint/a11y/useSemanticElements: 끌어 놓는 격자라 table을 쓰지 않는다 */}
      <div className={s.grid} data-weeks={weeks || undefined} role="grid" tabIndex={-1} aria-label={monthLabel(month)} ref={box} onKeyDown={onKey}>
        <Flip key={month} of={box} sig={events} />
        {days.map((d, i) => (
          <Fragment key={d}>
            {weeks && i % 7 === 0 && (
              // biome-ignore lint/a11y/useSemanticElements: 날짜 칸처럼 table을 쓰지 않는다
              // biome-ignore lint/a11y/useFocusableInteractive: 안의 단추가 초점을 받는다
              <div role="rowheader" className={s.wk}><WeekNo day={d} rule={rule} onOpen={openWeek} tab={rowStart(tab, rule.start) === d} /></div>
            )}
            <Cell
              date={d} month={month} items={events.get(d) ?? []} fitted={fits.get(d) ?? EMPTY} max={max} names={names} picked={picked === d} tab={d === tab} mark={markOf(d)} evItems={evItems} dayItems={dayItems} onOpen={onOpen} onAdd={onAdd} onPick={onPick}
              onShift={(ev, n) => { const to = addDays(ev.date, n); focus.current = { ev: ev.key.replace(ev.date, to) }; if (!days.includes(to)) onDate(to); move(ev, to) }}
              render={{ adding: adding === d, setAdding: (on) => setAdding(on ? d : null) }}
            />
          </Fragment>
        ))}
      </div>
      <DragOverlay dropAnimation={null}>{drag && <div className={cx(s.ev, s.lift)} {...lookOf({ ...drag, join: undefined })}><EvBody ev={drag} /></div>}</DragOverlay>
    </DndContext>
  )
}
export const ScheduleWrap = ({ children }: { children: ReactNode }): ReactElement => <div className={s.wrap}>{children}</div>
export function groupByDate(list: readonly Ev[]): Map<string, Ev[]> {
  const m = new Map<string, Ev[]>()
  for (const ev of list) {
    const l = m.get(ev.date)
    if (l) l.push(ev)
    else m.set(ev.date, [ev])
  }
  return m
}
