/** 오늘 화면. 일지형은 오늘 일지를 바로 쓰고, 계획표형은 할 일을 시간표에 놓는다 */
import { lang, listed, named, tr, trLater } from '../../../../shared/i18n'
import { Check, ChevronLeft, ChevronRight, FileText, Maximize2, NotebookPen, Pin } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, type CSSProperties, type KeyboardEvent, type ReactElement, type RefObject } from 'react'
import { dayLabel } from '../../../../shared/day-names'
import { weekOf } from '../../../../shared/week'
import { taskParts } from '../../../../shared/task-time'
import { api, type EntrySummary, type Project } from '../../lib/api'
import { addDays, friendlyDate, parseDate, shortWhen, weekday } from '../../lib/format'
import { useCalendar, useCarryList, useEntries, useEntry, useProjectMap, useReminders, useSettings, useTasks } from '../../lib/queries'
import { runCommand } from '../../lib/shortcuts'
import { useUi } from '../../lib/store'
import { toastError } from '../../lib/toast'
import { useWeeks, weekText } from '../../lib/weeks'
import { useDayMarks } from '../../lib/workdays'
import { Button, Dot, Flip, Gem, IconButton, Segmented, useTurn } from '../../ui'
import { editorIn, EntryEditor, flushEditors } from '../editor'
import { HomeStrip } from '../tools'
import { AddTask } from './AddTask'
import { useHeldRows } from './held'
import { openWeek } from './calendar-date'
import { showHomeDate, useHomeDate, useNow } from './home-date'
import s from './home.module.css'
import { EntryContext, useFieldMap } from './menu'
import { NewButton } from './NewButton'
import { EntryTitle, Failed, Page, previewOf } from './parts'
import p from './parts.module.css'
import { onRowKey, ReminderRow } from './rows'
import r from './rows.module.css'
import { DayTitle, Finished, Schedule, useDone, useSchedule } from './day'
import { longDay } from './model/dates'
import { fromSaved, progress, type ListTask } from './model/task-order'
import { TaskList } from './TaskList'
import { TaskRow } from './TaskRow'
import { showTasks } from './page-view'
import { Timetable } from './Timetable'

const LAYOUTS = [{ value: 'journal', label: trLater('일지') }, { value: 'plan', label: trLater('계획표') }] as const
const openTasks = (): void => showTasks()
const waiting = (t: ListTask): boolean => taskParts(t.text).person !== null

export function HomePage(): ReactElement {
  const { today, minutes } = useNow()
  const date = useHomeDate((x) => x.date) ?? today
  const layout = useSettings()['v5_home_layout'] === 'plan' ? 'plan' : 'journal'
  const isToday = date === today
  const day = useDay(date, today)
  const weeks = useWeeks()
  const week = weeks.on ? weekOf(date, weeks.rule, 1) : null
  return (
    <Page label={tr('오늘')}>
      <div className={p.scroll} style={{ paddingTop: 0 }}>
        <div className={s.wrap}>
          <header className={s.title}>
            <DayTitle title={longDay(date, today)} {...progress(day.list, day.done)} events={day.events.length}>
              <span className={s.move}>
                <IconButton icon={ChevronLeft} size="sm" label={tr('이전 주')} onClick={() => showHomeDate(addDays(date, -7))} />
                {week && <button type="button" className={s.weekNo} title={tr('{week}, 주 보기로 가기', { week: weekText(week) })} onClick={() => openWeek(week.monday)}>{tr('{week}주차', { week: week.week })}</button>}
                <IconButton icon={ChevronRight} size="sm" label={tr('다음 주')} onClick={() => showHomeDate(addDays(date, 7))} />
                {!isToday && <Button size="sm" variant="ghost" onClick={() => showHomeDate(null)}>{tr('오늘로')}</Button>}
              </span>
            </DayTitle>
            <span style={{ flex: 1 }} />
            <Segmented label={tr('오늘 화면의 배치')} value={layout} options={named(LAYOUTS)} onChange={(v) => void api.settings.set('v5_home_layout', v).catch(toastError)} />
            {layout === 'plan' && <Button variant="ghost" icon={NotebookPen} onClick={() => void openJournal(date)} aria-label={isToday ? tr('오늘 일지') : tr('일지')}><span className={s.wide}>{isToday ? tr('오늘 일지') : tr('일지')}</span></Button>}
            <NewButton date={isToday ? undefined : date} />
          </header>
          <WeekStrip date={date} today={today} />
          <div className={s.tools}><HomeStrip /></div>
          {layout === 'plan' ? <Plan date={date} today={today} now={isToday ? minutes : null} day={day} /> : <Journal date={date} today={today} now={isToday ? minutes : null} day={day} />}
        </div>
      </div>
    </Page>
  )
}
async function openJournal(date: string): Promise<void> {
  try {
    await flushEditors()
    const e = await api.entries.journal(date, true)
    if (e) useUi.getState().openEntry(e.id)
  } catch (e) {
    toastError(e)
  }
}

