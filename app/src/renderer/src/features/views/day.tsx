/** 하루를 한눈에: 날짜 옆의 진행, 그날 일정, 끝낸 일 */
import { Bell, Calendar, ChevronRight } from 'lucide-react'
import { useMemo, useState, type CSSProperties, type ReactElement, type ReactNode } from 'react'
import { showTitle } from '../../../../shared/day-title'
import { toClock } from '../../../../shared/task-time'
import { useGoogleEvents } from '../../lib/google'
import { useEntries, useFinishedOn, useProjectMap, useReminders } from '../../lib/queries'
import { useUi } from '../../lib/store'
import { Button, Dot, Ring } from '../../ui'
import { finishTasks } from './actions'
import { googleItems, googlePlans } from './google'
import { useHeldIds } from './held'
import { itemMenu } from './item-menu'
import { openContextMenu } from './menu'
import s from './home.module.css'
import { daySchedule, type PlanItem } from './model/plan'
import { doneTasks, type ListTask } from './model/task-order'
import { Row, TaskRow } from './TaskRow'
import r from './rows.module.css'
import { tr } from '../../../../shared/i18n'

/** 그날 끝낸 일. 아직 목록에 붙들어 둔 줄은 빼서 같은 일이 두 번 보이지 않게 한다 */
export function useDone(date: string, shown: readonly ListTask[]): readonly ListTask[] {
  const { data } = useFinishedOn(date)
  const held = useHeldIds()
  return useMemo(() => {
    const here = new Set(shown.filter((t) => !t.isDone).map((t) => t.id))
    return data ? doneTasks(data.saved, data.finished).filter((t) => !here.has(t.id) && !held.has(t.id)) : []
  }, [data, shown, held])
}
export const useSchedule = (date: string): PlanItem[] => {
  const { data: entries } = useEntries({ dateFrom: date, dateTo: date })
  const { data: reminders } = useReminders()
  const google = useGoogleEvents(date, date)
  return useMemo(() => daySchedule(date, entries ?? [], reminders ?? [], googlePlans(google, date, date)), [date, entries, reminders, google])
}

/** 날짜와 그날의 진행. 할 일과 일정이 없으면 고리만 비워 두어 자리가 움직이지 않는다 */
export function DayTitle({ title, done, total, events, children }: { title: string; done: number; total: number; events: number; children: ReactNode }): ReactElement {
  const facts = [
    total ? (done === total ? tr('할 일 {total}개를 모두 끝냈습니다', { total }) : tr('할 일 {total}개 가운데 {done}개를 끝냈습니다', { total, done })) : tr('정한 할 일이 없습니다'),
    events && tr('일정 {events}개', { events })
  ].filter(Boolean)
  return (
    <>
      <Ring value={done} total={total} />
      <div className={s.day}>
        <div><h1>{title}</h1>{children}</div>
        <p role="status">{facts.join(' · ')}</p>
      </div>
    </>
  )
}

/** 시간을 정한 기록(회의), 알림, 구글 일정. now보다 앞의 것은 옅게 보인다 */
export function Schedule({ items, now, title }: { items: readonly PlanItem[]; now: number | null; title: string }): ReactElement | null {
  const projects = useProjectMap()
  if (!items.length) return null
  const next = now === null ? undefined : items.find((x) => (x.end ?? x.start!) >= now)
  return (
    <section aria-label={title} className={s.schedule} data-flip="schedule">
      <div className={s.head}><h2>{title}</h2><span className={s.count}>{items.length}</span></div>
      {items.map((x) => {
        const time = `${toClock(x.start!)}${x.end === null || x.end <= x.start! ? '' : `-${toClock(x.end)}`}`
        const [name, id] = x.kind === 'entry' ? [showTitle(x.entry.title), x.entry.id] : x.kind === 'reminder' ? [x.reminder.title, x.reminder.entryId] : x.kind === 'google' ? [showTitle(x.event.title), null] : ['', null]
        const google = x.kind === 'google' ? x.event : undefined
        const project = x.kind === 'entry' ? projects.get(x.entry.projectId ?? '') : undefined
        return (
          <button
            key={x.key} type="button" className={s.event} data-past={now !== null && (x.end ?? x.start!) < now} data-next={x === next} data-flip={x.key} data-entry-id={x.kind === 'entry' ? id : undefined}
            style={(project ?? google) && ({ '--c': project?.color ?? google?.color ?? 'var(--accent)' } as CSSProperties)}
            {...(google && itemMenu(() => googleItems(google, x.date)))}
            disabled={!id && !google} onClick={(e) => { if (google) openContextMenu(e.currentTarget); else if (id) useUi.getState().openEntry(id) }}
          >
            <time>{time}</time>
            {x.kind === 'reminder' && <Bell size={14} aria-label={tr('알림')} />}
            {google && <Calendar size={14} aria-label={tr('구글 일정')} />}
            <span className="truncate">{name}</span>
            {project && <small><Dot color={project.color} /><span className="truncate">{project.name}</span></small>}
          </button>
        )
      })}
    </section>
  )
}

const SHOW = 5
/** 끝낸 일. 방금 끝낸 줄이 여기로 내려온다 */
export function Finished({ list, title = tr('끝낸 일') }: { list: readonly ListTask[]; title?: string }): ReactElement | null {
  const [open, setOpen] = useState(true)
  const [all, setAll] = useState(false)
  if (!list.length) return null
  const shown = all ? list : list.slice(0, SHOW)
  return (
    <section aria-label={title} className={s.finished}>
      <button type="button" className={r.fold} data-flip="finished" aria-expanded={open} onClick={() => setOpen(!open)}><ChevronRight size={14} />{title}<span className={s.count}>{list.length}</span></button>
      {open && shown.map((t) => t.saved
        ? <TaskRow key={t.id} task={t.saved} stack hideDate={t.dueDate!} />
        : <Row key={t.id} id={t.id} task={t} done stack onCheck={() => finishTasks([t], false)} />)}
      {open && list.length > shown.length && <Button size="sm" variant="ghost" onClick={() => setAll(true)}>{tr('{n}개 더', { n: list.length - shown.length })}</Button>}
    </section>
  )
}
