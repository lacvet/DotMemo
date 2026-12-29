/** 여러 화면이 함께 쓰는 부품 */
import { listed, tr } from '../../../../shared/i18n'
import type { UseQueryResult } from '@tanstack/react-query'
import { AlertTriangle, Check, ChevronLeft, ChevronRight, FileText, Plus, Search, X, type LucideIcon } from 'lucide-react'
import { Fragment, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactElement, type ReactNode } from 'react'
import { create } from 'zustand'
import { dayLabel } from '../../../../shared/day-names'
import { showTitle } from '../../../../shared/day-title'
import { monthName } from '../../../../shared/i18n/dates'
import { rowStart } from '../../../../shared/week'
import type { EntrySummary, PropertyOption } from '../../lib/api'
import { reallyMoved } from '../../lib/hover'
import { addDays, cx, friendlyDate, localDate } from '../../lib/format'
import { useLeave } from '../../lib/leave'
import { useWeeks } from '../../lib/weeks'
import { useDayMarks } from '../../lib/workdays'
import { parseDateInput } from '../../lib/date-input'
import { Button, Chip, Dialog, Dot, EmptyState, IconButton, Input, useTurn } from '../../ui'
import { addMonths, monthGrid, monthLabel, monthOf, shiftMonth, weekdaysFrom } from './model/dates'
import { nextMonday } from './model/query'
import s from './parts.module.css'
import { WeekNo } from './WeekNo'

export { Checkbox } from '../../ui'

export const enter = (e: KeyboardEvent): boolean => e.key === 'Enter' && !e.nativeEvent.isComposing

// ── 틀 ──
export function Page({ children, label, className }: { children: ReactNode; label: string; className?: string }): ReactElement {
  return (
    <section className={cx(s.page, className)} aria-label={label}>
      {children}
      <DateAskHost />
    </section>
  )
}
export function PageHead({ icon: Icon, emoji, color, title, meta, children }: { icon?: LucideIcon; emoji?: string | null; color?: string; title: string; meta?: string; children?: ReactNode }): ReactElement {
  return (
    <header className={s.head}>
      <h1>{emoji ? <span className={s.emoji}>{emoji}</span> : color ? <i className={s.mark} style={{ '--c': color } as CSSProperties} /> : Icon && <Icon size={20} />}<span className="truncate">{title}</span></h1>
      {meta && <span className={s.meta}>{meta}</span>}
      <span className={s.spacer} />
      {children}
    </header>
  )
}
export function Section({ title, count, actions, children }: { title: string; count?: number; actions?: ReactNode; children: ReactNode }): ReactElement {
  const id = useId()
  return (
    <section className={s.section} aria-labelledby={id}>
      <div className={s.sectionHead}>
        <h2 id={id}>{title}</h2>
        {!!count && <span className={s.count}>{count}</span>}
        <span className={s.spacer} />
        {actions}
      </div>
      {children}
    </section>
  )
}
export function Loading(): ReactElement {
  return <div className={s.skeleton} role="status" aria-label={tr('불러오는 중')}>{Array.from({ length: 6 }, (_, i) => <span key={i} />)}</div>
}
/** failed는 '기록을 불러오지 못했습니다'처럼 실패했을 때의 제목이다 */
export function Failed({ failed, error, retry }: { failed: string; error: unknown; retry?: () => void }): ReactElement {
  return (
    <EmptyState bad icon={AlertTriangle} title={failed}>
      <p className={s.small}>{error instanceof Error ? error.message : String(error)}</p>
      {retry && <Button size="sm" onClick={retry}>{tr('다시 시도')}</Button>}
    </EmptyState>
  )
}
/** 불러오는 중 / 실패 / 성공을 한 곳에서 나눈다 */
export function Loaded<D>({ q, failed, children }: { q: UseQueryResult<D>; failed: string; children: (data: D) => ReactNode }): ReactNode {
  if (q.data !== undefined) return children(q.data)
  return q.isError ? <Failed failed={failed} error={q.error} retry={() => void q.refetch()} /> : <Loading />
}