/** 월요일부터 이레. 날짜를 누르면 그날의 일지와 할 일을 본다 */
function WeekStrip({ date, today }: { date: string; today: string }): ReactElement {
  const start = addDays(date, -((parseDate(date).getDay() + 6) % 7))
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i))
  const { data } = useCalendar(start, days[6]!)
  const projects = useProjectMap()
  const markOf = useDayMarks()
  const box = useRef<HTMLDivElement>(null)
  const byDay = new Map((data ?? []).map((x) => [x.date, x]))
  const onKey = (e: KeyboardEvent): void => {
    const n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]
    if (!n || e.altKey || e.metaKey || e.ctrlKey) return
    e.preventDefault()
    showHomeDate(addDays(date, n))
    requestAnimationFrame(() => box.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus())
  }
  return (
    // biome-ignore lint/a11y/useSemanticElements: 날짜 단추 묶음이다
    <div ref={box} className={s.week} role="group" aria-label={tr('이번 주')} onKeyDown={onKey}>
      {days.map((d) => {
        const x = byDay.get(d)
        const mark = markOf(d)
        const facts = [mark && dayLabel(mark), x?.entryCount && tr('기록 {n}', { n: x.entryCount }), x?.taskCount && tr('할 일 {n}', { n: x.taskCount })].filter((x) => !!x).map(String)
        return (
          <button
            key={d} type="button" data-off={!!mark?.off || parseDate(d).getDay() === 0} data-today={d === today} aria-pressed={d === date} aria-current={d === today ? 'date' : undefined} tabIndex={d === date ? 0 : -1}
            aria-label={listed([friendlyDate(d), ...facts])} title={facts.join(' · ') || undefined} onClick={() => showHomeDate(d)}
          >
            {!!x?.titles.length && <span className={s.marks} aria-hidden="true">{x.titles.map((t) => <i key={t.id} style={{ '--c': projects.get(t.projectId ?? '')?.color } as CSSProperties} />)}</span>}
            <span>{weekday(d)}</span><strong>{Number(d.slice(8))}</strong><small className="truncate">{facts.map((x, i) => (i === 0 && mark && lang() !== 'ko' ? x : x.replaceAll(' ', '\u00a0'))).join(' · ')}</small>
          </button>
        )
      })}
    </div>
  )
}

function Head({ title, count, action }: { title: string; count?: number; action?: { label: string; run: () => void; icon?: boolean } }): ReactElement {
  return (
    <div className={s.head}>
      <h2>{title}</h2>
      {!!count && <span className={s.count}>{count}</span>}
      <span style={{ flex: 1 }} />
      {action && <button type="button" className={s.act} onClick={action.run}>{action.icon && <Maximize2 size={13} />}{action.label}</button>}
    </div>
  )
}

