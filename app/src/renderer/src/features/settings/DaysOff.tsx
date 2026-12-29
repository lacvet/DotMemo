/** 설정의 회사 쉬는 날. 한 해 달력에서 날을 누르거나 끌어서 정한다 */
import { lang, listed, tr } from '../../../../shared/i18n'
import { ChevronLeft, ChevronRight, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactElement } from 'react'
import { dayLabel, holidayLabel } from '../../../../shared/day-names'
import type { HolidayCountry } from '../../../../shared/holidays'
import { monthDayWeek, monthName, slashDay } from '../../../../shared/i18n/dates'
import { type DayOff, dayOffIn, holidayGroups, inYear, MAX_OFF_DAYS, type WorkDays } from '../../../../shared/workdays'
import { addDays, friendlyDate, localDate } from '../../lib/format'
import { trRich } from '../../lib/rich'
import { useWeeks } from '../../lib/weeks'
import { dropDayOff, offLabel, setWorked, useCompanyDays, useWorkDays } from '../../lib/workdays'
import { IconButton, Rolling, useTurn } from '../../ui'
import { DayOffEdit } from '../views'
import s from './daysoff.module.css'

interface Range { from: string; to: string }
/** 처음 누른 날부터 지금 날까지. 너무 길면 자른다 */
const rangeOf = (a: string, b: string): Range => {
  if (b < a) return { from: b < addDays(a, 1 - MAX_OFF_DAYS) ? addDays(a, 1 - MAX_OFF_DAYS) : b, to: a }
  return { from: a, to: b > addDays(a, MAX_OFF_DAYS - 1) ? addDays(a, MAX_OFF_DAYS - 1) : b }
}
const dow = (d: string): number => new Date(`${d}T00:00:00Z`).getUTCDay()
const daysOf = (year: number, month: number): string[] => {
  const first = `${year}-${String(month).padStart(2, '0')}-01`
  return Array.from({ length: new Date(Date.UTC(year, month, 0)).getUTCDate() }, (_, i) => addDays(first, i))
}
/** '12월 21일 (월) – 24일'. 다른 언어는 달을 되풀이해 적는다 */
const span = (from: string, to: string): string =>
  from === to ? monthDayWeek(from) : `${monthDayWeek(from)} – ${lang() === 'ko' && from.slice(0, 7) === to.slice(0, 7) ? `${Number(to.slice(8))}일` : monthDayWeek(to)}`

