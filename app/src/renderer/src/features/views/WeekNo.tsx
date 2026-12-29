/** 달력에 적는 주차와, 회사 숫자에 맞추는 칸 */
import { useId, useState, type KeyboardEvent, type ReactElement } from 'react'
import { firstDay, matchWeek, rowMonday, weekOf, type WeekRule } from '../../../../shared/week'
import { api } from '../../lib/api'
import { addDays, dateRange, localDate, weekday } from '../../lib/format'
import { toastError } from '../../lib/toast'
import { useWeeks, weekText } from '../../lib/weeks'
import { Button, Input, Popover } from '../../ui'
import s from './weeks.module.css'
import { tr } from '../../../../shared/i18n'
import { trRich } from '../../lib/rich'

/**
 * 줄 맨 앞의 주차. 누르면 그 주의 주 보기로 간다. onOpen이 없으면(날짜를 고르는 창) 글로만 적는다.
 * 키보드: 날짜 칸에서 Shift+Tab으로 와서 ↑·↓로 주를 옮기고, →로 날짜 칸에 돌아간다
 */
export function WeekNo({ day, rule, tab, onOpen, small }: {
  /** 그 줄의 첫 칸 */
  day: string; rule: WeekRule; tab?: boolean; onOpen?: (monday: string) => void; small?: boolean
}): ReactElement {
  const w = weekOf(day, rule)
  const text = weekText(w)
  const look = { className: s.no, title: text, 'data-small': small, 'data-guess': w.guess || undefined }
  if (!onOpen) return <span {...look}><span aria-hidden>{w.week}</span><span className={s.read}>{tr('{week}주차', { week: w.week })}</span></span>
  const onKey = (e: KeyboardEvent<HTMLButtonElement>): void => {
    if (!e.key.startsWith('Arrow') || e.altKey || e.metaKey || e.ctrlKey) return
    e.preventDefault()
    e.stopPropagation()
    const box = e.currentTarget.closest('[data-weeks]')!
    const all = [...box.querySelectorAll<HTMLElement>('[data-week]')]
    const step = { ArrowUp: -1, ArrowDown: 1 }[e.key]
    const to = e.key === 'ArrowRight' ? box.querySelector<HTMLElement>(`[data-date="${day}"]`) : step && all[all.indexOf(e.currentTarget) + step]
    if (to) to.focus()
  }
  return (
    <button
      type="button" {...look} data-week={w.monday} tabIndex={tab ? 0 : -1} aria-label={tr('{text}, 주 보기로 가기', { text })}
      onKeyDown={onKey} onClick={() => onOpen(w.monday)}
    >
      {w.week}
    </button>
  )
}

/** 다른 해의 날짜가 섞이므로 늘 연도를 적는다: '2025년 12월 29일(월)' */
export const fullDate = (d: string): string => tr('{d}년 {d2}월 {d3}일({weekday})', { d: d.slice(0, 4), d2: Number(d.slice(5, 7)), d3: Number(d.slice(8)), weekday: weekday(d) })
export const saveFirsts = (firsts: readonly string[]): Promise<unknown> =>
  api.settings.setMany({ v5_week_basis: 'company', v5_week_firsts: firsts.join(',') }).catch(toastError)

/** ‘이번 주는 [52]주차’. 회사 숫자를 적으면 1주차가 시작하는 날을 거꾸로 셈한다 */
export function WeekMatch({ monday, rule, onDone }: { monday: string; rule: WeekRule; onDone?: () => void }): ReactElement {
  const now = weekOf(monday, rule, 1)
  const [typed, setTyped] = useState<string | null>(null)
  const id = useId()
  const text = typed ?? String(now.week)
  const n = Number(text)
  const ok = /^\d{1,2}$/.test(text) && n >= 1 && n <= 54
  const same = n === now.week && !now.guess
  const next: WeekRule = ok && !same ? { ...rule, firsts: matchWeek(monday, n, rule, 1) } : rule
  const { year } = weekOf(monday, next, 1)
  const submit = (): void => {
    if (ok && !same) void saveFirsts(next.firsts).then(() => { setTyped(null); onDone?.() })
    else if (ok) onDone?.()
  }
  return (
    <form className={s.match} onSubmit={(e) => { e.preventDefault(); submit() }}>
      <div>
        <label htmlFor={id}>{monday === rowMonday(localDate(), 1) ? tr('이번 주는') : tr('{dateRange}은', { dateRange: dateRange(monday, addDays(monday, 6)) })}</label>
        <Input
          id={id} className={s.number} inputMode="numeric" autoComplete="off" value={text} aria-invalid={!ok} aria-describedby={`${id}-says`}
          onFocus={(e) => e.target.select()} onChange={(e) => setTyped(e.target.value.trim())}
        />
        <span>{tr('주차@@번호 뒤')}</span>
        <Button type="submit" size="sm" variant={ok && !same ? 'primary' : 'default'} disabled={!ok || same}>{tr('맞추기@@주차')}</Button>
      </div>
      <p id={`${id}-says`} aria-live="polite" data-bad={!ok || undefined}>
        {ok ? trRich('{year}년 1주차는 <b>{fullDate}</b>에 시작합니다.', { year, fullDate: fullDate(firstDay(year, next)), b: (x) => <b>{x}</b> }) : tr('1부터 54까지 적으세요.')}
      </p>
    </form>
  )
}

/** 머리글 옆의 주차. 회사 기준이면 눌러서 숫자를 맞춘다. 달 보기에서는 줄마다 숫자가 있으므로 짐작한 해일 때만 보인다 */
export function WeekBadge({ day, month }: { day: string; month?: boolean }): ReactElement | null {
  const { on, rule } = useWeeks()
  const [open, setOpen] = useState(false)
  if (!on) return null
  const w = weekOf(day, rule, month ? rule.start : 1)
  if (month && !w.guess) return null
  if (rule.basis !== 'company') return <span className={s.badge}>{tr('{week}주차', { week: w.week })}</span>
  return (
    <Popover
      open={open} onOpenChange={setOpen} width={300} className={s.pop}
      trigger={(
        <button
          type="button" className={s.badge} data-guess={w.guess || undefined} title={tr('회사의 주차에 맞추기')}
          aria-label={month ? tr('{year}년 주차는 짐작', { year: w.year }) : undefined}
        >
          {month ? trRich('<s>{year}년 주차는 </s>짐작', { year: w.year, s: (x) => <span className={s.wide}>{x}</span> }) : tr('{week}주차', { week: w.week })}
        </button>
      )}
    >
      {w.guess && <p className={s.why}>{tr('{year}년의 1주차를 아직 적지 않아, 적어 둔 해와 같은 때로 짐작했습니다.', { year: w.year })}</p>}
      <WeekMatch monday={w.monday} rule={rule} onDone={() => setOpen(false)} />
    </Popover>
  )
}
