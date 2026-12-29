import { type Msg, named, tr, trLater } from '../../../../shared/i18n'
import { Bell, CalendarOff, CalendarPlus2, SlidersHorizontal, TreePalm } from 'lucide-react'
import { useMemo, useState, type KeyboardEvent, type MouseEvent, type ReactElement } from 'react'
import { dayLabel } from '../../../../shared/day-names'
import { showTitle } from '../../../../shared/day-title'
import { joinLeave } from '../../../../shared/leave'
import { taskParts, toClock } from '../../../../shared/task-time'
import { spansOn } from '../../../../shared/span'
import { rowStart } from '../../../../shared/week'
import { api, type EntrySummary, type Reminder, type ScheduledTask } from '../../lib/api'
import { addDays, friendlyDate, localDate } from '../../lib/format'
import { useGoogleEvents } from '../../lib/google'
import { useCalendar, useEntries, useProjectMap, useReminders, useSettings, useTasks } from '../../lib/queries'
import { useUi } from '../../lib/store'
import { toast, toastError } from '../../lib/toast'
import { useWeeks } from '../../lib/weeks'
import { LEAVE_LABEL, leaveLabel, moveLeave, useDayLeave } from '../../lib/day-leave'
import { editSpan, moveSpan, newSpan, spanWhen, useSpans } from '../../lib/day-spans'
import { useDayMarks } from '../../lib/workdays'
import { IconButton, Menu, Segmented, type MenuItem } from '../../ui'
import { change, countLabel, createEntry, moveTask } from './actions'
import { setCalendarDate as setDate, useCalendarDate, type CalendarUnit } from './calendar-date'
import c from './CalendarPage.module.css'
import { DayOffEdit } from './DayOffEdit'
import { dayItems } from './day-items'
import { googleEvs, googleItems, GoogleRows } from './google'
import { LeaveButton, leaveItems } from './LeavePanel'
import { EntryRow, manageReminders, moveReminderTo, reminderItems, ReminderRow } from './rows'
import { EntryContext, useFieldMap } from './menu'
import { monthGrid, monthOf } from './model/dates'
import { bandKey, placed } from './model/lanes'
import { workWeek } from './model/plan'
import { NewButton } from './NewButton'
import { Failed, Page, Section } from './parts'
import s from './rows.module.css'
import { DayGrid, groupByDate, MonthNav, ScheduleWrap, type Ev } from './schedule'
import { SpanHost, spanItems, SpanRow } from './SpanBar'
import { TaskRow, taskItems, taskSpot } from './TaskRow'
import { WeekTable } from './WeekTable'

