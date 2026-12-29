/** 달력의 '연차'를 누르면 열리는 창: 한 해에 쓴 개수, 받은 개수와 기준일, 여러 날 넣기. 열 때 읽는다 */
import { ChevronLeft, ChevronRight, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties, type ReactElement } from 'react'
import { lang, tr } from '../../../../shared/i18n'
import { monthDayWeek, monthName } from '../../../../shared/i18n/dates'
import { asGiven, isStart, leaveYear } from '../../../../shared/leave'
import { addLeaves, dropLeave, leaveLabel, setGiven, setStart, useDayLeave } from '../../lib/day-leave'
import { addDays, dateRange, friendlyDate, localDate } from '../../lib/format'
import { useWorkDays } from '../../lib/workdays'
import { Button, IconButton, Input, Select } from '../../ui'
import { itemMenu } from './item-menu'
import { leaveItems } from './LeavePanel'
import s from './leave.module.css'

const DAYS_IN = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
const two = (n: number): string => String(n).padStart(2, '0')

export function LeaveYear({ first, onDate }: { first: number; onDate: (d: string) => void }): ReactElement {
  const book = useDayLeave()
  const [year, setYear] = useState(first)
  const box = useRef<HTMLElement>(null)
  // 첫 단추에 초점이 가면 그 설명이 떠서 숫자를 가린다
  useEffect(() => box.current?.focus({ preventScroll: true }), [])
  const y = leaveYear(book, year, localDate())
  const [month, day] = book.start.split('-').map(Number) as [number, number]
  const start = (m: number, d: number): void => {
    const next = `${two(m)}-${two(Math.min(d, DAYS_IN[m - 1]!))}`
    if (isStart(next) && next !== book.start) void setStart(next)
  }
  return (
    <section ref={box} tabIndex={-1} className={s.panel} aria-label={tr('연차')}>
      <header>
        <IconButton icon={ChevronLeft} size="sm" label={tr('이전 해')} onClick={() => setYear(year - 1)} />
        <strong>{dateRange(y.from, y.to)}</strong>
        <IconButton icon={ChevronRight} size="sm" label={tr('다음 해')} onClick={() => setYear(year + 1)} />
      </header>
      <dl className={s.sums}>
        <div><dt>{tr('쓴 연차')}</dt><dd data-leave="used">{tr('{n}일', { n: y.used })}</dd></div>
        <div><dt>{tr('쓸 예정')}</dt><dd data-leave="planned">{tr('{n}일', { n: y.planned })}</dd></div>
        <div data-over={y.left !== null && y.left < 0}><dt>{tr('남은 연차')}</dt><dd data-leave="left">{y.left === null ? '–' : tr('{n}일', { n: y.left })}</dd></div>
      </dl>
      {y.given !== null && y.given > 0 && (
        <div className={s.meter} aria-hidden style={{ '--used': `${(y.used / y.given) * 100}%`, '--planned': `${(y.planned / y.given) * 100}%` } as CSSProperties}><i /><i /></div>
      )}
      <label className={s.line}>
        <span>{tr('받은 연차')}</span>
        <Given key={`${year} ${y.given}`} given={y.given} onSave={(n) => void setGiven(year, n)} />
      </label>
      <div className={s.line}>
        <span>{tr('한 해의 시작')}</span>
        <Select label={tr('시작하는 달')} value={String(month)} options={DAYS_IN.map((_, i) => ({ value: String(i + 1), label: monthName(`2025-${two(i + 1)}`) }))} onChange={(m) => start(Number(m), day)} />
        <Select label={tr('시작하는 날')} value={String(day)} options={Array.from({ length: DAYS_IN[month - 1]! }, (_, i) => ({ value: String(i + 1), label: tr('{n}일@@날짜', { n: i + 1 }) }))} onChange={(d) => start(month, Number(d))} />
      </div>
      <Span />
      {y.list.length ? (
        <ul className={s.list} aria-label={tr('연차를 쓴 날')}>
          {y.list.map((d) => (
            <li key={d.id} {...itemMenu(() => leaveItems(d.date, d))}>
              <button type="button" onClick={() => onDate(d.date)}><time>{monthDayWeek(d.date)}</time><span className="truncate">{leaveLabel(d)}</span></button>
              <IconButton icon={Trash2} size="sm" label={tr('{date} 연차 지우기', { date: friendlyDate(d.date) })} onClick={() => void dropLeave(d, friendlyDate(d.date))} />
            </li>
          ))}
        </ul>
      ) : <p className={s.hint}>{tr('달력의 날짜를 우클릭하면 연차와 반차를 넣을 수 있습니다.')}</p>}
    </section>
  )
}
function Given({ given, onSave }: { given: number | null; onSave: (n: number | null) => void }): ReactElement {
  const [text, setText] = useState(given === null ? '' : String(given))
  const save = (): void => {
    const next = text.trim() === '' ? null : asGiven(Number(text))
    if (next === null && text.trim() !== '') setText(given === null ? '' : String(given))
    else if (next !== given) onSave(next)
  }
  return <Input className={s.given} type="number" min={0} max={100} step={0.25} value={text} placeholder={tr('예: 15')} onChange={(e) => setText(e.target.value)} onBlur={save} onKeyDown={(e) => { if (e.key === 'Enter') save() }} />
}
/** 여러 날을 이어서 쉴 때. 주말과 쉬는 날은 빼고 넣는다 */
function Span(): ReactElement {
  const cal = useWorkDays()
  const [on, setOn] = useState(false)
  const [from, setFrom] = useState(localDate())
  const [to, setTo] = useState(addDays(localDate(), 1))
  const [none, setNone] = useState(false)
  if (!on) return <Button size="sm" variant="ghost" className={s.many} onClick={() => setOn(true)}>{tr('여러 날 한꺼번에 넣기')}</Button>
  const add = async (): Promise<void> => {
    if (await addLeaves(from, to, cal.isOff)) setOn(false)
    else setNone(true)
  }
  return (
    <div className={s.span}>
      <Input type="date" lang={lang()} value={from} aria-label={tr('첫날')} onChange={(e) => { setNone(false); setFrom(e.target.value); if (e.target.value > to) setTo(e.target.value) }} />
      <Input type="date" lang={lang()} value={to} min={from} aria-label={tr('마지막 날')} onChange={(e) => { setNone(false); setTo(e.target.value) }} />
      <Button size="sm" variant="primary" disabled={!from || !to || to < from} onClick={() => void add()}>{tr('넣기@@날짜')}</Button>
      <small role={none ? 'alert' : undefined}>{none ? tr('넣을 날이 없습니다. 쉬는 날이거나 이미 연차가 있습니다.') : tr('주말과 쉬는 날은 빼고 넣습니다.')}</small>
    </div>
  )
}
