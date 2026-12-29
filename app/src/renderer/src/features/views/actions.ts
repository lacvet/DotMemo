/** 기록 쓰기. 화면을 먼저 바꾸고(낙관적 반영) 저장하며, 되돌릴 수 있게 이전 값을 기억한다. */
import { listed, sentences, tr } from '../../../../shared/i18n'
import { josa } from 'es-hangul'
import { dayLabel } from '../../../../shared/day-names'
import { showTitle } from '../../../../shared/day-title'
import type { TaskChange, TaskRef } from '../../../../shared/types'
import { api, type EntryCreate, type EntryPatch, type EntrySummary, type OpenTask, type PropertyValue, type Project, type PropertyValues, type ScheduledTask, type Tag } from '../../lib/api'
import { nextDue } from '../../../../shared/task-repeat'
import { personLabel, taskParts, toClock, withPerson, withTime, withProject } from '../../../../shared/task-time'
import { findBlank, startContent } from '../../lib/blank'
import { friendlyDate, shortDate } from '../../lib/format'
import { queryClient, savingTasks, savingTimes, withSaving } from '../../lib/queries'
import { useUi } from '../../lib/store'
import { toast, toastError } from '../../lib/toast'
import { workDaysNow } from '../../lib/workdays'
import { projectLabel } from '../../../../shared/project-line'
import { flushEditors } from '../editor'
import { rescheduleTask } from './model/dates'
import { putInOrder, type Placed } from './model/task-order'
import type { Change, ValueMap } from './model/fields'

interface Step extends Change {
  id: string
}
const LISTS = ['entries', 'smartEntries']
function patchLists(f: (list: EntrySummary[]) => EntrySummary[]): void {
  for (const k of LISTS) queryClient.setQueriesData<EntrySummary[]>({ queryKey: [k] }, (old) => (Array.isArray(old) ? f(old) : old))
}
/**
 * 읽어 둔 목록들에서 찾은 가장 나중 값. 보고 있는 화면의 목록이 먼저다. 보고 있지 않은 목록은 다시 읽지 않아 옛 값일 수 있다.
 * field가 없는 줄은 제목만 든 목록처럼 다른 모양이므로 보지 않는다.
 */
function newest<T extends { id: string }>(key: string, shown: T, field: keyof T): T {
  let [best, rank] = [shown, 0]
  for (const q of queryClient.getQueryCache().findAll({ queryKey: [key] })) {
    const { data, dataUpdatedAt } = q.state
    const mine = dataUpdatedAt + (q.isActive() ? 1e15 : 0)
    const hit = mine > rank && Array.isArray(data) ? (data as T[]).find((x) => x.id === shown.id && field in x) : undefined
    if (hit) [best, rank] = [hit, mine]
  }
  return best
}
const reload = (): void => {
  for (const k of [...LISTS, 'propertyValues']) void queryClient.invalidateQueries({ queryKey: [k] })
}

function applyLocal(e: EntrySummary, p: EntryPatch): EntrySummary {
  const { tags, content: _c, ...rest } = p
  if (!tags) return { ...e, ...rest }
  const known = new Map((queryClient.getQueryData<Tag[]>(['tags']) ?? []).map((t) => [t.name, t]))
  return { ...e, ...rest, tags: tags.map((n) => e.tags.find((t) => t.name === n) ?? known.get(n) ?? { id: n, name: n, color: '#94A3B8', createdAt: '' }) }
}
function inverse(e: EntrySummary, c: Change, values: ValueMap): Step {
  const back: Step = { id: e.id }
  if (c.patch) {
    back.patch = Object.fromEntries(Object.keys(c.patch).map((k) => [k, k === 'tags' ? e.tags.map((t) => t.name) : e[k as keyof EntrySummary]])) as EntryPatch
  }
  if (c.prop) back.prop = { id: c.prop.id, value: values[e.id]?.[c.prop.id] ?? null }
  return back
}

