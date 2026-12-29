import type { Msg } from '../../../../../../shared/i18n'
import type { LucideIcon } from 'lucide-react'
import type { Options, OptionId } from './options'

export type ToolId =
  | 'rect' | 'oval' | 'lasso' | 'poly' | 'wand' | 'crop' | 'move' | 'moveEdge' | 'brush' | 'pencil' | 'eraser' | 'fill' | 'gradient' | 'stamp'
  | 'text' | 'shape' | 'pick' | 'hand'

/** 그림 위의 한 점. x, y는 그림의 점이고 sx, sy는 화면의 점이다 */
export interface Press {
  x: number
  y: number
  sx: number
  sy: number
  /** 오른쪽 단추 */
  second: boolean
  shift: boolean
  /** 맥에서는 Cmd도 */
  ctrl: boolean
  alt: boolean
  pressure: number
  type: string
}
/** 누르고 있는 동안 */
export interface Drag {
  /** 마지막으로 알린 뒤에 지난 점 모두 */
  move?(p: Press, all: readonly Press[]): void
  up?(p: Press): void
  cancel?(): void
}
/** 그림 위의 손과 키를 받는 것. 도구와 '바로 하기'가 함께 쓴다 */
export interface Hands {
  press?(p: Press): Drag | undefined
  /** 누르지 않고 지나간다. 커서의 모양을 돌려줄 수 있다 */
  hover?(p: Press): string | undefined
  twice?(p: Press): void
  /** 받아서 쓴 키면 true */
  typed?(e: KeyboardEvent): boolean
}
export interface Tool extends Hands {
  id: ToolId
  label: Msg
  key: string
  icon: LucideIcon
  hint: Msg
  cursor: string
  options: readonly OptionId[]
  /** 붓의 크기를 동그라미로 보인다 */
  ring?: boolean
  /** 이 도구를 골랐거나 문서가 바뀌었다 */
  sync?(): void
  /** 다른 도구나 다른 그림으로 넘어간다 */
  leave?(): void
  /** 옵션을 바꿨다 */
  tune?(o: Options): void
}
