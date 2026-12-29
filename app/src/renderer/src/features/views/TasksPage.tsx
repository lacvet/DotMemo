import { CalendarDays, Check, CheckCheck, ChevronRight, Clock, FileText, ListTodo, RotateCcw, User, X, Folder } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactElement, type ReactNode, type RefObject } from 'react'
import { personKey, personLabel, taskParts } from '../../../../shared/task-time'
import { firstRows, useRest } from '../../lib/rest'
import type { OpenTask } from '../../lib/api'
import { api } from '../../lib/api'
import { addDays, cx, localDate, shortDate } from '../../lib/format'
import { slide } from '../../lib/motion'
import { queryClient, useFinishedTasks, useProjects, useSettings, useTasks, useUndatedTasks } from '../../lib/queries'
import { toast, toastError } from '../../lib/toast'
import { Button, EmptyState, Flip, Glide, IconButton, Menu, type MenuItem } from '../../ui'
import { flushEditors } from '../editor'
import { AddTask } from './AddTask'
import { assignTasks, dateTasks, finishTasks, moveTask, setDoneOn, timeTasks, projectTasks } from './actions'
import { hold, release, useHeldRows } from './held'
import { doneBucket, taskBucket, type DoneBucket, type TaskBucket } from './model/dates'
import { doneTasks, fromOpen, fromSaved, type ListTask } from './model/task-order'
import { askDate, Loaded, Page, PageHead, SearchBox } from './parts'
import p from './parts.module.css'
import { ProjectMenu, withSubs } from './ProjectMenu'
import s from './rows.module.css'
import { TaskList, type Picking } from './TaskList'
import { dateMenu, personMenu, projectItem, Row, TaskRow, timeMenu, type RowTools } from './TaskRow'
import { askPerson, askTime } from './TaskTime'
import { lineProjectMenu } from './line-project'
import { useDone } from './day'
import { useTasksView, type TasksTab } from './page-view'
import { locale, type Msg, tr, trLater } from '../../../../shared/i18n'

/** 본문을 먼저 저장한 뒤 날짜 없는 할 일 한 줄을 고친다. 끝내거나 날짜를 정하면 이 묶음에서 빠진다 */
async function editUndated(t: ListTask, change: { done: true } | { due: string }): Promise<void> {
  queryClient.setQueryData<OpenTask[]>(['tasks', 'undated'], (old) => old?.filter((x) => x.entryId !== t.entryId || x.line !== t.line))
  const ref = { entryId: t.entryId, line: t.line, text: t.text, dueDate: null }
  try {
    await flushEditors()
    await api.tasks.edit(ref, change)
    const back = (): Promise<void> => flushEditors().then(() => ('due' in change ? api.tasks.edit({ ...ref, dueDate: change.due }, { due: null }) : api.tasks.edit(ref, { done: false })))
    toast('due' in change ? tr('할 일 날짜를 정했습니다.') : tr('할 일을 완료했습니다.'), { label: tr('실행 취소'), run: () => void back().catch(toastError) })
  } catch (e) {
    void queryClient.invalidateQueries({ queryKey: ['tasks'] })
    toastError(e)
  }
}

/** 날짜 없는 할 일을 끝낸다. 체크가 그려지는 동안 다시 누르면 되돌린다 */
function checkUndated(t: ListTask, on: boolean): void {
  if (on) {
    hold(t)
    void editUndated(t, { done: true })
    return
  }
  release(t.id)
  void flushEditors().then(() => api.tasks.edit({ entryId: t.entryId, line: t.line, text: t.text, dueDate: null }, { done: false })).catch(toastError)
}

