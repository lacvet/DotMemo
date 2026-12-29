/** 되돌리기. 고치기가 바뀌지 않은 조각을 나눠 쓰므로 앞 상태를 통째로 들고 있어도 가볍다 */
import type { Project } from './model'

const MOST = 200
interface Step {
  project: Project
  /** 이 상태로 만든 일의 이름 */
  what: string
}
export interface History {
  past: readonly Step[]
  now: Step
  next: readonly Step[]
}
export const begin = (project: Project): History => ({ past: [], now: { project, what: '' }, next: [] })
/** 바뀐 것이 없으면 그대로다 */
export function push(h: History, project: Project, what: string): History {
  if (project === h.now.project) return h
  return { past: [...h.past, h.now].slice(-MOST), now: { project, what }, next: [] }
}
export function undo(h: History): History {
  const last = h.past.at(-1)
  return last ? { past: h.past.slice(0, -1), now: last, next: [h.now, ...h.next] } : h
}
export function redo(h: History): History {
  const [first, ...rest] = h.next
  return first ? { past: [...h.past, h.now], now: first, next: rest } : h
}
