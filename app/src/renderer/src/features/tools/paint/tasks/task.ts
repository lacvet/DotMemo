/** 그림 아래에 떠서 묻는 일 하나. 끝내거나 그만둘 때까지 그림 위의 손과 키를 먼저 받는다 */
import type { LucideIcon } from 'lucide-react'
import type { ComponentType } from 'react'
import { tellError } from '../refusal'
import { usePaint } from '../store'
import type { Hands } from '../tools/types'

export interface Task {
  id: string
  icon: LucideIcon
  say: string
  more?: string
  /** 하는 단추의 글. 없으면 '끝내기'만 있다 */
  ok?: string
  Controls?: ComponentType
  /** 그림 위에 놓는 것 */
  Over?: ComponentType
  /** 아래의 막대 대신 이것을 보인다 */
  Panel?: ComponentType
  /** 하는 동안 문서가 바뀌어도 이어진다 */
  stays?: boolean
  run?(): Promise<void> | void
  cancel(): void
  /** 그림 위에서 하는 일. 없으면 고른 도구가 그대로 받는다 */
  hands?: Hands
  cursor?: string
}
const { getState: now, setState: set } = usePaint
export function beginTask(t: Task): void {
  const was = now().task
  if (was && was.id !== t.id) was.cancel()
  set({ task: t })
}
/** 다른 일이 이미 시작했으면 그것은 그대로 둔다 */
export function endTask(id: string): void {
  if (now().task?.id === id) set({ task: null })
}
export const cancelTask = (): void => now().task?.cancel()
export async function runTask(): Promise<void> {
  const { task } = now()
  try {
    await task?.run?.()
  } catch (e) {
    tellError(e)
  }
}