const TABS: readonly { value: TasksTab; label: Msg }[] = [{ value: 'all', label: trLater('모두') }, { value: 'today', label: trLater('오늘') }, { value: 'waiting', label: trLater('기다리는 일') }, { value: 'undated', label: trLater('날짜 없음') }, { value: 'done', label: trLater('끝낸 일') }]
type Kind = TaskBucket | DoneBucket | 'undated'
const LABEL: Record<Kind, Msg> = { overdue: trLater('지남'), today: trLater('오늘'), week: trLater('이번 주'), later: trLater('이후'), undated: trLater('날짜 없음'), doneToday: trLater('오늘'), doneWeek: trLater('이번 주'), doneLast: trLater('지난주'), doneBefore: trLater('그 전'), done: trLater('끝낸 날 없음') }
const ORDER: readonly Kind[] = ['overdue', 'today', 'week', 'later', 'undated']
const DONE: readonly Kind[] = ['doneToday', 'doneWeek', 'doneLast', 'doneBefore', 'done']
const kindOf = (t: ListTask): Kind => (t.isDone ? doneBucket(t.doneOn) : t.saved ? taskBucket(t.saved) : 'undated')
const personOf = (t: ListTask): string | null => taskParts(t.text).person
const PAGE = 100
/** 끝낸 줄이 내려오는 맨 아래 묶음 */
const FINISHED = 'finished'

interface Group {
  key: string
  label: string
  list: ListTask[]
}
function groupsOf(tab: TasksTab, list: readonly ListTask[]): Group[] {
  if (tab === 'waiting') {
    const by = Map.groupBy(list, (t) => personKey(personOf(t)!))
    return [...by].map(([who, list]) => ({ key: `@${who}`, label: personLabel(personOf(list[0]!)!), list })).sort((a, b) => a.label.localeCompare(b.label, locale()))
  }
  const by = Map.groupBy(list, kindOf)
  return (tab === 'done' ? DONE : ORDER).flatMap((k) => (by.has(k) ? [{ key: k, label: tr(LABEL[k]), list: by.get(k)! }] : []))
}
const inTab = (tab: TasksTab, t: ListTask): boolean => {
  if (t.isDone) return false
  if (tab === 'today') return !!t.saved && ['overdue', 'today'].includes(kindOf(t))
  return tab === 'waiting' ? personOf(t) !== null : tab === 'undated' ? !t.saved : true
}
/** 끝낸 할 일의 메뉴. 날짜가 없으면 시간표에 놓을 수 없어 시간은 빼 둔다 */
function doneMenu(t: ListTask): MenuItem[] {
  // 끝낸 줄에서 찾아 고친다
  const task = { entryId: t.entryId, line: t.line, text: t.text, dueDate: t.dueDate, done: true }
  const { name, start, end } = taskParts(t.text)
  const time = (a: number | null, b: number | null): Promise<boolean> => timeTasks([task], a, b, localDate())
  return [
    { heading: tr('끝낸 날') },
    { label: tr('오늘'), onSelect: () => void setDoneOn([t], localDate()) },
    { label: tr('어제'), onSelect: () => void setDoneOn([t], addDays(localDate(), -1)) },
    { label: tr('날짜 선택…'), onSelect: () => void askDate(tr('끝낸 날'), t.doneOn ?? localDate(), true).then((d) => { if (d) void setDoneOn([t], d) }) },
    { separator: true },
    ...(t.saved ? [{ label: tr('할 일 날짜 바꾸기…'), onSelect: () => void askDate(tr('할 일 날짜'), t.saved!.dueDate).then((d) => { if (d) void moveTask(t.saved!, d) }) }] : []),
    ...(t.dueDate ? timeMenu(t.text, () => askTime({ name, start, end, save: (a, b) => time(a, b) }), () => time(null, null)) : []),
    ...personMenu(task), projectItem({ ...task, projectId: t.projectId, entryProjectId: t.entryProjectId })
  ]
}
function Bucket({ group: g, all, picking, limit, now = limit, more, action, page }: { page: RefObject<HTMLElement | null>; group: Group; all: readonly ListTask[]; picking?: Picking; limit: number; /** 처음 그릴 때의 줄 수 */ now?: number; more: () => void; action?: ReactNode }): ReactElement {
  const [open, setOpen] = useState(true)
  const today = localDate()
  const row = (t: ListTask, tools: RowTools): ReactElement => t.isDone
    // 되돌리면 끝낸 날이 지워지므로 '실행 취소'로 그날까지 되살릴 수 있게 한다
    ? <Row key={t.id} id={t.id} task={t} done date={g.key === FINISHED ? null : shortDate(t.doneOn ?? t.dueDate!)} onCheck={() => finishTasks([t], false)} menu={{ label: t.doneOn ? tr('끝낸 날 바꾸기') : tr('끝낸 날 적기'), items: () => doneMenu(t) }} tools={tools} />
    : t.saved
    ? <TaskRow key={t.id} task={t.saved} hideDate={g.key === 'today' ? today : undefined} tools={tools} ending={t.ending} />
    : <Row key={t.id} id={t.id} task={t} done={t.ending} onCheck={(on) => checkUndated(t, on)} menu={{ label: tr('날짜 정하기'), items: () => [...dateMenu((due) => editUndated(t, { due })), { separator: true }, ...personMenu(t), projectItem(t)] }} tools={tools} />
  return (
    <section className={p.section} aria-label={g.label} data-bucket={g.key}>
      <Flip of={page} sig={open} />
      <div className={s.bucketHead} data-flip={`head:${g.key}`}>
        <button type="button" className={s.fold} aria-expanded={open} onClick={() => setOpen(!open)}><ChevronRight size={14} />{g.label}</button>
        <span className={p.count}>{g.list.filter((t) => !t.ending).length}</span>
        <span style={{ flex: 1 }} />
        {open && action}
      </div>
      {open && <TaskList list={g.list.slice(0, now)} all={all} row={row} picking={picking} />}
      {open && g.list.length > limit && <Button size="sm" variant="ghost" onClick={more}>{tr('{n}개 더 보기', { n: g.list.length - limit })}</Button>}
    </section>
  )
}