export function DaysOff(): ReactElement {
  const cal = useWorkDays()
  const company = useCompanyDays()
  const today = localDate()
  const [year, setYear] = useState(Number(today.slice(0, 4)))
  const [pick, setPick] = useState<Range | null>(null)
  const [cursor, setCursor] = useState(today)
  const [drag, setDrag] = useState<string | null>(null)
  /** 글쇠로 고른 기간의 이름 칸으로 간 횟수. 바뀌면 이름 칸에 초점을 둔다 */
  const [asked, setAsked] = useState(0)
  const grid = useRef<HTMLDivElement>(null)
  const follow = useRef(false)
  useTurn(grid, year, 16)
  const months = useMemo(() => Array.from({ length: 12 }, (_, i) => {
    const days = daysOf(year, i + 1)
    return { month: i + 1, days, work: days.filter((d) => !cal.isOff(d)).length }
  }), [year, cal])
  const work = months.reduce((n, m) => n + m.work, 0)
  const go = (y: number): void => { setYear(y); setPick(null) }
  /** 하루만 고르면 그날이 든 쉬는 날을 통째로 고른다 */
  const choose = (a: string, b = a): void => {
    const hit = a === b ? dayOffIn(company.days, a) : null
    setPick(hit ? { from: hit.from, to: hit.to } : rangeOf(a, b))
  }
  useEffect(() => {
    if (!follow.current) return
    follow.current = false
    grid.current?.querySelector<HTMLElement>(`[data-date="${cursor}"]`)?.focus()
  })
  // 고른 것이 있으면 Esc는 설정 창을 닫지 않고 고르기만 푼다. 대화상자는 document에서 먼저 듣는다
  useEffect(() => {
    if (!pick) return
    const key = (e: globalThis.KeyboardEvent): void => {
      if (e.key !== 'Escape' || e.isComposing) return
      e.stopPropagation()
      e.preventDefault()
      setPick(null)
      grid.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true })
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [pick])
  // 달력 밖에서 손을 떼도 끌기가 끝난다
  useEffect(() => {
    if (!drag) return
    const end = (): void => setDrag(null)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
    return () => { window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end) }
  }, [drag])
  const dateAt = (e: PointerEvent): string | undefined => document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-date]')?.dataset['date']
  const onKey = (e: KeyboardEvent): void => {
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]
    if (!by || e.altKey || e.metaKey || e.ctrlKey) return
    e.preventDefault()
    // 다른 해를 보고 있으면 cursor는 아직 앞의 해에 있다. 초점이 있는 날에서 움직인다
    const at = (e.target as HTMLElement).dataset['date'] ?? cursor
    const to = addDays(at, by)
    follow.current = true
    setCursor(to)
    if (Number(to.slice(0, 4)) !== year) setYear(Number(to.slice(0, 4)))
    // Shift를 누르면 고른 기간을 늘리거나 줄인다
    if (e.shiftKey) setPick((p) => rangeOf(p && at >= p.from && at <= p.to ? (p.from === at ? p.to : p.from) : at, to))
  }
  // 다른 해를 보고 있으면 1월 1일에서 시작한다
  const tab = cursor.startsWith(`${year}-`) ? cursor : `${year}-01-01`
  return (
    <div className={s.box}>
      <div className={s.bar}>
        <IconButton icon={ChevronLeft} label={tr('이전 해')} onClick={() => go(year - 1)} />
        <strong>{tr('{year}년', { year })}</strong>
        <IconButton icon={ChevronRight} label={tr('다음 해')} onClick={() => go(year + 1)} />
        <span className={s.total}>{trRich('영업일 <b>{n}</b>일', { n: work, b: () => <b><Rolling value={work} /></b> })}</span>
      </div>
      {pick
        ? <DayOffEdit key={`${pick.from} ${pick.to} ${asked}`} from={pick.from} to={pick.to} focus={!drag} onClose={() => setPick(null)} />
        : <p className={s.hint}>{tr('날을 누르거나 끌어서 쉬는 날을 정합니다. 붉은 공휴일을 누르면 일하는 날로 바꿀 수 있습니다.')}</p>}
      {/* biome-ignore lint/a11y/useSemanticElements: 날짜 단추 묶음이다 */}
      <div
        ref={grid} className={s.year} role="group" aria-label={tr('{year}년', { year })} onKeyDown={onKey}
        onPointerMove={(e) => { const d = drag && dateAt(e); if (d && d !== (d < drag ? pick?.from : pick?.to)) choose(drag, d) }}
      >
        {months.map((m) => (
          <Month
            key={m.month} {...m} cal={cal} pick={pick} tab={tab} today={today}
            onDown={(d) => { setCursor(d); setDrag(d); choose(d) }} onEnter={(d) => { setCursor(d); if (pick && pick.from < pick.to && d >= pick.from && d <= pick.to) setAsked(asked + 1); else choose(d) }}
          />
        ))}
      </div>
      <p className={s.legend}>
        <span><i data-off="holiday">1</i>{tr('공휴일')}</span><span><i data-off="company">1</i>{tr('회사 쉬는 날')}</span><span><i data-off="work">1</i>{tr('일하는 공휴일')}</span>
      </p>
      <List year={year} days={company.days} worked={company.worked} country={company.country} onPick={(r) => setPick(r)} />
    </div>
  )
}