async function run(steps: Step[]): Promise<void> {
  const byId = new Map(steps.map((s) => [s.id, s]))
  if (steps.some((s) => s.patch)) patchLists((l) => l.map((e) => { const p = byId.get(e.id)?.patch; return p ? applyLocal(e, p) : e }))
  if (steps.some((s) => s.prop))
    queryClient.setQueriesData<Record<string, PropertyValues>>({ queryKey: ['propertyValues'] }, (old) => {
      if (!old) return old
      const next = { ...old }
      for (const s of steps) if (s.prop) next[s.id] = { ...next[s.id], [s.prop.id]: s.prop.value }
      return next
    })
  try {
    // 같은 변경끼리 묶어 한 번에 쓴다
    const groups = new Map<string, { ids: string[]; patch: EntryPatch }>()
    for (const s of steps) {
      if (!s.patch) continue
      const k = JSON.stringify(s.patch)
      const g = groups.get(k)
      if (g) g.ids.push(s.id)
      else groups.set(k, { ids: [s.id], patch: s.patch })
    }
    for (const g of groups.values()) await api.entries.updateMany(g.ids, g.patch)
    for (const s of steps) if (s.prop) await api.properties.setValue(s.id, s.prop.id, s.prop.value)
  } catch (e) {
    reload()
    throw e
  }
}

/** 여러 기록을 한 번에 바꾼다. message를 주면 '실행 취소'가 있는 알림을 띄운다 */
export async function change(targets: readonly EntrySummary[], make: (e: EntrySummary) => Change | null, o: { message?: string; values?: ValueMap } = {}): Promise<void> {
  const steps: Step[] = []
  const back: Step[] = []
  for (const e of targets) {
    const c = make(e)
    if (!c) continue
    const b = inverse(e, c, o.values ?? {})
    if (JSON.stringify({ p: b.patch, v: b.prop }) === JSON.stringify({ p: c.patch, v: c.prop })) continue
    steps.push({ id: e.id, ...c })
    back.push(b)
  }
  if (!steps.length) return
  try {
    await run(steps)
    if (o.message) toast(o.message, { label: tr('실행 취소'), run: () => void run(back).catch(toastError) })
  } catch (e) {
    toastError(e)
  }
}
export const countLabel = (list: readonly { title: string }[]): string => (list.length === 1 ? tr('‘{title}’ 기록', { title: showTitle(list[0]!.title) }) : tr('{n}개 기록', { n: list.length }))

export async function trash(targets: readonly EntrySummary[]): Promise<void> {
  const ids = targets.map((e) => e.id)
  if (!ids.length) return
  const gone = new Set(ids)
  patchLists((l) => l.filter((e) => !gone.has(e.id) || e.deletedAt))
  try {
    await flushEditors()
    await api.entries.remove(ids)
    useUi.getState().dropEntries(ids)
    toast(tr('{countLabel}을 휴지통으로 옮겼습니다.', { countLabel: countLabel(targets) }), { label: tr('실행 취소'), run: () => void api.entries.restore(ids).catch(toastError) })
  } catch (e) {
    reload()
    toastError(e)
  }
}
export async function duplicate(targets: readonly EntrySummary[]): Promise<void> {
  try {
    await flushEditors()
    for (const e of targets) await api.entries.duplicate(e.id)
    toast(tr('{countLabel}을 복제했습니다.', { countLabel: countLabel(targets) }))
  } catch (e) {
    toastError(e)
  }
}

/** 새 기록. 기본 템플릿이 있으면 그 내용으로 시작한다 */
export async function createEntry(data: EntryCreate, props: readonly { id: string; value: PropertyValue }[] = [], open = true): Promise<string | null> {
  try {
    const content = await startContent(data)
    await flushEditors()
    const blank = open && !props.length ? await findBlank(data, content) : undefined
    const e = blank ?? (await api.entries.create({ ...data, content }))
    for (const p of props) await api.properties.setValue(e.id, p.id, p.value)
    if (open) useUi.getState().openEntry(e.id)
    return e.id
  } catch (e) {
    toastError(e)
    return null
  }
}