const lift = slide('0 8px')
/** 고른 할 일을 한 번에 바꾸는 막대 */
function PickBar({ list, done, clear }: { list: readonly ListTask[]; done: boolean; clear: () => void }): ReactElement {
  const parts = list.map((t) => taskParts(t.text))
  const name = list.length === 1 ? parts[0]!.name : tr('고른 할 일 {n}개', { n: list.length })
  /** 모두 같은 값일 때만 처음 값으로 보여 준다 */
  const same = <V,>(of: (p: (typeof parts)[number]) => V): V | null => (parts.every((x) => of(x) === of(parts[0]!)) ? of(parts[0]!) : null)
  const then = (r: Promise<boolean>): void => void r.then((ok) => { if (ok) clear() })
  const start = same((x) => x.start)
  return (
    <div ref={lift} className={s.bulk} role="toolbar" aria-label={tr('고른 할 일 바꾸기')}>
      <strong>{tr('{n}개 고름', { n: list.length })}</strong>
      {done ? <Button size="sm" variant="ghost" icon={RotateCcw} onClick={() => then(finishTasks(list, false))}>{tr('다시 할 일로')}</Button> : (
        <>
          <Menu side="top" align="center" trigger={<Button size="sm" variant="ghost" icon={CalendarDays} aria-label={tr('날짜')}><span>{tr('날짜')}</span></Button>} items={() => [...dateMenu((d) => then(dateTasks(list, d))), ...(list.some((t) => t.dueDate) ? [{ label: tr('날짜 빼기'), onSelect: () => then(dateTasks(list, null)) }] : [])]} />
          <Button size="sm" variant="ghost" icon={Clock} aria-label={tr('시간')} onClick={() => askTime({ name, start, end: start === null ? null : same((x) => x.end), canClear: parts.some((x) => x.start !== null), save: (a, b) => then(timeTasks(list, a, b, localDate())) })}><span>{tr('시간')}</span></Button>
          <Button size="sm" variant="ghost" icon={User} aria-label={tr('맡긴 사람')} onClick={() => askPerson({ name, person: same((x) => x.person), save: (who) => then(assignTasks(list, who)) })}><span>{tr('맡긴 사람')}</span></Button>
          <Menu side="top" align="center" trigger={<Button size="sm" variant="ghost" icon={Folder} aria-label={tr('프로젝트')}><span>{tr('프로젝트')}</span></Button>} items={() => lineProjectMenu(list, (p) => then(projectTasks(list, p)))} />
          <Button size="sm" variant="ghost" icon={Check} aria-label={tr('끝냄')} onClick={() => then(finishTasks(list, true))}><span>{tr('끝냄')}</span></Button>
        </>
      )}
      <IconButton size="sm" icon={X} label={tr('고르기 끝내기')} onClick={clear} />
    </div>
  )
}

