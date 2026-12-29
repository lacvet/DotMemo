/** 할 일 한 줄과 그 메뉴. 할 일 화면, 오늘 화면, 달력, 시간표가 함께 쓴다 */
import { lang, tr } from '../../../../shared/i18n'
import { CalendarDays, Check, Copy, GripVertical, ListChecks, Repeat, RotateCcw } from 'lucide-react'
import type { HTMLAttributes, KeyboardEvent, MouseEvent, ReactElement } from 'react'
import { showTitle, titleDate } from '../../../../shared/day-title'
import type { Spot } from '../../../../shared/spot'
import { readableTask, repeatLabel } from '../../../../shared/task-repeat'
import { personLabel, taskParts, toClock } from '../../../../shared/task-time'
import type { OpenTask, ScheduledTask, TaskRef } from '../../lib/api'
import { addDays, cx, dateWithin, localDate, shortDate, splitOtherDates } from '../../lib/format'
import { projectsById, useProjects } from '../../lib/queries'
import { findMarks, projectLabel, stripMarks } from '../../../../shared/project-line'
import { useUi } from '../../lib/store'
import { Dot, IconButton, Menu, type MenuItem } from '../../ui'
import { assignTasks, moveTask, projectTasks, timeTask, toggleTask } from './actions'
import { hold, passFocus, release } from './held'
import { copyWords, itemMenu, openItems } from './item-menu'
import { lineProjectItem, type Placed } from './line-project'
import { nextMonday } from './model/query'
import { fromSaved } from './model/task-order'
import { askDate, Checkbox } from './parts'
import s from './rows.module.css'
import { askPerson, askTaskTime } from './TaskTime'

/** 기록을 열 때 이 할 일의 줄로 간다 */
export const taskSpot = (t: { text: string; dueDate: string | null }): Spot => ({ kind: 'task', text: t.text, dueDate: t.dueDate })
export function dateMenu(pick: (date: string) => unknown, initial?: string): MenuItem[] {
  const today = localDate()
  return [
    { label: tr('오늘'), onSelect: () => void pick(today) },
    { label: tr('내일'), onSelect: () => void pick(addDays(today, 1)) },
    { label: tr('다음 월요일'), onSelect: () => void pick(nextMonday(today)) },
    { separator: true },
    { label: tr('날짜 선택…'), onSelect: () => void askDate(tr('할 일 날짜'), initial ?? today).then((d) => { if (d) void pick(d) }) }
  ]
}
export const taskDateMenu = (t: ScheduledTask): MenuItem[] => dateMenu((d) => moveTask(t, d), t.dueDate)
/** 맡긴 사람을 정하는 메뉴 */
export function personMenu(t: TaskRef): MenuItem[] {
  const { name, person } = taskParts(t.text)
  const set = (p: string | null): void => void assignTasks([t], p)
  return [
    { label: person ? tr('맡긴 사람 바꾸기…') : tr('맡긴 사람 정하기…'), onSelect: () => askPerson({ name, person, save: set }) },
    ...(person ? [{ label: tr('맡긴 사람 빼기'), onSelect: () => set(null) }] : [])
  ]
}
/** 줄의 ‘프로젝트’ 하위 메뉴 */
export const projectItem = (t: Placed): MenuItem => lineProjectItem(t, (p) => void projectTasks([t], p))
/** 날짜와 시간이 있는 줄의 시간 메뉴 */
export const timeMenu = (text: string, ask: () => void, clear: () => unknown): MenuItem[] => (taskParts(text).start === null
  ? [{ label: tr('시간 정하기…'), onSelect: ask }]
  : [{ label: tr('시간 바꾸기…'), onSelect: ask }, { label: tr('시간 빼기'), onSelect: () => void clear() }])