function Month({ days, work, cal, pick, tab, today, onDown, onEnter }: {
  days: string[]; work: number; cal: WorkDays; pick: Range | null; tab: string; today: string; onDown: (d: string) => void; onEnter: (d: string) => void
}): ReactElement {
  const { rule } = useWeeks()
  const col = (d: string): number => (dow(d) + 7 - rule.start) % 7
  return (
    <section className={s.month}>
      <h4>{monthName(days[0]!)}<span title={tr('영업일 {n}일', { n: work })}>{tr('{n}일@@동안', { n: work })}</span></h4>
      <div className={s.days}>
        {days.map((d, i) => {
          const mark = cal.markOf(d)
          const name = mark ? dayLabel(mark) : ''
          const off = !mark ? undefined : !mark.off ? 'work' : mark.company ? 'company' : 'holiday'
          // 이어진 쉬는 날은 한 줄의 띠로 보인다. 줄이 바뀌면 끊는다
          const joins = (by: 1 | -1): boolean => days[i + by] !== undefined && col(d) !== (by > 0 ? 6 : 0) && !!cal.markOf(days[i + by]!)?.company
          const picked = !!pick && d >= pick.from && d <= pick.to
          return (
            <button
              key={d} type="button" className={s.day} data-date={d} data-rest={dow(d) % 6 === 0 || undefined} data-off={off} data-today={d === today || undefined}
              data-first={off === 'company' && !joins(-1) || undefined} data-last={off === 'company' && !joins(1) || undefined}
              data-picked={picked || undefined} data-from={picked && (d === pick.from || col(d) === 0 || i === 0) || undefined} data-to={picked && (d === pick.to || col(d) === 6 || i === days.length - 1) || undefined}
              style={i ? undefined : { gridColumn: col(d) + 1 }} tabIndex={d === tab ? 0 : -1} aria-pressed={picked}
              aria-label={listed([friendlyDate(d), name, off === 'work' ? tr('일하는 날') : ''].filter(Boolean))} title={off === 'work' ? tr('{name} (일하는 날)', { name }) : name || undefined}
              onPointerDown={(e) => { if (e.button) return; e.currentTarget.releasePointerCapture(e.pointerId); onDown(d) }}
              onClick={(e) => { if (!e.detail) onEnter(d) }}
            >
              {i + 1}
            </button>
          )
        })}
      </div>
    </section>
  )
}

/** 그해에 정한 날. 달력에서 찾지 않고도 고치고 지운다 */
function List({ year, days, worked, country, onPick }: { year: number; days: readonly DayOff[]; worked: readonly string[]; country: HolidayCountry; onPick: (r: Range) => void }): ReactElement | null {
  const rows = days.flatMap((day) => { const at = inYear(day, year); return at ? [{ day, from: at.from, to: at.to }] : [] }).sort((a, b) => (a.from < b.from ? -1 : 1))
  const groups = holidayGroups(year, country).filter((g) => worked.includes(g.key))
  if (!rows.length && !groups.length) return null
  return (
    <ul className={s.list}>
      {rows.map(({ day, from, to }) => (
        <li key={day.id}>
          <button type="button" className={s.item} onClick={() => onPick({ from, to })}><span>{span(from, to)}</span><span className="truncate">{offLabel(day.name)}{day.yearly && <small>{tr('해마다')}</small>}</span></button>
          <IconButton icon={Trash2} size="sm" label={tr('{name} 지우기', { name: offLabel(day.name) })} onClick={() => void dropDayOff(day)} />
        </li>
      ))}
      {groups.map((g) => (
        <li key={g.key}>
          <button type="button" className={s.item} onClick={() => onPick({ from: g.dates[0]!, to: g.dates[0]! })}><span>{listed(g.dates.map(slashDay))}</span><span className="truncate">{holidayLabel(g.key)}<small>{tr('일하는 공휴일')}</small></span></button>
          <IconButton icon={Trash2} size="sm" label={tr('{name}에 다시 쉬기', { name: holidayLabel(g.key) })} onClick={() => void setWorked([g.key], false)} />
        </li>
      ))}
    </ul>
  )
}
