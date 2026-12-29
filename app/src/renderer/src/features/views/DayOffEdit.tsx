/** 고른 날을 회사 쉬는 날로 정하거나 고친다. 설정의 한 해 달력과 달력 화면의 날짜 옆에서 쓴다 */
import { original, tr, trLater } from '../../../../shared/i18n'
import { Trash2, X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactElement } from 'react'
import { dayLabel } from '../../../../shared/day-names'
import { monthDayWeek } from '../../../../shared/i18n/dates'
import { dayOffAs, dayOffFrom, dayOffIn, holidayKey, NO_NAME } from '../../../../shared/workdays'
import { cx } from '../../lib/format'
import { dropDayOff, saveDayOff, setWorked, useCompanyDays, useWorkDays } from '../../lib/workdays'
import { Button, IconButton, Input, Segmented } from '../../ui'
import { Checkbox, enter } from './parts'
import s from './dayoff.module.css'

/** 고르면 사용자가 적은 이름으로 남는다 */
const NAMES = [trLater('임시공휴일'), trLater('선거일'), trLater('창립기념일'), trLater('여름휴가'), trLater('종무식')]
const nights = (from: string, to: string): number => Math.round((Date.parse(to) - Date.parse(from)) / 864e5)

export function DayOffEdit({ from: first, to: last = first, onClose, focus, plainDay, className }: {
  from: string; to?: string; onClose: () => void
  /** 하루뿐이면 날짜를 적지 않는다. 바로 위에 그날의 제목이 있을 때 */
  plainDay?: boolean
  /** 이름 칸에 초점을 둔다. 끌고 있는 동안에는 두지 않는다 */
  focus?: boolean; className?: string
}): ReactElement {
  const company = useCompanyDays()
  const mark = useWorkDays().markOf(first)
  const hit = first === last ? dayOffIn(company.days, first) : dayOffFrom(company.days, first)
  // 하루만 골랐는데 그날이 긴 휴가의 하루면 휴가를 통째로 고친다
  const { from, to } = hit && first === last ? hit : { from: first, to: last }
  // 이름 없이 저장한 날은 이름 자리에 '쉬는 날'을 지금 언어로 보이고, 고치지 않으면 저장한 글을 그대로 둔다
  const shown = hit ? (hit.day.name === NO_NAME ? tr('쉬는 날') : hit.day.name) : ''
  const [name, setName] = useState(shown)
  const [yearly, setYearly] = useState(hit?.day.yearly ?? false)
  const input = useRef<HTMLInputElement>(null)
  const names = useId()
  useEffect(() => { if (focus) input.current?.focus({ preventScroll: true }) }, [focus])
  const days = nights(from, to) + 1
  const when = (days > 1 || !plainDay) && <strong className={s.when}>{days > 1 ? <>{monthDayWeek(from)} – {monthDayWeek(to)}<small>{tr('{n}일', { n: days })}</small></> : monthDayWeek(from)}</strong>
  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape' || e.nativeEvent.isComposing) return
    e.stopPropagation()
    onClose()
  }
  const close = <IconButton icon={X} label={tr('닫기')} onClick={onClose} />
  // 공휴일은 이름으로 정한다. 연휴와 대체공휴일이 함께 바뀐다
  if (!hit && mark && days === 1) {
    const keys = [...new Set(mark.name.split(' · ').map(holidayKey))]
    return (
      // biome-ignore lint/a11y/noStaticElementInteractions: 안의 단추에서 올라온 Esc를 받는다
      <div className={cx(s.edit, className)} onKeyDown={onKeyDown}>
        {when}
        <span className={s.hint}>{dayLabel(mark)}</span>
        <Segmented label={tr('{holiday}에', { holiday: dayLabel(mark) })} value={mark.off ? 'rest' : 'work'} options={[{ value: 'rest', label: tr('쉽니다') }, { value: 'work', label: tr('일합니다') }]} onChange={(v) => void setWorked(keys, v === 'work')} />
        {close}
      </div>
    )
  }
  const save = (): void => {
    void saveDayOff(dayOffAs(from, to, (hit && name.trim() === shown ? hit.day.name : name.trim()) || NO_NAME, yearly, hit?.day), hit?.day)
    onClose()
  }
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: 위와 같다
    <div className={cx(s.edit, className)} onKeyDown={onKeyDown}>
      {when}
      <Input ref={input} className={s.name} value={name} list={names} placeholder={tr('이름 (예: 임시공휴일)')} aria-label={tr('쉬는 날 이름')} maxLength={40} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (enter(e)) save() }} />
      <datalist id={names}>{NAMES.map((n) => <option key={original(n)} value={tr(n)} />)}</datalist>
      <label className={s.yearly}><Checkbox checked={yearly} onChange={(e) => setYearly(e.target.checked)} />{tr('해마다')}</label>
      <Button variant="primary" onClick={save}>{hit ? tr('고치기') : tr('쉬는 날로 정하기')}</Button>
      {hit && <IconButton icon={Trash2} label={tr('{name} 지우기', { name: shown })} onClick={() => { void dropDayOff(hit.day); onClose() }} />}
      {close}
    </div>
  )
}
