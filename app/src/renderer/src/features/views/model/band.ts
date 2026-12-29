/** 프로젝트 화면 위의 요약에 넣을 할 일을 고른다 */
const MAX = 3
interface Dated { dueDate: string | null; isDone: boolean }

/** 지난 일을 먼저 놓되, 앞으로 할 일이 있으면 한 줄은 남긴다. 지난 일은 가장 오래된 것부터, 앞의 일은 가까운 것부터 */
export function dueRows<T extends Dated>(tasks: readonly T[], today: string, max = MAX): T[] {
  const left = tasks.filter((t) => t.dueDate !== null).sort((a, b) => (a.dueDate! < b.dueDate! ? -1 : a.dueDate! > b.dueDate! ? 1 : 0))
  const late = left.filter((t) => t.dueDate! < today)
  const next = left.slice(late.length)
  const first = late.slice(0, next.length ? Math.max(max - next.length, max - 1) : max)
  return [...first, ...next.slice(0, max - first.length)]
}
/** 끝낸 만큼. 남은 일은 할 일 화면과 같은 수를 쓰고, 끝낸 일은 기록에 그어 둔 줄을 센다 */
export function share(entries: readonly { taskDone: number }[], left: number, elsewhere = 0): { done: number; total: number } {
  // elsewhere: 줄의 프로젝트가 기록과 다른 것의 가감
  const done = Math.max(0, entries.reduce((n, e) => n + e.taskDone, 0) + elsewhere)
  return { done, total: done + left }
}