/** 날짜와 시간을 바꾸는 메뉴. 할 일 줄과 시간표가 함께 쓴다 */
export const taskMenu = (t: ScheduledTask): MenuItem[] => [
  ...taskDateMenu(t),
  { separator: true },
  ...timeMenu(t.text, () => askTaskTime(t), () => timeTask(t, null)),
  ...personMenu({ entryId: t.entryId, line: 0, text: t.text, dueDate: t.dueDate, done: t.isDone }),
  projectItem({ entryId: t.entryId, line: 0, text: t.text, dueDate: t.dueDate, done: t.isDone, projectId: t.projectId, entryProjectId: t.entryProjectId })
]

/** 여러 개 고르기와 순서 바꾸기. TaskList가 만든다 */
export interface RowTools {
  /** 고를 수 있는 목록에만 있다 */
  pick?: { on: boolean; toggle: (range: boolean) => void }
  /** Alt+위아래로 한 칸 옮긴다 */
  onStep?: (by: 1 | -1) => void
  drag: Pick<HTMLAttributes<HTMLElement>, 'draggable' | 'onDragStart' | 'onDragEnd' | 'onDragOver' | 'onDragLeave' | 'onDrop'>
  drop?: 'before' | 'after'
}
interface RowProps {
  id: string
  task: Pick<OpenTask, 'entryId' | 'entryTitle' | 'text' | 'dueDate' | 'projectId'>
  done?: boolean
  date?: string | null
  late?: boolean
  onCheck: (on: boolean) => unknown
  /** 날짜를 고치는 메뉴. 없으면 날짜 단추를 두지 않는다 */
  menu?: { label: string; items: () => MenuItem[] }
  /** 이름 아래에 출처와 날짜를 적는다 (좁은 칸) */
  stack?: boolean
  tools?: RowTools
}
const lineItems = (t: RowProps['task'], done: boolean, check: () => void, change: MenuItem[], pick?: RowTools['pick']): MenuItem[] => [
  { label: done ? tr('완료 취소') : tr('완료'), icon: done ? RotateCcw : Check, onSelect: check },
  ...(pick ? [{ label: pick.on ? tr('고르기 풀기') : tr('고르기'), icon: ListChecks, onSelect: () => pick.toggle(false) }] : []),
  ...(change.length ? [{ separator: true } as const, ...change] : []),
  { separator: true },
  ...openItems(t.entryId, taskSpot(t)),
  { label: tr('글 복사'), icon: Copy, onSelect: () => void copyWords(taskParts(t.text).name) }
]
/** 줄이 아닌 곳(달력의 칸)에서 여는 할 일의 우클릭 메뉴 */
export const taskItems = (t: ScheduledTask): MenuItem[] => lineItems(t, t.isDone, () => void toggleTask(t, !t.isDone), taskMenu(t))
export function Row({ id, task: t, done = false, date, late, onCheck, menu, stack, tools }: RowProps): ReactElement {
  const open = (): void => useUi.getState().openEntry(t.entryId, { spot: taskSpot(t) })
  const { data: projects } = useProjects()
  const project = projectsById(projects).get(t.projectId ?? '')
  // 같은 이름이 있으면 `상위 / 이름`
  const label = project ? projectLabel(project, projects!) : ''
  const other = splitOtherDates(t.text)
  const { name, person, ...parts } = taskParts(other.text)
  const rule = repeatLabel(parts)
  const pick = tools?.pick
  const onKeyDown = (e: KeyboardEvent): void => {
    const by = { ArrowUp: -1, ArrowDown: 1 }[e.key] as 1 | -1 | undefined
    if (!by || !e.altKey || !tools?.onStep) return
    e.preventDefault()
    tools.onStep(by)
  }
  // 본문을 여는 단추를 포함해 줄 어디서나 Ctrl(⌘)이나 Shift를 누르고 누르면 고른다
  const onClick = (e: MouseEvent): void => {
    if (!pick || !(e.metaKey || e.ctrlKey || e.shiftKey)) return
    e.preventDefault()
    e.stopPropagation()
    pick.toggle(e.shiftKey)
  }
  const items = (): MenuItem[] => lineItems(t, done, () => void onCheck(!done), menu?.items() ?? [], pick)
  const from = titleDate(t.entryTitle ?? '') === localDate() ? tr('오늘 일지') : showTitle(t.entryTitle)
  const source = <button type="button" className={cx(s.source, 'truncate')} title={tr('‘{name}’ 열기', { name: from })} onClick={open}>{from}</button>
  // 날짜가 있으면 날짜 글자가, 없으면 달력 아이콘이 메뉴를 연다
  const when = menu && (
    <Menu
      align="end" items={menu.items}
      trigger={date ? <button type="button" className={cx(s.when, late && s.late)} aria-label={tr('{label}, 지금 {date}', { label: menu.label, date })} title={menu.label}>{date}</button> : <IconButton icon={CalendarDays} size="sm" label={menu.label} className={s.dateButton} />}
    />
  )
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: 끌기와 고르기용. 키보드로는 메뉴, 고르기 단추, Alt+화살표로 할 수 있다
    <div className={cx(s.row, s.task)} data-task={id} data-flip={id} data-stack={stack} data-on={pick?.on} data-drop={tools?.drop} {...tools?.drag} {...itemMenu(items)} onClickCapture={onClick}>
      {pick && <button type="button" className={s.grip} aria-pressed={pick.on} aria-label={tr('{name} 고르기', { name })} title={tr('누르면 고르고, 끌면 순서를 바꿉니다')} onClick={(e) => { if (!(e.metaKey || e.ctrlKey || e.shiftKey)) pick.toggle(false) }} onKeyDown={onKeyDown}><GripVertical size={14} /></button>}
      <Checkbox checked={done} aria-label={done ? tr('{name} 완료 취소', { name }) : tr('{name} 완료', { name })} onChange={(e) => { passFocus(e.currentTarget); void onCheck(e.target.checked) }} />
      <button type="button" className={s.link} onClick={open} onKeyDown={onKeyDown} title={lang() === 'ko' ? stripMarks(t.text) : readableTask(stripMarks(t.text))}>
        <span className={cx('truncate', s.name)} data-done={done}>{name}</span>
        {rule && <Repeat size={13} role="img" aria-label={tr('반복: {rule}', { rule })}><title>{rule}</title></Repeat>}
        {person && <span className={s.who} title={tr('{person}에게 맡긴 일', { person: personLabel(person) })}>@{personLabel(person)}</span>}
        {other.dates.map((d) => <span key={d} className={s.other} title={tr('다른 앱에서 적은 날짜입니다. 날짜를 정하면 그 날짜로 모입니다.')}>{d}</span>)}
      </button>
      {stack ? <span className={s.sub}>{project && <Dot color={project.color} />}{label && findMarks(t.text).length > 0 && <span className={cx('truncate', s.lineProj)}>{label}</span>}{source}{date && when}</span> : <>{source}<span className={s.proj}>{project && <><Dot color={project.color} /><span className="truncate" title={label}>{label}</span></>}</span><span className={s.whenCol}>{when}</span></>}
      {stack && !date && when}
    </div>
  )
}
/** hideDate와 같은 날짜는 적지 않는다(시간은 적는다). ending은 방금 끝내서 잠깐 제자리에 둔 줄이다 */
export function TaskRow({ task: t, hideDate, stack, tools, ending }: { task: ScheduledTask; hideDate?: string; stack?: boolean; tools?: RowTools; ending?: boolean }): ReactElement {
  const late = !t.isDone && t.dueDate < localDate()
  const { start, end } = taskParts(t.text)
  const text = [t.dueDate !== hideDate && (late && stack ? tr('{date}까지', { date: dateWithin(t.dueDate) }) : shortDate(t.dueDate)), start !== null && `${toClock(start)}${end === null ? '' : `-${toClock(end)}`}`].filter(Boolean).join(' ')
  const onCheck = (on: boolean): void => {
    if (on) hold(fromSaved(t))
    else release(t.id)
    void toggleTask(t, on)
  }
  return <Row id={t.id} task={t} done={t.isDone || ending} stack={stack} date={text} late={late} onCheck={onCheck} menu={{ label: tr('날짜 바꾸기'), items: () => taskMenu(t) }} tools={tools} />
}