// ── 할 일 ──
/** 화면을 먼저 바꾸고 저장한다. 저장하는 동안 옛 목록이 도착해도 바꾼 값을 유지한다 */
async function patchTasks(id: string, p: Partial<ScheduledTask>, save: () => Promise<unknown>): Promise<void> {
  const patch = { ...savingTasks.get(id), ...p }
  savingTasks.set(id, patch)
  queryClient.setQueriesData<ScheduledTask[]>({ queryKey: ['tasks'] }, (old) => (Array.isArray(old) ? withSaving(old) : old))
  try {
    await flushEditors()
    await save()
  } finally {
    if (savingTasks.get(id) === patch) savingTasks.delete(id)
  }
}
/** 화면이 다시 그려지기 전이라도 가장 나중 값을 준다. 키를 누르고 있으면 그리기보다 먼저 다음 키가 온다 */
export const latestTask = (t: ScheduledTask): ScheduledTask => newest('tasks', t, 'dueDate')
/** 편집 중인 본문을 먼저 저장한 뒤 체크박스를 바꾼다 */
export async function toggleTask(t: ScheduledTask, done: boolean, notify = true): Promise<void> {
  try {
    await patchTasks(t.id, { isDone: done }, () => api.tasks.toggle(t.id, done))
    if (notify && done) {
      const cal = workDaysNow()
      const next = nextDue(t.text, t.dueDate, cal)
      // '평일마다'처럼 쉬는 날을 보지 않는 규칙은 그대로 두고, 쉬는 날에 잡힌 것만 알린다
      const off = next ? cal.markOf(next) : null
      const text = !next ? tr('할 일을 완료했습니다.')
        : off?.off ? tr('완료했습니다. 다음 할 일은 {date}, {holiday}입니다.', { date: friendlyDate(next), holiday: dayLabel(off) })
          : tr('완료했습니다. 다음 할 일은 {date}입니다.', { date: friendlyDate(next) })
      toast(text, { label: tr('실행 취소'), run: () => void toggleTask(t, false, false) })
    }
  } catch (e) {
    void queryClient.invalidateQueries({ queryKey: ['tasks'] })
    toastError(e)
  }
}
/** 할 일의 시간을 정하거나(start) 뺀다(null). 날짜도 함께 옮길 수 있다 */
export async function timeTask(t: ScheduledTask, start: number | null, end: number | null = null, date = t.dueDate): Promise<void> {
  const text = withTime(t.text, start, end)
  if (text === t.text && date === t.dueDate) return
  const write = (from: ScheduledTask, to: { text: string; due: string }): Promise<void> =>
    patchTasks(t.id, { text: to.text, dueDate: to.due }, () => api.tasks.edit({ entryId: t.entryId, line: 0, text: from.text, dueDate: from.dueDate, done: t.isDone }, to))
  const failed = (e: unknown): void => { void queryClient.invalidateQueries({ queryKey: ['tasks'] }); toastError(e) }
  try {
    await write(t, { text, due: date })
    const name = taskParts(t.text).name
    const message = start === null ? tr('‘{name}’의 시간을 뺐습니다.', { name })
      : date !== t.dueDate ? tr('‘{name}’ 할 일을 {date} {time}로 옮겼습니다.', { name, date: friendlyDate(date), time: toClock(start) })
        : tr('‘{name}’ 시간을 {time}로 정했습니다.', { name, time: toClock(start) })
    toast(message, { label: tr('실행 취소'), run: () => void write({ ...t, text, dueDate: date }, { text: t.text, due: t.dueDate }).catch(failed) })
  } catch (e) {
    failed(e)
  }
}
/** 화면이 다시 그려지기 전이라도 가장 나중 날짜와 시간을 준다 */
export const latestEntry = (e: EntrySummary): EntrySummary => ({ ...newest('entries', e, 'startTime'), ...savingTimes.get(e.id) })
/** 기록의 시간을 정하거나(start) 뺀다(null). 날짜도 함께 옮길 수 있다 */
export async function timeEntry(e: EntrySummary, start: number | null, end: number | null = null, date = e.entryDate): Promise<void> {
  const patch = { entryDate: date, startTime: start === null ? null : toClock(start), endTime: start === null || end === null ? null : toClock(end) }
  const moved = date !== e.entryDate
  const note = countLabel([e])
  const message = start === null ? (e.startTime ? tr('{note}의 시간을 뺐습니다.', { note }) : tr('{countLabel}을 {friendlyDate}로 옮겼습니다.', { countLabel: note, friendlyDate: friendlyDate(date) }))
    : moved ? tr('{note}을 {date} {time}로 옮겼습니다.', { note, date: friendlyDate(date), time: toClock(start) }) : tr('{note}의 시간을 {time}로 정했습니다.', { note, time: toClock(start) })
  savingTimes.set(e.id, patch)
  await change([e], () => ({ patch }), { message })
  if (savingTimes.get(e.id) === patch) savingTimes.delete(e.id)
}
export async function moveTask(t: ScheduledTask, date: string, notify = true): Promise<void> {
  if (t.dueDate === date) return
  try {
    await patchTasks(t.id, { dueDate: date }, async () => {
      const e = await api.entries.get(t.entryId)
      const content = e && rescheduleTask(e.content, t.text, t.dueDate, date)
      if (!content) throw new Error(tr('본문에서 이 할 일을 찾지 못했습니다. 기록을 열어 날짜를 확인하세요.'))
      await api.entries.update(t.entryId, { content })
    })
    if (notify) toast(tr('할 일 날짜를 바꿨습니다.'), { label: tr('실행 취소'), run: () => void moveTask({ ...t, dueDate: date }, t.dueDate, false) })
  } catch (e) {
    void queryClient.invalidateQueries({ queryKey: ['tasks'] })
    toastError(e)
  }
}