// ── 일지형 ──
function Journal({ date, today, now, day }: { date: string; today: string; now: number | null; day: Day }): ReactElement {
  const box = useRef<HTMLDivElement>(null)
  useTurn(box, date)
  return (
    <div className={s.two} data-layout="journal" ref={box}>
      <div>
        <JournalBox key={date} date={date} today={today} />
        <Recent today={today} />
      </div>
      <div>
        <Schedule items={day.events} now={now} title={date === today ? tr('오늘 일정') : tr('일정')} />
        <DayTasks key={date} date={date} today={today} page={box} day={day} />
        <Ahead date={date} today={today} page={box} />
        <Reminders />
        <Pinned />
      </div>
    </div>
  )
}
function JournalBox({ date, today }: { date: string; today: string }): ReactElement {
  const write = useHomeDate((x) => x.write)
  const reading = useUi((x) => x.readingMode)
  const { data: found, isError, refetch } = useQuery({ queryKey: ['entries', 'journal', date], queryFn: async () => (await api.entries.journal(date))?.id ?? null })
  const { data: entry } = useEntry(found)
  const box = useRef<HTMLDivElement>(null)
  const start = (): void => useHomeDate.setState({ write: 1 })
  // 쓰기를 시작할 때: 일지가 없으면 만들고, 있으면 글 끝에서 이어 쓴다
  // biome-ignore lint/correctness/useExhaustiveDependencies: 쓰기를 시작한 때에만 움직인다
  useEffect(() => {
    if (!write || found === undefined) return
    if (found === null)
      return void api.entries.journal(date, true).then(() => refetch()).catch((e) => {
        useHomeDate.setState({ write: 0 })
        toastError(e)
      })
    let tries = 40
    // 그 사이에 사용자가 본문을 누르면 누른 자리에 커서를 둔다
    const press = (e: PointerEvent): void => {
      if (!box.current?.contains(e.target as Node)) return
      stop()
      useHomeDate.setState({ write: 0 })
    }
    const stop = (): void => {
      clearInterval(t)
      window.removeEventListener('pointerdown', press, true)
    }
    window.addEventListener('pointerdown', press, true)
    const t = setInterval(() => {
      const el = box.current?.querySelector<HTMLElement>('[contenteditable="true"].ProseMirror, .cm-content')
      if (!el && --tries) return
      stop()
      useHomeDate.setState({ write: 0 })
      if (el) editorIn(box.current!)?.writeOn()
    }, 25)
    return stop
  }, [write, found])
  const name = date === today ? tr('오늘 일지') : tr('일지')
  return (
    <section aria-label={name}>
      <Head title={name} action={found ? { label: tr('크게 열기'), icon: true, run: () => void openJournal(date) } : undefined} />
      {isError ? <Failed failed={tr('일지를 불러오지 못했습니다')} error={null} retry={() => void refetch()} /> : found === null ? (
        <button type="button" className={s.empty} onClick={start}>
          <strong>{date === today ? tr('오늘 있었던 일을 적어 보세요') : tr('{date} 일지가 없습니다', { date: friendlyDate(date) })}</strong>
          <span>{date > today ? tr('미리 적어 둘 수 있습니다.') : tr('눌러서 바로 씁니다. 자동으로 저장됩니다.')}</span>
          <Gem icon={NotebookPen} />
        </button>
      ) : (
        <div ref={box} className={s.box} data-body>{entry && <EntryEditor key={entry.id} entryId={entry.id} readOnly={entry.isLocked || reading} />}</div>
      )}
    </section>
  )
}

function Recent({ today }: { today: string }): ReactElement | null {
  const projects = useProjectMap()
  const { map } = useFieldMap()
  const { data, isError, error, refetch } = useEntries({ sort: 'updatedAt', limit: 12 })
  const { data: journal } = useQuery({ queryKey: ['entries', 'journal', today], queryFn: async () => (await api.entries.journal(today))?.id ?? null })
  // 바로 위에서 쓰고 있는 오늘 일지는 빼고 보인다
  const list = useMemo(() => (data ?? []).filter((e) => e.id !== journal).slice(0, 6), [data, journal])
  if (isError && !data) return <Failed failed={tr('기록을 불러오지 못했습니다')} error={error} retry={() => void refetch()} />
  if (!list.length) return null
  const project = (e: EntrySummary): Project | undefined => (e.projectId ? projects.get(e.projectId) : undefined)
  return (
    <EntryContext map={map} find={(id) => { const e = list.find((x) => x.id === id); return e ? [e] : null }}>
      <section className={s.section} data-flip="recent" aria-label={tr('최근 기록')}>
        <Head title={tr('최근 기록')} action={{ label: tr('모두 보기'), run: () => useUi.getState().open({ type: 'collection', scope: 'all' }) }} />
        {list.map((e) => (
          <button key={e.id} type="button" className={s.recent} data-entry-id={e.id} data-long={shortWhen(e.updatedAt).length > 8 || undefined} onKeyDown={onRowKey} onClick={(x) => useUi.getState().openEntry(e.id, x.metaKey || x.ctrlKey ? { newTab: true, background: true } : undefined)}>
            <EntryTitle entry={e} icon={!!e.icon} />
            <span className={s.project}>{project(e) && <><Dot color={project(e)!.color} /><span className="truncate">{project(e)!.name}</span></>}</span>
            <time>{shortWhen(e.updatedAt)}</time>
            {previewOf(e) && <p className="truncate">{previewOf(e)}</p>}
          </button>
        ))}
      </section>
    </EntryContext>
  )
}

