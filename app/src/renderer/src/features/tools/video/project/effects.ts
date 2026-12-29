/** 효과의 표. 이름, 범위, 어디에 쓰는지. 판과 속성이 함께 읽는다. 그리는 법은 engine/draw에 있다 */
import type { Fx, Look } from './model'
import { type Msg, trLater } from '../../../../../../shared/i18n'

export interface Effect {
  name: Msg
  /** 가장 작은 값. 가장 큰 값은 모두 100이다 */
  least: number
  /** 고르면 처음 넣는 세기 */
  start: number
  /** main: 주 영상에만 · over: 위에 얹은 것에만 */
  on?: 'main' | 'over'
}
export const COLORS: Record<keyof Look, Effect> = {
  light: { name: trLater('밝기'), least: -100, start: 0 },
  contrast: { name: trLater('대비'), least: -100, start: 0 },
  color: { name: trLater('색 짙기'), least: -100, start: 0 }
}
/**
 * 앞의 셋은 점마다 색만 바꾼다. 선명하게부터는 옆의 점을 읽거나 그림을 옮기므로, 가리기까지 마친 화면에 건다.
 * 가리기 전에 걸면 가린 글자가 상자 밖으로 번지거나 밀려 나온다
 */
export const EFFECTS: Record<keyof Fx, Effect> = {
  warm: { name: trLater('색 온도'), least: -100, start: 45 },
  gray: { name: trLater('흑백'), least: 0, start: 100 },
  sepia: { name: trLater('세피아'), least: 0, start: 80 },
  sharp: { name: trLater('선명하게'), least: 0, start: 50, on: 'main' },
  glow: { name: trLater('빛 번짐'), least: 0, start: 45, on: 'main' },
  edge: { name: trLater('가장자리 어둡게'), least: 0, start: 60, on: 'main' },
  split: { name: trLater('어긋난 색'), least: 0, start: 40, on: 'main' },
  shake: { name: trLater('흔들림'), least: 0, start: 40, on: 'main' },
  round: { name: trLater('둥근 모서리'), least: 0, start: 20, on: 'over' },
  shadow: { name: trLater('그림자'), least: 0, start: 50, on: 'over' }
}
export type FxKey = keyof Fx
export const FX_KEYS = Object.keys(EFFECTS) as FxKey[]
/** 이 줄의 조각에 걸 수 있는 효과 */
export const effectsFor = (main: boolean): FxKey[] => FX_KEYS.filter((k) => { const { on } = EFFECTS[k]; return !on || on === (main ? 'main' : 'over') })