// ── 기록 표시 ──
/** 제목을 되풀이하는 첫머리를 뺀 미리보기 */
export function previewOf(e: Pick<EntrySummary, 'title' | 'preview'>): string {
  const t = e.title && e.preview.startsWith(e.title) ? e.preview.slice(e.title.length) : e.preview
  return t.replace(/^[\s·]+/, '')
}
export function EntryTitle({ entry, icon = true }: { entry: Pick<EntrySummary, 'title' | 'icon'>; icon?: boolean }): ReactElement {
  return (
    <span className={s.title}>
      {icon && (entry.icon ? <span className={s.emoji}>{entry.icon}</span> : <FileText size={16} />)}
      <span className={cx('truncate', !entry.title && s.untitled)}>{showTitle(entry.title)}</span>
    </span>
  )
}
export function SearchBox({ value, onChange, label, autoFocus }: { value: string; onChange: (v: string) => void; label: string; autoFocus?: boolean }): ReactElement {
  return (
    <span className={s.search}>
      <Search size={14} />
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={label} aria-label={label} autoFocus={autoFocus} onKeyDown={(e) => { if (e.key === 'Escape' && value) { e.stopPropagation(); onChange('') } }} />
      {value && <IconButton icon={X} size="sm" label={tr('지우기@@값')} onClick={() => onChange('')} />}
    </span>
  )
}
/** 눌러서 바로 제목을 적는 한 줄 입력. Enter로 만들고 이어서 또 적을 수 있다 */
export function QuickAdd({ onAdd, onClose, placeholder = tr('제목 입력 후 Enter') }: { onAdd: (title: string) => void; onClose: () => void; placeholder?: string }): ReactElement {
  const [v, setV] = useState('')
  const closed = useRef(false)
  const submit = (): void => { if (v.trim()) { onAdd(v.trim()); setV('') } }
  useLeave(() => { if (!closed.current) submit() })
  return (
    <Input
      autoFocus className={s.quick} value={v} placeholder={placeholder} aria-label={tr('새 기록 제목')}
      onChange={(e) => { closed.current = false; setV(e.target.value) }}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (enter(e)) submit()
        else if (e.key === 'Escape') { closed.current = true; setV(''); onClose() }
      }}
      onBlur={() => { submit(); closed.current = true; onClose() }}
    />
  )
}