// ── 할 일 ──
const MAX = 10
interface Day { list: readonly ListTask[]; done: readonly ListTask[]; events: ReturnType<typeof useSchedule>; ready: boolean }
/** 그날 할 일과 끝낸 일, 일정. 오늘이면 밀린 일도 함께 보인다 */
function useDay(date: string, today: string): Day {
  const { data } = useTasks(date === today ? { to: today } : { from: date, to: date })
  const list = useMemo(() => [...(data ?? [])].sort((a, b) => (a.dueDate === b.dueDate ? (taskParts(a.text).start ?? 1441) - (taskParts(b.text).start ?? 1441) : a.dueDate < b.dueDate ? -1 : 1)).map(fromSaved), [data])
  const held = useHeldRows(list)
  return { list: held, done: useDone(date, held), events: useSchedule(date), ready: !!data }
}
function DayTasks({ date, today, page, day }: { date: string; today: string; page: RefObject<HTMLElement | null>; day: Day }): ReactElement {
  const { list, done, ready } = day
  // 끝낸 일로 내려가는 줄까지 한 번에 옮기려고 두 목록이 함께 바뀐 때를 본다
  const sig = useMemo(() => [list, done], [list, done])
  const mine = list.filter((t) => !waiting(t))
  const left = mine.filter(undone).length
  return (
    <section aria-label={tr('할 일')}>
      <Flip of={page} sig={sig} />
      <Head title={date === today ? tr('오늘 할 일') : tr('할 일')} count={left} action={{ label: tr('모두 보기'), run: openTasks }} />
      <AddTask date={date} />
      <DayList list={mine.slice(0, MAX)} all={list} date={date} />
      {ready && !mine.length && <None date={date} today={today} good={!!done.length}>{date !== today ? tr('이날 할 일이 없습니다.') : done.length ? tr('오늘까지 할 일을 모두 마쳤습니다.') : tr('오늘까지 정한 할 일이 없습니다.')}</None>}
      {mine.length > MAX && <Button size="sm" variant="ghost" onClick={openTasks}>{tr('{n}개 더', { n: mine.length - MAX })}</Button>}
      {date === today && <Left today={today} />}
      <Finished list={done} />
      <Waiting list={list.filter(waiting)} all={list} date={date} />
    </section>
  )
}
const undone = (t: ListTask): boolean => !t.isDone && !t.ending
const DayList = ({ list, all, date }: { list: readonly ListTask[]; all: readonly ListTask[]; date: string }): ReactElement =>
  <TaskList list={list} all={all} row={(t, tools) => <TaskRow key={t.id} task={t.saved!} stack hideDate={date} tools={tools} ending={t.ending} />} />