/** 여러 할 일을 한 번에 고친다. 본문을 먼저 저장하고, 되돌릴 수 있는 알림을 하나만 띄운다. 고쳤으면 true */
export async function editTasks(list: readonly TaskRef[], make: (t: TaskRef) => TaskChange, message: (n: number) => string): Promise<boolean> {
  const items = list.map((t) => ({ task: { entryId: t.entryId, line: t.line, text: t.text, dueDate: t.dueDate, done: t.done }, change: make(t) }))
    .filter(({ task: t, change: c }) => c.done !== undefined || c.doneOn !== undefined || (c.due !== undefined && c.due !== t.dueDate) || (c.text !== undefined && c.text !== t.text))
  if (!items.length) return true
  try {
    await flushEditors()
    await api.window.saveAll()
    const r = await api.tasks.editMany(items)
    const missed = items.length - r.changed
    const back = async (): Promise<void> => {
      await flushEditors()
      const kept = await api.tasks.undoEdits(r.undo)
      if (kept.length) toast(tr('그 뒤에 고친 기록은 되돌리지 않았습니다: {titles}', { titles: listed(kept.map((t) => showTitle(t))) }))
    }
    toast(sentences(message(r.changed), missed && tr('{n}개는 본문에서 찾지 못했습니다.', { n: missed })), { label: tr('실행 취소'), run: () => void back().catch(toastError) })
    return true
  } catch (e) {
    void queryClient.invalidateQueries({ queryKey: ['tasks'] })
    toastError(e)
    return false
  }
}
const some = (list: readonly TaskRef[], n: number): string => (list.length === 1 ? tr('‘{name}’', { name: taskParts(list[0]!.text).name }) : tr('할 일 {n}개', { n }))
export const finishTasks = (list: readonly TaskRef[], done: boolean): Promise<boolean> => editTasks(list, () => ({ done }), (n) => (done ? tr('할 일 {n}개를 완료했습니다.', { n }) : tr('할 일 {n}개를 다시 할 일로 바꿨습니다.', { n })))
export const dateTasks = (list: readonly TaskRef[], due: string | null): Promise<boolean> =>
  editTasks(list, () => ({ due }), (n) => (due ? tr('{tasks} 날짜를 {date}로 바꿨습니다.', { tasks: some(list, n), date: friendlyDate(due) }) : tr('{tasks} 날짜를 뺐습니다.', { tasks: some(list, n) })))