const NONE: Record<Exclude<TasksTab, 'all'>, { title: Msg; hint?: Msg }> = {
  today: { title: trLater('오늘까지 할 일을 모두 마쳤습니다') },
  waiting: { title: trLater('기다리는 일이 없습니다'), hint: trLater('할 일 끝에 ‘@정서연’처럼 맡긴 사람을 적으면 여기에 사람별로 모입니다.') },
  undated: { title: trLater('날짜 없는 할 일이 없습니다') },
  done: { title: trLater('끝낸 일이 없습니다'), hint: trLater('할 일을 끝내면 여기에 끝낸 날별로 모입니다.') }
}
export function TasksPage(): ReactElement {
  const q = useTasks({ includeDone: true })
  const free = useUndatedTasks()
  const { data: projects = [] } = useProjects()
  const { tab, project } = useTasksView()
  const finished = useFinishedTasks(tab === 'done')
  const dates = useSettings()['v5_done_date'] !== 'false'
  const only = projects.find((x) => x.id === project)
  const [text, setText] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set())
  const anchor = useRef<string | null>(null)
  const all = useHeldRows(useMemo(() => [...(q.data ?? []).map(fromSaved), ...(free.data ?? []).map(fromOpen)], [q.data, free.data]))
  const mid = useRef<HTMLDivElement>(null)
  const tabs = useRef<HTMLDivElement>(null)
  const inScope = useMemo(() => {
    const ids = only && withSubs(projects, only.id)
    return (list: readonly ListTask[]): readonly ListTask[] => (ids ? list.filter((t) => ids.has(t.projectId ?? '')) : list)
  }, [only, projects])
  const scoped = useMemo(() => inScope(all), [all, inScope])
  const ended = useMemo(() => (tab === 'done' ? inScope(doneTasks(q.data ?? [], finished.data ?? [])) : []), [tab, q.data, finished.data, inScope])
  const counts = useMemo(() => Object.fromEntries(TABS.map(({ value }) => [value, scoped.filter((t) => !t.ending && inTab(value, t)).length])) as Record<TasksTab, number>, [scoped])
  const now = useDone(localDate(), all)
  const { groups, over } = useMemo(() => {
    const needle = text.trim().normalize('NFC').toLowerCase()
    const match = (l: readonly ListTask[]): readonly ListTask[] => (needle ? l.filter((t) => `${t.text}\n${t.entryTitle}`.normalize('NFC').toLowerCase().includes(needle)) : l)
    const list = tab === 'done' ? ended : scoped.filter((t) => inTab(tab, t))
    return { groups: groupsOf(tab, match(list)), over: tab === 'all' || tab === 'today' ? [...match(inScope(now))] : [] }
  }, [scoped, ended, now, inScope, tab, text])
  const shown = groups.flatMap((g) => g.list)
  const rest = useRest(groups.length > 0)
  const first = rest ? null : firstRows(groups.map((g) => Math.min(g.list.length, limit)))
  const chosen = shown.filter((t) => picked.has(t.id))
  const clear = (): void => { anchor.current = null; setPicked(new Set()) }
  // biome-ignore lint/correctness/useExhaustiveDependencies: 보는 것이 바뀌면 고르기를 처음부터 한다
  useEffect(() => { clear(); setLimit(PAGE) }, [tab, project])
  const picking: Picking = {
    ids: picked,
    toggle: (id, range) => {
      const next = new Set(chosen.map((t) => t.id))
      const [a, b] = [shown.findIndex((t) => t.id === anchor.current), shown.findIndex((t) => t.id === id)]
      if (range && a >= 0) for (const t of shown.slice(Math.min(a, b), Math.max(a, b) + 1)) next.add(t.id)
      else if (!next.delete(id)) next.add(id)
      anchor.current = id
      setPicked(next)
    }
  }
  const today = localDate()
  const sig = useMemo(() => [groups, over], [groups, over])
  const overdue = groups.find((g) => g.key === 'overdue')?.list ?? []
  return (
    <Page label={tr('할 일')}>
      <div className={s.midHead}>
        <PageHead icon={ListTodo} title={tr('할 일')}>
          <ProjectMenu value={project} onChange={(id) => useTasksView.setState({ project: id })} />
          <SearchBox value={text} onChange={setText} label={tr('할 일 찾기')} />
        </PageHead>
      </div>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: Esc로 고르기를 끝낸다. 막대의 단추로도 할 수 있다 */}
      <div className={cx('edge', p.scroll, s.midScroll)} data-picking={chosen.length > 0} onKeyDown={(e) => { if (e.key === 'Escape' && chosen.length) { e.stopPropagation(); clear() } }}>
        <div className={s.mid} ref={mid}>
          <Flip key={`${tab}:${project}`} of={mid} sig={sig} />
          <Glide of={tabs} sig={tab} to='[aria-selected="true"]' />
          <div className={s.tabs} role="tablist" aria-label={tr('할 일 나누기')} ref={tabs}>
            {TABS.map((t) => <button key={t.value} type="button" role="tab" aria-selected={t.value === tab} onClick={() => useTasksView.setState({ tab: t.value })}>{tr(t.label)}{t.value !== 'done' && !!counts[t.value] && <span>{counts[t.value]}</span>}</button>)}
          </div>
          {tab !== 'done' && <AddTask project={project} />}
          <Loaded q={q} failed={tr('할 일을 불러오지 못했습니다')}>
            {() => (
              <Loaded q={tab === 'done' ? finished : free} failed={tab === 'done' ? tr('끝낸 일을 불러오지 못했습니다') : tr('날짜 없는 할 일을 불러오지 못했습니다')}>
                {() => <>{groups.length ? groups.map((g, i) => (
                  <Bucket
                    key={g.key} page={mid} group={g} all={all} picking={picking} limit={limit} now={first?.[i]} more={() => setLimit(limit + PAGE)}
                    action={g.key === 'overdue' && <Button size="sm" variant="ghost" onClick={() => void dateTasks(overdue, today)}>{tr('모두 오늘로')}</Button>}
                  />
                )) : text.trim() ? <EmptyState icon={FileText} title={tr('맞는 할 일이 없습니다')} /> : tab === 'all' ? (
                  <EmptyState icon={CheckCheck} title={tr('할 일이 없습니다')}>
                    <p className={p.small}>{tr('위 칸에 ‘내일 14시 업체 전화’처럼 적으면 날짜와 시간까지 알아듣습니다. 기록에 쓴 체크리스트도 여기에 모입니다.')}</p>
                  </EmptyState>
                ) : tab === 'today' && counts.undated ? (
                  <EmptyState icon={CheckCheck} title={tr('오늘까지 날짜를 정한 할 일이 없습니다')}><p className={p.small}>{tr('날짜 없는 할 일 {undated}개는 ‘날짜 없음’에 있습니다.', { undated: counts.undated })}</p></EmptyState>
                ) : <EmptyState icon={CheckCheck} title={tr(NONE[tab].title)}>{NONE[tab].hint && <p className={p.small}>{tab === 'done' && !dates ? tr('날짜가 있는 할 일을 끝내면 여기에 남습니다.') : tr(NONE[tab].hint)}</p>}</EmptyState>}
                {over.length > 0 && <Bucket key={FINISHED} page={mid} group={{ key: FINISHED, label: tr('오늘 끝낸 일'), list: over }} all={all} limit={limit} more={() => setLimit(limit + PAGE)} />}</>}
              </Loaded>
            )}
          </Loaded>
        </div>
      </div>
      {chosen.length > 0 && <PickBar list={chosen} done={tab === 'done'} clear={clear} />}
    </Page>
  )
}