/** 남에게 맡긴 일은 내가 할 일과 섞지 않는다 */
function Waiting({ list, all, date }: { list: readonly ListTask[]; all: readonly ListTask[]; date: string }): ReactElement | null {
  if (!list.length) return null
  return (
    <section className={s.section} data-flip="waiting" aria-label={tr('기다리는 일')}>
      <Head title={tr('기다리는 일')} count={list.filter(undone).length} action={{ label: tr('모두 보기'), run: () => showTasks({ tab: 'waiting' }) }} />
      <DayList list={list.slice(0, MAX)} all={all} date={date} />
    </section>
  )
}
/** 목록이 비었을 때의 말. 오늘 기록에 날짜 없이 적은 할 일이 남아 있으면 다 끝냈다고 하지 않는다 */
function None({ date, today, good, children }: { date: string; today: string; good?: boolean; children: string }): ReactElement | null {
  const { data, isPending } = useCarryList(today, date === today)
  if (date === today && isPending) return null
  const n = date === today ? (data?.undatedToday ?? 0) : 0
  return n ? <button type="button" className={s.left} onClick={() => showTasks({ tab: 'undated' })}>{tr('오늘 기록에 날짜 없이 적은 할 일 {n}개', { n })}</button> : <p className={r.none}>{good && <Gem icon={Check} size="sm" tone="good" />}{children}</p>
}
/** 날짜 없이 지난 기록에 남은 할 일 */
function Left({ today }: { today: string }): ReactElement | null {
  const { data } = useCarryList(today)
  const n = data?.tasks.filter((t) => !t.dueDate).length ?? 0
  return n ? <button type="button" className={s.left} onClick={() => runCommand('carry_over')}>{tr('지난 기록에 날짜 없이 남은 할 일 {n}개 가져오기', { n })}</button> : null
}
function Ahead({ date, today, page }: { date: string; today: string; page: RefObject<HTMLElement | null> }): ReactElement | null {
  const { data } = useTasks({ from: addDays(today, 1), to: addDays(today, 7) })
  const list = useHeldRows(useMemo(() => (data ?? []).map(fromSaved), [data]))
  if (date !== today || !list.length) return null
  return (
    <section className={s.section} data-flip="ahead" aria-label={tr('다가오는 일')}>
      <Flip of={page} sig={list} />
      <Head title={tr('다가오는 일')} count={list.filter(undone).length} />
      {list.slice(0, 5).map((t) => <TaskRow key={t.id} task={t.saved!} stack ending={t.ending} />)}
      {list.length > 5 && <Button size="sm" variant="ghost" onClick={openTasks}>{tr('{n}개 더', { n: list.length - 5 })}</Button>}
    </section>
  )
}
function Reminders(): ReactElement | null {
  const { data = [] } = useReminders()
  if (!data.length) return null
  return (
    <section className={s.section} data-flip="reminders" aria-label={tr('알림')}>
      <Head title={tr('알림')} count={data.length} action={{ label: tr('관리'), run: () => runCommand('reminders') }} />
      {data.slice(0, 5).map((x) => <ReminderRow key={x.id} reminder={x} />)}
    </section>
  )
}
function Pinned(): ReactElement | null {
  const { data = [] } = useEntries({ pinned: true, sort: 'updatedAt' })
  if (!data.length) return null
  return (
    <section className={s.section} data-flip="pinned" aria-label={tr('고정@@상태')}>
      <Head title={tr('고정@@상태')} />
      {data.slice(0, 10).map((e) => (
        <button key={e.id} type="button" className={r.row} data-entry-id={e.id} onClick={() => useUi.getState().openEntry(e.id)}>
          {e.icon ? null : <FileText size={15} style={{ color: 'var(--text-3)', flex: 'none' }} />}<span className={r.grow}><EntryTitle entry={e} icon={!!e.icon} /></span><Pin size={12} style={{ color: 'var(--text-3)' }} />
        </button>
      ))}
    </section>
  )
}

// ── 계획표형 ──
function Plan({ date, today, now, day }: { date: string; today: string; now: number | null; day: Day }): ReactElement {
  const { list, done, ready } = day
  // 오늘 시간표에 이미 놓인 일은 빼고, 밀린 일은 시간이 있어도 다시 정하게 둔다
  const free = list.filter((t) => t.dueDate !== date || taskParts(t.text).start === null)
  const mine = free.filter((t) => !waiting(t))
  const box = useRef<HTMLDivElement>(null)
  useTurn(box, date)
  return (
    <div className={s.two} data-layout="plan" ref={box}>
      <Flip key={date} of={box} sig={list} />
      <div>
        <section aria-label={tr('시간을 정하지 않은 일')}>
          <Head title={tr('시간을 정하지 않은 일')} count={mine.filter(undone).length} action={{ label: tr('모두 보기'), run: openTasks }} />
          <AddTask date={date} />
          {!!mine.length && <p className={s.hint}>{tr('시간표로 끌면 시간이 정해집니다.')}</p>}
          <DayList list={mine} all={list} date={date} />
          {ready && !mine.length && <None date={date} today={today}>{list.length ? tr('모두 시간을 정했습니다.') : tr('할 일이 없습니다.')}</None>}
          {date === today && <Left today={today} />}
          <Finished list={done} />
        </section>
        <Waiting list={free.filter(waiting)} all={list} date={date} />
        <Ahead date={date} today={today} page={box} />
      </div>
      <div><Timetable key={date} date={date} now={now} /></div>
    </div>
  )
}
