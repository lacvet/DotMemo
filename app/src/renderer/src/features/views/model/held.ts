/** 끝냄을 누른 할 일을 잠깐 제자리에 두는 계산 */
import type { ListTask } from './task-order'

/**
 * 목록에서 빠졌거나 끝난 것으로 바뀐 줄을 held의 모습으로 제자리에 둔다.
 * 빠진 줄은 앞 목록(prev)에서 바로 앞에 있던 줄 뒤에 놓는다.
 */
export function keepPlace(prev: readonly ListTask[], next: readonly ListTask[], held: ReadonlyMap<string, ListTask>): readonly ListTask[] {
  if (!held.size) return next
  const out = next.map((t) => held.get(t.id) ?? t)
  prev.forEach((t, i) => {
    const kept = held.get(t.id)
    if (!kept || out.some((x) => x.id === t.id)) return
    const near = prev.slice(0, i).findLast((x) => out.some((y) => y.id === x.id))
    out.splice(near ? out.findIndex((x) => x.id === near.id) + 1 : 0, 0, kept)
  })
  return out
}