const UNITS: readonly { value: CalendarUnit; label: Msg }[] = [{ value: 'month', label: trLater('월') }, { value: 'week', label: trLater('주') }, { value: 'day', label: trLater('일@@달력 단위') }]
export function CalendarPage(): ReactElement {
  const saved = useSettings()['v5_calendar_mode']
  const { date, unit: picked } = useCalendarDate()
  const unit = picked ?? (saved === 'week' || saved === 'day' ? saved : 'month')
  const setUnit = (u: CalendarUnit): void => { useCalendarDate.setState({ unit: u }); void api.settings.set('v5_calendar_mode', u).catch(toastError) }
  return (
    <Page label={tr('달력')}>
      <MonthNav title date={date} onDate={setDate} unit={unit}>
        <LeaveButton key={date} date={date} onDate={setDate} />
        <ViewMenu />
        <Segmented label={tr('달력 단위')} value={unit} options={named(UNITS)} onChange={setUnit} />
        <NewButton date={date} more={[{ label: tr('여러 날 일정 넣기…'), icon: CalendarPlus2, onSelect: () => newSpan(date) }]} />
      </MonthNav>
      <SpanHost />
      {unit === 'month' ? <Month date={date} /> : (
        <div className={c.main}><ScheduleWrap><WeekTable key={unit} days={unit === 'week' ? workWeek(date) : [date]} onDate={setDate} onDay={(d) => { setDate(d); setUnit('day') }} /></ScheduleWrap></div>
      )}
    </Page>
  )
}
/** 달력에 보일 것. 설정의 ‘오늘과 달력’과 같은 값을 바꾼다 */
function ViewMenu(): ReactElement {
  const settings = useSettings()
  const { on, rule } = useWeeks()
  const put = (key: string, value: string) => (): void => void api.settings.set(key, value).catch(toastError)
  const items: MenuItem[] = [
    { label: tr('주차 보이기'), toggle: 'checkbox', checked: on, onSelect: put('v5_week_numbers', String(!on)) },
    { label: tr('쉬는 날 보이기'), toggle: 'checkbox', checked: settings['v5_holidays'] === 'true', onSelect: put('v5_holidays', String(settings['v5_holidays'] !== 'true')) },
    { separator: true },
    { heading: tr('한 주의 시작') },
    { label: tr('일요일'), toggle: 'radio', checked: rule.start === 0, onSelect: put('v5_week_start', 'sunday') },
    { label: tr('월요일'), toggle: 'radio', checked: rule.start === 1, onSelect: put('v5_week_start', 'monday') },
    { separator: true },
    { label: tr('1주차 기준 정하기…'), onSelect: () => useUi.getState().showDialog('settings', 'general/week') },
    { label: tr('회사 쉬는 날 정하기…'), onSelect: () => useUi.getState().showDialog('settings', 'general/daysoff') }
  ]
  return <Menu align="end" trigger={<IconButton icon={SlidersHorizontal} label={tr('달력에 보일 것')} />} items={items} />
}
/** 고른 날의 이름. 회사 쉬는 날로 바로 정한다 */
function DayHead({ date, edit, setEdit }: { date: string; edit: boolean; setEdit: (on: boolean) => void }): ReactElement {
  const mark = useDayMarks()(date)
  const leave = useDayLeave().days.find((d) => d.date === date)
  return (
    <>
      <header className={c.dayHead}>
        <h2>{friendlyDate(date)}</h2>
        {mark && <span data-off={mark.off} className="truncate" title={dayLabel(mark)}>{dayLabel(mark)}</span>}
        {leave && <span data-leave className="truncate" title={leaveLabel(leave)}>{leaveLabel(leave)}</span>}
        <Menu align="end" trigger={<IconButton icon={TreePalm} size="sm" label={leave ? tr('연차 고치기') : tr('연차 넣기')} />} items={() => leaveItems(date, leave)} />
        <IconButton icon={CalendarOff} size="sm" label={mark ? tr('쉬는 날 고치기') : tr('쉬는 날로 정하기')} aria-expanded={edit} onClick={() => setEdit(!edit)} />
      </header>
      {edit && <DayOffEdit className={c.dayEdit} from={date} plainDay focus onClose={() => setEdit(false)} />}
    </>
  )
}
/** 한 달을 날짜 칸으로 보고, 고른 날의 자세한 내용을 옆에 둔다 */
function Month({ date }: { date: string }): ReactElement {
  const { rule } = useWeeks()
  const month = monthOf(date)
  const days = useMemo(() => monthGrid(month, rule.start), [month, rule.start])
  const from = days[0]!
  const to = days.at(-1)!
  const projects = useProjectMap()
  const { map } = useFieldMap()
  const entriesQ = useEntries({ dateFrom: from, dateTo: to, sort: 'createdAt', ascending: true })
  const tasksQ = useTasks({ from, to, includeDone: true })
  const remindQ = useReminders({ includeDone: true })
  const book = useDayLeave()
  const spans = useSpans()
  const google = useGoogleEvents(from, to)
  const [edit, setEdit] = useState<string | null>(null)
  const today = localDate()

  const byEntry = useMemo(() => new Map((entriesQ.data ?? []).map((e) => [e.id, e])), [entriesQ.data])
  const byTask = useMemo(() => new Map((tasksQ.data ?? []).map((t) => [`t:${t.id}`, t])), [tasksQ.data])
  const byRemind = useMemo(() => new Map((remindQ.data ?? []).map((r) => [`r:${r.id}`, r])), [remindQ.data])
  const byLeave = useMemo(() => new Map(book.days.map((d) => [`l:${d.date}`, d])), [book])
  const joins = useMemo(() => joinLeave(book.days), [book])
  const bySpan = useMemo(() => new Map(spans.map((x) => [x.id, x])), [spans])
  const events = useMemo(() => {
    const now = new Date().toISOString()
    const list: Ev[] = []
    for (const [key, r] of byRemind) {
      const d = new Date(r.remindAt)
      const day = localDate(d)
      if (day >= from && day <= to) list.push({ key, kind: 'reminder', date: day, title: r.title, time: `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`, done: r.isDone, late: !r.isDone && r.remindAt < now })
    }
    for (const [key, t] of byTask) {
      const { name, start } = taskParts(t.text)
      list.push({ key, kind: 'task', date: t.dueDate, title: name, time: start === null ? undefined : toClock(start), done: t.isDone, late: !t.isDone && t.dueDate < today, color: projects.get(t.projectId ?? '')?.color })
    }
    for (const e of byEntry.values()) list.push({ key: `e:${e.id}`, kind: 'entry', date: e.entryDate, title: e.title, time: e.startTime ?? undefined, icon: e.icon, color: e.projectId ? projects.get(e.projectId)?.color : undefined, entryId: e.id })
    for (const [key, d] of byLeave) if (d.date >= from && d.date <= to) {
      const j = joins.get(d.date)
      list.push({
        key, kind: 'leave', date: d.date, title: tr(LEAVE_LABEL[d.kind]), sub: d.memo, part: d.kind,
        join: j && { prev: j.prev, next: j.next, quiet: j.same && rowStart(d.date, rule.start) !== d.date }
      })
    }
    for (let i = 0; i < days.length; i += 7) {
      for (const [d, row] of placed(days.slice(i, i + 7), spans, (x) => byLeave.has(`l:${x}`))) {
        for (const { span: x, lane } of row) {
          list.push({
            key: bandKey(x, d), kind: 'span', date: d, title: x.title, sub: x.memo, when: spanWhen(x), color: x.color, until: x.to, band: { id: x.id, lane },
            join: { prev: x.from < d, next: d < x.to, quiet: false }
          })
        }
      }
    }
    list.push(...googleEvs(google, from, to))
    // 연차, 여러 날 일정, 시간을 정한 것의 차례로 앞에 둔다
    const at = (ev: Ev): string => (ev.kind === 'leave' ? '' : ev.band ? ` ${String(ev.band.lane).padStart(3, '0')}` : ev.time ? ev.time.padStart(5, '0') : '~')
    list.sort((a, b) => (at(a) < at(b) ? -1 : at(a) > at(b) ? 1 : 0))
    return groupByDate(list)
  }, [byEntry, byTask, byRemind, byLeave, joins, spans, google, days, rule.start, projects, from, to, today])

  const onOpen = (ev: Ev, e: MouseEvent | KeyboardEvent): void => {
    if (ev.band) {
      editSpan(bySpan.get(ev.band.id)!)
      return
    }
    const task = ev.kind === 'task' ? byTask.get(ev.key) : undefined
    const id = task?.entryId ?? (ev.kind === 'entry' ? ev.entryId : byRemind.get(ev.key)?.entryId)
    const tab = e.metaKey || e.ctrlKey
    if (id) useUi.getState().openEntry(id, { newTab: tab, background: tab, spot: task && taskSpot(task) })
    else setDate(ev.date)
  }
  const onMove = (ev: Ev, d: string): void => {
    if (ev.band) moveSpan(bySpan.get(ev.band.id)!, Math.round((Date.parse(d) - Date.parse(ev.date)) / 86_400_000))
    else if (ev.kind === 'entry') {
      const e = byEntry.get(ev.entryId!)
      if (e) void change([e], () => ({ patch: { entryDate: d } }), { message: tr('{countLabel}을 {friendlyDate}로 옮겼습니다.', { countLabel: countLabel([e]), friendlyDate: friendlyDate(d) }) })
    } else if (ev.kind === 'task') void moveTask(byTask.get(ev.key)!, d)
    else if (ev.kind === 'leave') void moveLeave(byLeave.get(ev.key)!, d, friendlyDate(d))
    else void moveReminderTo(byRemind.get(ev.key)!, d)
  }
  /** 항목의 우클릭 메뉴. 기록은 EntryContext가 한다 */
  const evItems = (ev: Ev): MenuItem[] => {
    if (ev.band) return spanItems(bySpan.get(ev.band.id)!, ev.date)
    if (ev.google) return googleItems(ev.google, ev.date)
    if (ev.kind === 'task') return taskItems(byTask.get(ev.key)!)
    if (ev.kind === 'reminder') return reminderItems(byRemind.get(ev.key)!)
    return leaveItems(ev.date, byLeave.get(ev.key))
  }
  const failed = [entriesQ, tasksQ, remindQ].find((q) => q.isError && !q.data)
  const day = events.get(date) ?? []
  const pick = <T,>(kind: Ev['kind'], m: ReadonlyMap<string, T>): T[] => day.filter((e) => e.kind === kind).map((e) => m.get(kind === 'entry' ? e.entryId! : e.key)!)
  const dayEntries: EntrySummary[] = pick('entry', byEntry)
  // 끝낸 일은 남은 일 아래에 둔다
  const dayTasks: ScheduledTask[] = pick('task', byTask).sort((x, y) => Number(x.isDone) - Number(y.isDone))
  const dayReminders: Reminder[] = pick('reminder', byRemind)
  if (failed) return <Failed failed={tr('달력을 불러오지 못했습니다')} error={failed.error} retry={() => { void entriesQ.refetch(); void tasksQ.refetch(); void remindQ.refetch() }} />
  return (
    <EntryContext map={map} find={(id) => { const e = byEntry.get(id); return e ? [e] : null }}>
      <div className={c.split}>
        <div className={c.main}>
          <ScheduleWrap>
            <DayGrid date={date} onDate={setDate} events={events} onOpen={onOpen} onMove={onMove} evItems={evItems} dayItems={(d) => dayItems(d, byLeave.get(`l:${d}`), () => { setDate(d); setEdit(d) })} picked={date} onPick={setDate} onAdd={(d, title) => void createEntry({ entryDate: d, title }, [], false)} />
          </ScheduleWrap>
        </div>
        <aside className={c.detail} aria-label={tr('{date} 상세', { date: friendlyDate(date) })}>
          <DayHead key={date} date={date} edit={edit === date} setEdit={(on) => setEdit(on ? date : null)} />
          {!day.length && <p className={s.none}>{tr('이 날의 기록과 할 일이 없습니다.')}</p>}
          {day.some((x) => x.band) && <Section title={tr('일정')}>{spansOn(spans, date).map((x) => <SpanRow key={x.id} span={x} date={date} />)}</Section>}
          {day.some((x) => x.google) && <Section title={tr('구글 달력')}><GoogleRows events={google} date={date} /></Section>}
          {!!dayEntries.length && <Section title={tr('기록')} count={dayEntries.length}>{dayEntries.map((e) => <EntryRow key={e.id} entry={e} project={e.projectId ? projects.get(e.projectId) : undefined} meta={e.startTime ?? undefined} />)}</Section>}
          {!!dayTasks.length && <Section title={tr('할 일')} count={dayTasks.length}>{dayTasks.map((t) => <TaskRow key={t.id} task={t} stack hideDate={date} />)}</Section>}
          {!!dayReminders.length && <Section title={tr('알림')} count={dayReminders.length} actions={<IconButton icon={Bell} size="sm" label={tr('알림 관리')} onClick={manageReminders} />}>{dayReminders.map((r) => <ReminderRow key={r.id} reminder={r} />)}</Section>}
        </aside>
      </div>
    </EntryContext>
  )
}
