/** 설정의 1주차 기준. 용어를 몰라도 이번 주 숫자가 회사와 같은 줄을 고르면 된다 */
import { CalendarDays, X } from 'lucide-react'
import { useState, type ReactElement } from 'react'
import { firstDay, firstMonday, firstsFrom, putFirst, rowMonday, weekOf, yearsOfFirsts, type WeekBasis as Basis, type WeekRule } from '../../../../shared/week'
import { addDays, cx, dateRange, localDate } from '../../lib/format'
import { useWeeks } from '../../lib/weeks'
import { Button, IconButton, Popover } from '../../ui'
import { DatePicker, fullDate, saveFirsts, WeekMatch } from '../views'
import { saveSetting } from './parts'
import { toastError } from '../../lib/toast'
import s from './weekbasis.module.css'
import { type Msg, tr, trLater } from '../../../../shared/i18n'
import { trRich } from '../../lib/rich'

const BASES: readonly { value: Basis; label: Msg; desc: Msg }[] = [
  { value: 'iso', label: trLater('4일 이상 든 첫 주'), desc: trLater('국제 표준(ISO 8601)입니다. 늘 월요일에 시작하는 주로 셉니다.') },
  { value: 'jan1', label: trLater('1월 1일이 든 주'), desc: trLater('Excel의 WEEKNUM 함수가 처음에 쓰는 기준입니다.') },
  { value: 'full', label: trLater('이레가 모두 든 첫 주'), desc: trLater('1월 1일이 든 주에 지난해가 섞여 있으면 그다음 주가 1주차입니다.') },
  { value: 'company', label: trLater('회사 기준에 맞추기'), desc: trLater('이번 주가 몇 주차인지만 적으면 1주차가 시작하는 날을 셈합니다.') }
]

export function WeekBasis(): ReactElement {
  const { rule } = useWeeks()
  const today = localDate()
  const pick = (basis: Basis): void => {
    // 처음 고르면 쓰던 숫자에서 이어 간다
    if (basis === 'company' && !rule.firsts.length) void saveFirsts(firstsFrom(today, rule))
    else void saveSetting('v5_week_basis', basis).catch(toastError)
  }
  return (
    <div className={s.box}>
      <div role="radiogroup" aria-label={tr('1주차 기준')} className={s.list}>
        {BASES.map((b) => {
          const on = b.value === rule.basis
          const own = b.value === 'company' && !rule.firsts.length ? null : weekOf(today, { ...rule, basis: b.value }, 1).week
          return (
            <label key={b.value} className={s.basis} data-on={on}>
              <input type="radio" name="week-basis" checked={on} onChange={() => pick(b.value)} aria-label={own ? tr('{label}, 이번 주는 {own}주차', { label: tr(b.label), own }) : tr(b.label)} />
              <span className={s.text}><strong>{tr(b.label)}</strong><span>{tr(b.desc)}</span></span>
              {own && <span className={s.now}>{trRich('이번 주 <b>{own}</b>주차', { own, b: (x) => <b>{x}</b> })}</span>}
            </label>
          )
        })}
      </div>
      {rule.basis === 'company' && <Company rule={rule} today={today} />}
      <Preview rule={rule} today={today} />
    </div>
  )
}

/** 회사 숫자 맞추기와 해마다의 시작일 */
function Company({ rule, today }: { rule: WeekRule; today: string }): ReactElement {
  const known = yearsOfFirsts(rule.firsts)
  const from = (known[0]?.year ?? Number(today.slice(0, 4))) - 1
  const years = Array.from({ length: (known.at(-1)?.year ?? from + 1) + 1 - from + 1 }, (_, i) => from + i)
  return (
    <div className={s.company}>
      <WeekMatch monday={rowMonday(today, 1)} rule={rule} />
      <table className={s.years}>
        <caption>{tr('1주차가 시작하는 날')}</caption>
        <tbody>
          {years.map((y) => {
            const own = known.find((x) => x.year === y)
            return (
              <tr key={y} data-guess={!own || undefined}>
                <th scope="row">{tr('{y}년', { y })}</th>
                <td>{fullDate(firstDay(y, rule))}{!own && <em>{tr('짐작')}</em>}</td>
                <td>
                  <FirstPick
                    year={y} value={firstDay(y, rule)} set={!own}
                    onPick={(d) => void saveFirsts(putFirst(rule.firsts.filter((x) => x !== own?.date), rowMonday(d, rule.start)))}
                  />
                  {own && known.length > 1 && (
                    <IconButton
                      icon={X} size="sm" label={tr('{y}년 시작일 지우기', { y })}
                      onClick={() => void saveFirsts(rule.firsts.filter((x) => x !== own.date))}
                    />
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
function FirstPick({ year, value, set, onPick }: { year: number; value: string; set: boolean; onPick: (d: string) => void }): ReactElement {
  const [open, setOpen] = useState(false)
  return (
    <Popover
      open={open} onOpenChange={setOpen} align="end" width={264} className={s.pop}
      trigger={<Button size="sm" variant="ghost" icon={CalendarDays} aria-label={set ? tr('{year}년 시작일 정하기', { year }) : tr('{year}년 시작일 고치기', { year })}>{set ? tr('정하기') : tr('고치기')}</Button>}
    >
      {open && <DatePicker value={value} onPick={(d) => { if (d) onPick(d); setOpen(false) }} />}
    </Popover>
  )
}

/** 지난주, 이번 주, 다음 주와 해가 바뀌는 앞뒤 주 */
function Preview({ rule, today }: { rule: WeekRule; today: string }): ReactElement {
  const now = rowMonday(today, 1)
  const turn = firstMonday(weekOf(today, rule, 1).year + 1, rule).date
  const mondays = [...new Set([addDays(now, -7), now, addDays(now, 7), addDays(turn, -7), turn])].sort()
  return (
    <ol className={s.weeks} aria-label={tr('미리 보기')}>
      {mondays.map((m, i) => {
        const w = weekOf(m, rule, 1)
        const name = m === now ? tr('이번 주') : m === addDays(now, -7) ? tr('지난주') : m === addDays(now, 7) ? tr('다음 주') : tr('{year}년', { year: w.year })
        return (
          <li key={m} data-now={m === now} className={cx(i > 0 && mondays[i - 1] !== addDays(m, -7) && s.gap)}>
            <span>{name}</span><b>{tr('{week}주차', { week: w.week })}</b><small>{dateRange(m, addDays(m, 6))}</small>
          </li>
        )
      })}
    </ol>
  )
}
