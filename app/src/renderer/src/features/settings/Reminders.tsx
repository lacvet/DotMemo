/** 울린 알림과 곧 시작하는 일정의 카드. 관리하는 창은 ReminderDialogs.tsx에 있다 */
import { X } from 'lucide-react'
import { useCallback, useEffect, useState, type ReactElement } from 'react'
import { showTitle } from '../../../../shared/day-title'
import { openArg, type Spot } from '../../../../shared/spot'
import { DEFAULT_MINUTES, soonLabel } from '../../../../shared/task-time'
import { api, type PlanAlert } from '../../lib/api'
import { friendlyTime } from '../../lib/format'
import { useReminders } from '../../lib/queries'
import { runCommand } from '../../lib/shortcuts'
import { useUi } from '../../lib/store'
import { toast, toastError } from '../../lib/toast'
import { Button, IconButton } from '../../ui'
import { usePlatformInfo } from './parts'
import s from './settings.module.css'
import { tr } from '../../../../shared/i18n'

const SNOOZE = 5
export const openEntry = (id: string, spot?: Spot): void => void (runCommand('open_entry', openArg(id, spot)) || useUi.getState().openEntry(id, { spot }))

/** 창을 다시 열거나 잠금을 풀어도 이미 닫은 카드는 다시 뜨지 않는다 */
const dismissed = new Set<string>()
/** 울린 알림을 앱 안에서도 보여 준다 */
export function DueReminders(): ReactElement | null {
  const pending = usePlatformInfo()?.pendingReminders
  const { data } = useReminders()
  const [due, setDue] = useState<string[]>([])
  useEffect(() => { if (pending?.length) setDue((d) => [...new Set([...d, ...pending])]) }, [pending])
  // 다시 알림으로 또 울린 것은 닫았던 것이라도 보여 준다
  useEffect(() => api.on('reminder:due', (r) => { dismissed.delete(r.id); setDue((d) => [...new Set([...d, r.id])]) }), [])
  const items = (data ?? []).filter((r) => due.includes(r.id) && !dismissed.has(r.id) && r.remindAt <= new Date().toISOString())
  const close = (id: string): void => { dismissed.add(id); setDue((d) => d.filter((x) => x !== id)) }
  if (!items.length) return null
  return (
    <>
      {items.slice(0, 3).map((r) => (
        <section key={r.id} className={s.card} aria-label={tr('알림: {title}', { title: r.title })} role="alert">
          <header>
            <div><strong>{r.title}</strong><small>{friendlyTime(r.remindAt)}{r.entryTitle ? ` · ${r.entryTitle}` : ''}</small></div>
            <IconButton icon={X} size="sm" label={tr('닫기')} onClick={() => close(r.id)} />
          </header>
          <div className={s.inline}>
            <Button size="sm" variant="primary" onClick={() => { close(r.id); void api.reminders.update(r.id, { isDone: true }).catch(toastError) }}>{tr('완료')}</Button>
            <Button size="sm" onClick={() => { close(r.id); void api.reminders.update(r.id, { remindAt: new Date(Date.now() + SNOOZE * 60_000).toISOString() }).then(() => toast(tr('{SNOOZE}분 뒤에 다시 알립니다.', { SNOOZE }))).catch(toastError) }}>{tr('{SNOOZE}분 뒤', { SNOOZE })}</Button>
            {r.entryId && <Button size="sm" onClick={() => { close(r.id); openEntry(r.entryId!) }}>{tr('기록 열기')}</Button>}
          </div>
        </section>
      ))}
      {items.length > 3 && <Button onClick={() => { for (const r of items) close(r.id); useUi.getState().showDialog('reminders') }}>{tr('알림 {n}개 더 보기', { n: items.length - 3 })}</Button>}
    </>
  )
}

const planKey = (p: PlanAlert): string => `${p.id} ${p.start}`
/** 곧 시작하는 할 일과 회의. 시작한 지 한 시간이 지나면 저절로 사라진다 */
export function DuePlans(): ReactElement | null {
  const pending = usePlatformInfo()?.pendingPlans
  const [due, setDue] = useState<PlanAlert[]>([])
  const [now, setNow] = useState(Date.now)
  const add = useCallback((list: PlanAlert[]): void => {
    setNow(Date.now())
    setDue((d) => [...new Map([...d, ...list].map((p) => [planKey(p), p])).values()])
  }, [])
  useEffect(() => { if (pending?.length) add(pending) }, [pending, add])
  useEffect(() => api.on('plan:due', add), [add])
  useEffect(() => {
    if (!due.length) return
    const t = setInterval(() => setNow(Date.now()), 20_000)
    return () => clearInterval(t)
  }, [due])
  const items = due.filter((p) => !dismissed.has(planKey(p)) && now - new Date(p.start).getTime() < DEFAULT_MINUTES * 60_000)
  const close = (p: PlanAlert): void => { dismissed.add(planKey(p)); setDue((d) => d.filter((x) => x !== p)) }
  return (
    <>
      {items.slice(-3).map((p) => (
        <section key={planKey(p)} className={s.card} aria-label={tr('곧 시작: {title}', { title: showTitle(p.title) })} role="alert">
          <header>
            <div><strong>{showTitle(p.title)}</strong><small>{soonLabel(p.start, now)}{p.entryTitle === null ? '' : ` · ${showTitle(p.entryTitle)}`}</small></div>
            <IconButton icon={X} size="sm" label={tr('닫기')} onClick={() => close(p)} />
          </header>
          <div className={s.inline}><Button size="sm" variant="primary" onClick={() => { close(p); openEntry(p.entryId, p.task ? { kind: 'task', ...p.task } : undefined) }}>{tr('기록 열기')}</Button></div>
        </section>
      ))}
    </>
  )
}