// ── 날짜 ──
export interface DayMark {
  entries: number
  title?: string
}
/** 키보드: 화살표 = 하루/한 주, Home/End = 주의 처음/끝, PageUp/PageDown = 한 달, Enter = 선택 */
export function MonthCalendar({ value, onSelect, month, onMonth, marks, autoFocus, onWeek }: {
  value: string | null; onSelect: (d: string) => void; month: string; onMonth: (m: string) => void; marks?: ReadonlyMap<string, DayMark>; autoFocus?: boolean
  /** 주차를 누르면. 없으면(날짜를 고르는 창) 주차는 글로만 보인다 */
  onWeek?: (monday: string) => void
}): ReactElement {
  const { on: weeks, rule } = useWeeks()
  const today = localDate()
  const markOf = useDayMarks()
  const [cursor, setCursor] = useState(value ?? today)
  const [months, setMonths] = useState(false)
  const grid = useRef<HTMLDivElement>(null)
  const move = useRef(!!autoFocus)
  useTurn(grid, month, 16)
  const days = monthGrid(month, rule.start)
  const active = days.includes(cursor) && monthOf(cursor) === month ? cursor : value && monthOf(value) === month ? value : monthOf(today) === month ? today : `${month}-01`
  useEffect(() => { if (value) { setCursor(value) } }, [value])
  useEffect(() => {
    if (!move.current) return
    move.current = false
    grid.current?.querySelector<HTMLElement>(`[data-date="${active}"]`)?.focus()
  })
  const onKey = (e: KeyboardEvent): void => {
    const next: Record<string, () => string> = {
      ArrowLeft: () => addDays(active, -1), ArrowRight: () => addDays(active, 1), ArrowUp: () => addDays(active, -7), ArrowDown: () => addDays(active, 7),
      Home: () => rowStart(active, rule.start), End: () => addDays(rowStart(active, rule.start), 6), PageUp: () => shiftMonth(active, -1), PageDown: () => shiftMonth(active, 1)
    }
    const f = next[e.key]
    if (!f || e.altKey || e.metaKey || e.ctrlKey) return
    e.preventDefault()
    e.stopPropagation()
    const d = f()
    move.current = true
    setCursor(d)
    if (monthOf(d) !== month) onMonth(monthOf(d))
  }
  const year = month.slice(0, 4)
  return (
    <div className={s.cal}>
      <div className={s.calHead}>
        <button type="button" className={s.calTitle} aria-expanded={months} title={tr('월 선택')} onClick={() => setMonths((v) => !v)}>{months ? tr('{year}년', { year }) : monthLabel(month)}</button>
        <IconButton icon={ChevronLeft} size="sm" label={months ? tr('이전 해') : tr('이전 달')} onClick={() => onMonth(addMonths(month, months ? -12 : -1))} />
        <IconButton icon={ChevronRight} size="sm" label={months ? tr('다음 해') : tr('다음 달')} onClick={() => onMonth(addMonths(month, months ? 12 : 1))} />
      </div>
      {months ? (
        <div className={s.calMonths}>
          {Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`).map((m) => (
            <button key={m} type="button" data-on={m === month} onClick={() => { onMonth(m); setMonths(false) }}>{monthName(m)}</button>
          ))}
        </div>
      ) : (
        // biome-ignore lint/a11y/useSemanticElements: 날짜 버튼 묶음이다
        <div className={s.calGrid} data-weeks={weeks || undefined} role="group" aria-label={monthLabel(month)} ref={grid} onKeyDown={onKey}>
          {weeks && <span className={s.calWd} aria-hidden>{tr('주@@달력의 열')}</span>}
          {weekdaysFrom(rule.start).map((w) => <span key={w} className={s.calWd} aria-hidden>{w}</span>)}
          {days.map((d, i) => {
            const m = marks?.get(d)
            const mark = markOf(d)
            return (
              <Fragment key={d}>
                {weeks && i % 7 === 0 && <WeekNo day={d} rule={rule} small onOpen={onWeek} tab={rowStart(active, rule.start) === d} />}
                <button
                  type="button" className={s.calDay} data-date={d} data-out={monthOf(d) !== month} data-today={d === today} data-on={d === value}
                  tabIndex={d === active ? 0 : -1} aria-pressed={d === value} data-off={!!mark?.off} aria-label={listed([friendlyDate(d), ...(mark ? [dayLabel(mark)] : []), ...(m?.entries ? [tr('기록 {n}개', { n: m.entries })] : [])])} title={[mark && dayLabel(mark), m?.title].filter(Boolean).join('\n') || undefined}
                  onClick={() => { setCursor(d); onSelect(d) }}
                >
                  {Number(d.slice(8))}
                  {!!m?.entries && <i />}
                </button>
              </Fragment>
            )
          })}
        </div>
      )}
    </div>
  )
}
export function DatePicker({ value, onPick: pick, clearable, past }: { value: string | null; onPick: (d: string | null) => void; clearable?: boolean; /** 오늘까지만 고를 수 있다 */ past?: boolean }): ReactElement {
  const [month, setMonth] = useState(monthOf(value ?? localDate()))
  const [text, setText] = useState(value ?? '')
  const [bad, setBad] = useState(false)
  const onPick = (d: string | null): void => {
    if (past && d && d > localDate()) {
      setText(d)
      setBad(true)
    } else pick(d)
  }
  const submit = (): void => {
    const d = parseDateInput(text)
    if (d) onPick(d)
    else if (!text.trim() && clearable) onPick(null)
    else setBad(true)
  }
  return (
    <div className={s.picker}>
      <Input value={text} autoFocus aria-label={tr('날짜 직접 입력')} aria-invalid={bad} placeholder={past ? tr('2026-12-31, 어제') : tr('2026-12-31, 내일, 금요일')} style={bad ? { borderColor: 'var(--danger)' } : undefined}
        onChange={(e) => { setText(e.target.value); setBad(false); const d = parseDateInput(e.target.value); if (d) setMonth(monthOf(d)) }}
        onKeyDown={(e) => { if (enter(e)) { e.preventDefault(); submit() } }} />
      {bad && past && <p className={s.small} role="alert" style={{ color: 'var(--danger-text)' }}>{tr('오늘이나 지난 날짜를 고르세요.')}</p>}
      <MonthCalendar value={value} onSelect={onPick} month={month} onMonth={setMonth} />
      <div className={s.pickerFoot}>
        <Button size="sm" onClick={() => onPick(localDate())}>{tr('오늘')}</Button>
        {past ? <Button size="sm" onClick={() => onPick(addDays(localDate(), -1))}>{tr('어제')}</Button> : (
          <>
            <Button size="sm" onClick={() => onPick(addDays(localDate(), 1))}>{tr('내일')}</Button>
            <Button size="sm" onClick={() => onPick(nextMonday(localDate()))}>{tr('다음 월요일')}</Button>
          </>
        )}
        {clearable && <Button size="sm" variant="ghost" onClick={() => onPick(null)}>{tr('지우기@@값')}</Button>}
      </div>
    </div>
  )
}
interface DateAsk {
  hosts: string[]
  req: { title: string; initial: string; past: boolean; resolve: (d: string | null) => void } | null
}
const useDateAsk = create<DateAsk>()(() => ({ hosts: [], req: null }))
/** 메뉴에서 날짜를 고르게 한다. 취소하면 null */
export const askDate = (title: string, initial: string, past = false): Promise<string | null> => new Promise((resolve) => useDateAsk.setState({ req: { title, initial, past, resolve } }))
function DateAskHost(): ReactElement | null {
  const id = useId()
  const req = useDateAsk((x) => (x.hosts[0] === id ? x.req : null))
  useEffect(() => {
    useDateAsk.setState((x) => ({ hosts: [...x.hosts, id] }))
    return () => useDateAsk.setState((x) => ({ hosts: x.hosts.filter((h) => h !== id) }))
  }, [id])
  if (!req) return null
  const done = (d: string | null): void => { useDateAsk.setState({ req: null }); req.resolve(d) }
  return <Dialog title={req.title} width={284} onClose={() => done(null)}><div style={{ margin: '0 -8px -8px' }}><DatePicker value={req.initial} past={req.past} onPick={done} /></div></Dialog>
}

// ── 선택지 고르기 ──
export function OptionChip({ option, plain }: { option: Pick<PropertyOption, 'label' | 'color'>; plain?: boolean }): ReactElement {
  return plain ? <span className={s.title}><Dot color={option.color} /><span className="truncate">{option.label}</span></span> : <Chip color={option.color}>{option.label}</Chip>
}
const plainFold = (t: string): string => t.trim().normalize('NFC').toLowerCase()
export function OptionPicker({ options, value, multi, onChange, onCreate, clearLabel, plain, label, fold = plainFold }: {
  options: readonly PropertyOption[]
  value: readonly string[]
  multi?: boolean
  onChange: (v: string[]) => void
  /** 새 선택지를 만들고 그 id를 돌려준다 */
  onCreate?: (label: string) => Promise<string> | string
  clearLabel?: string
  plain?: boolean
  label: string
  /** 같은 이름인지 볼 때 쓰는 글자 */
  fold?: (text: string) => string
}): ReactElement {
  const [q, setQ] = useState('')
  const [hi, setHi] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const needle = fold(q)
  const items = useMemo(() => {
    const found: { id: string; label: string; color: string; kind: 'option' | 'clear' | 'create' }[] = options.filter((o) => fold(o.label).includes(needle)).map((o) => ({ ...o, kind: 'option' }))
    if (clearLabel && !needle) found.unshift({ id: '', label: clearLabel, color: 'var(--text-3)', kind: 'clear' })
    if (onCreate && needle && !options.some((o) => fold(o.label) === needle)) found.push({ id: '+', label: q.trim(), color: '', kind: 'create' })
    return found
  }, [options, needle, q, clearLabel, onCreate, fold])
  const at = Math.min(hi, items.length - 1)
  useEffect(() => { box.current?.children[at]?.scrollIntoView({ block: 'nearest' }) }, [at])
  const toggle = (id: string): void => onChange(multi ? (value.includes(id) ? value.filter((x) => x !== id) : [...value, id]) : [id])
  const pick = async (i: number): Promise<void> => {
    const it = items[i]
    if (!it) return
    if (it.kind === 'clear') onChange([])
    else if (it.kind === 'create') toggle(await onCreate!(it.label))
    else toggle(it.id)
    setQ('')
  }
  return (
    <div>
      <Input
        className={s.optInput} autoFocus value={q} placeholder={onCreate ? tr('찾거나 새로 만들기') : tr('찾기')} aria-label={label} role="combobox" aria-expanded aria-controls="view-opts"
        onChange={(e) => { setQ(e.target.value); setHi(0) }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setHi(Math.min(at + 1, items.length - 1)) }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setHi(Math.max(at - 1, 0)) }
          else if (enter(e)) { e.preventDefault(); void pick(at) }
          else if (e.key === 'Backspace' && !q && multi && value.length) onChange(value.slice(0, -1))
        }}
      />
      <div className={s.opts} role="listbox" id="view-opts" aria-multiselectable={multi} ref={box}>
        {items.map((o, i) => (
          <button key={`${o.kind}${o.id}`} type="button" role="option" aria-selected={o.kind === 'clear' ? !value.length : value.includes(o.id)} className={s.opt} data-hi={i === at} tabIndex={-1} onPointerMove={(e) => { if (reallyMoved(e)) setHi(i) }} onClick={() => void pick(i)}>
            {o.kind === 'create' ? <><Plus size={14} style={{ margin: 0 }} />{tr('‘{name}’ 만들기', { name: o.label })}</> : o.kind === 'clear' ? <span className={s.untitled}>{o.label}</span> : <OptionChip option={o} plain={plain} />}
            {o.kind === 'option' && value.includes(o.id) && <Check size={14} />}
          </button>
        ))}
      </div>
      {!items.length && <p className={s.optNone}>{tr('맞는 항목이 없습니다.')}</p>}
    </div>
  )
}