/** 끝낸 할 일의 끝낸 날을 적거나 바꾼다 */
export const setDoneOn = (list: readonly TaskRef[], doneOn: string): Promise<boolean> =>
  editTasks(list, () => ({ doneOn }), (n) => tr('{tasks} 끝낸 날을 {date}{으로} 적었습니다.', { tasks: some(list, n), date: shortDate(doneOn), 으로: josa.pick(shortDate(doneOn), '으로/로') }))
/** 날짜가 없는 할 일에 시간을 정하면 today의 일이 된다. 날짜가 없으면 시간표에 놓을 수 없다 */
export const timeTasks = (list: readonly TaskRef[], start: number | null, end: number | null, today: string): Promise<boolean> =>
  editTasks(list, (t) => ({ text: withTime(t.text, start, end), ...(start !== null && !t.dueDate && { due: today }) }), (n) => (start === null ? tr('{tasks} 시간을 뺐습니다.', { tasks: some(list, n) }) : tr('{tasks} 시간을 {time}로 정했습니다.', { tasks: some(list, n), time: toClock(start) })))
export const assignTasks = (list: readonly TaskRef[], person: string | null): Promise<boolean> =>
  editTasks(list, (t) => ({ text: withPerson(t.text, person) }), (n) => (person ? tr('{tasks} 맡긴 사람을 {person}{으로} 정했습니다.', { tasks: some(list, n), person: personLabel(person), 으로: josa.pick(personLabel(person), '으로/로') }) : tr('{tasks} 맡긴 사람을 뺐습니다.', { tasks: some(list, n) })))
/** 줄에 프로젝트를 적거나(p) 뺀다(null). 이름 바로 뒤, 사람과 시간의 앞이다 */
export const projectTasks = (list: readonly TaskRef[], p: Project | null): Promise<boolean> =>
  editTasks(list, (t) => ({ text: withProject(t.text, p?.id ?? null) }), (n) => {
    if (!p) return tr('{tasks}의 프로젝트 표시를 뺐습니다.', { tasks: some(list, n) })
    const label = projectLabel(p, queryClient.getQueryData<Project[]>(['projects']) ?? [p])
    return tr('{tasks}의 프로젝트를 ‘{project}’{으로} 정했습니다.', { tasks: some(list, n), project: label, 으로: josa.pick(label, '으로/로') })
  })
/** 끌거나 키보드로 옮긴 결과를 저장한다. 순서만 바뀌었으면 본문은 그대로다 */
export async function saveOrder(moved: readonly TaskRef[], p: Placed): Promise<void> {
  if (moved.some((t) => t.dueDate !== p.date) && !(await dateTasks(moved, p.date))) return
  // 저장을 기다리지 않고 바로 옮겨, 이어서 누른 키가 옮긴 자리에서 시작하게 한다
  const lists = { predicate: ({ queryKey: [k, v] }: { queryKey: readonly unknown[] }) => k === 'tasks' && (typeof v === 'object' || v === 'undated') }
  await queryClient.cancelQueries(lists)
  queryClient.setQueriesData<(ScheduledTask | OpenTask)[]>(lists, (old) => old && putInOrder(old, p.order))
  await api.tasks.reorder(p.order.map((t) => ({ entryId: t.entryId, text: t.text }))).catch(toastError)
}
