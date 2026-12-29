/** 프로젝트 화면 위의 요약: 얼마나 했는지, 지난 일과 다음 마감, 최근에 정한 것 */
import { useMemo, type CSSProperties, type ReactElement, type ReactNode } from 'react'
import { personLabel, taskParts } from '../../../../shared/task-time'
import type { EntrySummary } from '../../lib/api'
import { cx, dueLabel, localDate, shortDate, splitOtherDates } from '../../lib/format'
import { useDecisions, useProjectLines, useProjects, useTasks, useUndatedTasks } from '../../lib/queries'
import { useUi } from '../../lib/store'
import { Ring } from '../../ui'
import { toggleTask } from './actions'
import { hold, passFocus, release, useHeldRows } from './held'
import { dueRows, share } from './model/band'
import { fromSaved, type ListTask } from './model/task-order'
import { showDecisions, showTasks } from './page-view'
import { Checkbox } from './parts'
import { withSubs } from './ProjectMenu'
import { taskSpot } from './TaskRow'
import s from './band.module.css'
import { tr } from '../../../../shared/i18n'

const MAX = 3

function Column({ title, more, className, children }: { title: string; more?: { label: string; run: () => void }; className?: string; children: ReactNode }): ReactElement {
  return (
    <section aria-label={title} className={className}>
      <header><h2>{title}</h2>{more && <button type="button" className={s.more} aria-label={more.label} onClick={more.run}>{tr('모두 보기')}</button>}</header>
      {children}
    </section>
  )
}
/** 이름을 누르면 그 줄로 가고, 여기서 바로 끝낼 수도 있다 */
function Due({ task: t, today }: { task: ListTask; today: string }): ReactElement {
  const late = t.dueDate! < today
  const { name, person } = taskParts(splitOtherDates(t.text).text)
  const done = t.isDone || !!t.ending
  const check = (on: boolean): void => {
    if (on) hold(t)
    else release(t.id)
    void toggleTask(t.saved!, on)
  }
  return (
    <div className={s.item} data-task={t.id}>
      <Checkbox checked={done} aria-label={`${name} ${done ? tr('완료 취소') : tr('완료')}`} onChange={(e) => { passFocus(e.currentTarget); check(e.target.checked) }} />
      <button type="button" className={cx('truncate', s.name)} data-done={done} title={t.text} onClick={() => useUi.getState().openEntry(t.entryId, { spot: taskSpot(t) })}>{name}{person && <small> @{personLabel(person)}</small>}</button>
      <time data-late={late}>{late ? dueLabel(t.dueDate!, today).text : shortDate(t.dueDate!)}</time>
    </div>
  )
}
export function ProjectBand({ id, color, entries }: { id: string; color?: string; entries: readonly EntrySummary[] }): ReactElement | null {
  const { data: projects = [] } = useProjects()
  const { data: tasks } = useTasks()
  const { data: undated } = useUndatedTasks()
  const { data: decided } = useDecisions({ projectId: id })
  const { data: lines } = useProjectLines(id)
  const today = localDate()
  const { dated, rest } = useMemo(() => {
    const ids = withSubs(projects, id)
    const mine = (t: { projectId: string | null }): boolean => ids.has(t.projectId ?? '')
    return { dated: (tasks ?? []).filter((t) => !t.isDone && mine(t)), rest: (undated ?? []).filter(mine) }
  }, [projects, tasks, undated, id])
  const due = useHeldRows(useMemo(() => dueRows(dated, today).map(fromSaved), [dated, today]))
  // 다 읽기 전에 그리면 숫자가 바뀌고 아래의 표가 밀린다
  if (!tasks || !undated || !decided || !lines) return null
  const left = dated.length + rest.length
  const { done, total } = share(entries, left, lines.done)
  if (!total && !decided.length) return null
  const late = dated.filter((t) => t.dueDate < today).length
  const waiting = [...dated, ...rest].filter((t) => taskParts(t.text).person).length
  const go = (tab: 'today' | 'waiting' | 'all') => (): void => showTasks({ project: id, tab })
  return (
    <div className={s.band} style={{ '--c': color } as CSSProperties}>
      <Column title={tr('할 일')} more={{ label: tr('할 일 모두 보기'), run: go('all') }} className={s.lead}>
        <div className={s.sum}>
          <Ring value={done} total={total} />
          <div>
            <strong>{left ? tr('남은 일 {left}개', { left }) : total ? tr('모두 끝냈습니다') : tr('할 일이 없습니다')}</strong>
            {total > 0 && <p>{tr('{total}개 가운데 {done}개 끝냄', { total, done })}</p>}
          </div>
        </div>
        {(late > 0 || waiting > 0) && (
          <div className={s.facts}>
            {late > 0 && <button type="button" data-late="true" onClick={go('today')}>{tr('지난 일 {late}개', { late })}</button>}
            {waiting > 0 && <button type="button" onClick={go('waiting')}>{tr('기다리는 일 {waiting}개', { waiting })}</button>}
          </div>
        )}
      </Column>
      <Column title={tr('다음 마감')}>
        {due.map((t) => <Due key={t.id} task={t} today={today} />)}
        {!due.length && <p>{tr('날짜를 정한 할 일이 없습니다.')}</p>}
      </Column>
      <Column title={tr('최근에 정한 것')} more={decided.length ? { label: tr('정한 것 모두 보기'), run: () => showDecisions(id) } : undefined}>
        {decided.slice(0, MAX).map((d, i) => (
          <button key={`${d.entryId}:${i}`} type="button" className={s.item} title={d.text} onClick={() => useUi.getState().openEntry(d.entryId)}><i /><span className={cx('truncate', s.name)}>{d.text}</span></button>
        ))}
        {!decided.length && <p>{tr('기록에서 ‘/결정’으로 적으면 보입니다.')}</p>}
      </Column>
    </div>
  )
}
