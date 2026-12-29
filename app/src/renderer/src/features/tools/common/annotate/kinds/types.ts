/** 레이어 종류마다 다른 것. 종류를 더할 때는 이 모양의 파일을 하나 만들어 index.ts의 표에 넣는다 */
import type { Msg } from '../../../../../../../shared/i18n'
import type { Box, Layer } from '../model'

export type Ink2d = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
export interface Env {
  unit: number
  font: string
  mono: string
  /** 이 글꼴로 쓴 글의 폭 */
  width(font: string, text: string): number
}
/** ends: 두 끝을 잡는다 · box: 네모의 크기를 바꾼다 · point: 옮기기만 한다 · stroke: 지난 점을 따라 긋는다 */
export type Form = 'ends' | 'box' | 'point' | 'stroke'
export interface Spec {
  label: Msg
  form: Form
  /** 처음에 쓰는 색 */
  ink: string
  /** 색을 고를 수 있는지 */
  inked: boolean
  /** 굵기나 글자 크기를 고를 수 있는지 */
  sized: boolean
  help: Msg
  /**
   * 바탕 그림의 점을 없애는 것. 숨기거나 비치게 할 수 없고, 저장할 때 바탕에 굳힌다.
   * draw는 끄는 동안과 목록의 작은 그림에만 쓰고, 실제로 지우는 일은 burn.ts가 한다
   */
  hides?: true
  /** 그림 전체를 어둡게 하고 고른 곳만 남긴다. 여럿이 함께 한 번에 그려진다 */
  veil?: true
  /** 그려지는 점이 모두 들어가는 네모. 레이어의 자리(x, y)에서 잰다 */
  bounds(l: Layer, env: Env): Box
  /** 레이어의 자리를 (0, 0)으로 두고 그린다 */
  draw(g: Ink2d, l: Layer, env: Env): void
  /** 누를 수 있는 자리. 없으면 bounds 전체다. 가는 선도 집기 쉽게 slack만큼 넓힌다 */
  hit?(g: Ink2d, l: Layer, env: Env, slack: number): void
}
/** 선 굵기만큼 넓힌 네모 */
export function around(w: number, h: number, by: number): Box {
  return { x: Math.min(0, w) - by, y: Math.min(0, h) - by, w: Math.abs(w) + 2 * by, h: Math.abs(h) + 2 * by }
}
