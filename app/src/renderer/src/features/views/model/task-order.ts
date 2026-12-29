/** 할 일 목록에서 순서를 바꾸는 계산 */
import { taskParts } from '../../../../../shared/task-time'
import type { FinishedTask, OpenTask, ScheduledTask, TaskRef } from '../../../../../shared/types'

/** 날짜가 있는 할 일과 없는 할 일을 같은 모양으로 다룬다 */
export interface ListTask extends TaskRef {
  id: string
  entryTitle: string
  projectId: string | null
  entryProjectId?: string | null
  isDone: boolean
  /** 끝낸 날. 적혀 있지 않으면 null */
  doneOn: string | null
  /** 날짜가 있어 저장된 할 일 */
  saved: ScheduledTask | null
  /** 방금 끝내서 잠깐 제자리에 둔 줄. 묶음과 차례는 끝내기 전 그대로다 */
  ending?: boolean
}
export const fromSaved = (t: ScheduledTask): ListTask => ({ id: t.id, entryId: t.entryId, line: 0, text: t.text, dueDate: t.dueDate, entryTitle: t.entryTitle, projectId: t.projectId, entryProjectId: t.entryProjectId, isDone: t.isDone, doneOn: null, saved: t })
/** 줄이 밀리면 다른 할 일이 같은 번호를 가질 수 있어 글도 id에 넣는다 */
const openId = (t: OpenTask): string => `${t.entryId}:${t.line}:${t.text}`
export const fromOpen = (t: OpenTask): ListTask => ({ ...t, id: openId(t), isDone: false, doneOn: null, saved: null })
/** 끝낸 일. 끝낸 날을 적은 것을 최근 순서로 두고, 끝낸 날이 없는 것은 그 뒤에 날짜가 늦은 순서로 둔다 */
export function doneTasks(saved: readonly ScheduledTask[], finished: readonly FinishedTask[]): ListTask[] {
  const key = (t: Pick<TaskRef, 'entryId' | 'text' | 'dueDate'>): string => `${t.entryId}\n${t.text}\n${t.dueDate}`
  const rows = Map.groupBy(saved.filter((t) => t.isDone), key)
  const dated = finished.map((t): ListTask => {
    const own = rows.get(key(t))?.shift() ?? null
    return { ...t, id: own?.id ?? openId(t), isDone: true, saved: own }
  })
  const left = new Set([...rows.values()].flat())
  return [...dated, ...saved.filter((t) => left.has(t)).map(fromSaved).reverse()]
}
/** 하루의 진행을 센다. 붙들어 둔 줄(ending)은 끝낸 것으로 친다. 남에게 맡긴 일은 빼고 센다 */
export function progress(list: readonly ListTask[], done: readonly ListTask[]): { done: number; total: number } {
  const mine = (t: ListTask): boolean => taskParts(t.text).person === null
  const rows = list.filter(mine)
  const over = rows.filter((t) => t.isDone || t.ending).length + done.filter(mine).length
  return { done: over, total: over + rows.filter((t) => !t.isDone && !t.ending).length }
}

/** 시간을 정한 일은 시간순으로 놓이므로 손으로 옮길 수 없다 */
const timed = (t: TaskRef): boolean => t.dueDate !== null && taskParts(t.text).start !== null

export interface Placed {
  /** 옮긴 할 일의 새 날짜 */
  date: string | null
  /** 그 날짜의 할 일을 새 순서대로 */
  order: ListTask[]
}
/** moved를 target의 바로 앞이나 뒤에 놓는다. 날짜가 다르면 target의 날짜로 옮긴다. 놓을 수 없는 자리면 null */
export function placeTasks(all: readonly ListTask[], moved: readonly ListTask[], target: ListTask, after: boolean, today: string): Placed | null {
  if (!moved.length || target.isDone || moved.some((t) => t.isDone || t.id === target.id)) return null
  const date = target.dueDate
  const same = moved.every((t) => t.dueDate === date)
  if (same ? moved.every(timed) : date !== null && date < today) return null
  const ids = new Set(moved.map((t) => t.id))
  const order = all.filter((t) => !t.isDone && t.dueDate === date && !ids.has(t.id))
  order.splice(order.findIndex((t) => t.id === target.id) + +after, 0, ...moved)
  return { date, order }
}
/** 같은 날짜 안에서 한 칸 옮긴다 */
export function stepTask(all: readonly ListTask[], t: ListTask, by: 1 | -1, today: string): Placed | null {
  const list = all.filter((x) => !x.isDone && x.dueDate === t.dueDate && !timed(x))
  const target = list[list.findIndex((x) => x.id === t.id) + by]
  return timed(t) || !target ? null : placeTasks(all, [t], target, by > 0, today)
}
/** 받아 둔 목록에서 order에 있는 것만 새 차례로 바꿔 앉힌다 */
export function putInOrder<T extends ScheduledTask | OpenTask | ListTask>(list: readonly T[], order: readonly ListTask[]): T[] {
  const at = new Map(order.map((t, i) => [t.id, i]))
  const of = (t: T): number | undefined => at.get('id' in t ? t.id : openId(t))
  const next = list.filter((t) => of(t) !== undefined).sort((a, b) => of(a)! - of(b)!)
  return list.map((t) => (of(t) === undefined ? t : next.shift()!))
}
