/**
 * 색과 효과의 셈. 두 합성기가 같은 수를 쓴다. 세기 0에서 100을 그릴 때의 값으로 바꾸기만 하고, 그리는 법은 모른다.
 * Shade는 점마다 색만 바꾼다. Finish는 옆의 점을 읽거나 그림을 옮기므로 가리기까지 마친 화면에 건다.
 */
import { type MediaClip, SECOND } from '../../project/model'

export interface Shade {
  /** CSS의 brightness, contrast, saturate, grayscale, sepia에 줄 값 */
  light: number
  contrast: number
  color: number
  gray: number
  sepia: number
  /** 빨강, 초록, 파랑에 곱할 값. 줄이기만 하므로 2D의 곱하기와 같다 */
  warm: readonly [number, number, number]
}
/** 길이는 프로젝트의 점이다 */
export interface Finish {
  sharp: number
  glow: number
  edge: number
  /** 빨강과 파랑이 옆으로 벌어지는 거리 */
  split: number
  /** 흔들려 옮겨 간 거리 */
  x: number
  y: number
  /** 옮기거나 벌어져도 가장자리가 비지 않게 키운다 */
  zoom: number
}
/** 온도 100에서 줄이는 몫 */
const WARM = [0, 0.09, 0.36] as const
const COOL = [0.32, 0.1, 0] as const
const SPLIT = 12
const SHAKE = 16
/** 빛 번짐이 퍼지는 거리 */
export const GLOW = 26
/** 번진 빛은 밝은 곳만 남긴다: contrast(GLOW_CUT) brightness(GLOW_LIGHT) */
export const GLOW_CUT = 1.7
export const GLOW_LIGHT = 0.85
/** 가장자리 어둡게: 가운데에서 이만큼부터 어두워져 모서리에서 가장 어둡다 */
export const EDGE_FROM = 0.45
export const EDGE_MOST = 0.8
export const SHARP_MOST = 0.7

export function shadeOf({ look, fx }: Pick<MediaClip, 'look' | 'fx'>): Shade | null {
  if (!look && !fx?.warm && !fx?.gray && !fx?.sepia) return null
  const by = (fx?.warm ?? 0) / 100
  const cut = by > 0 ? WARM : COOL
  const [r, g, b] = cut.map((x) => 1 - x * Math.abs(by)) as [number, number, number]
  return {
    light: 1 + (look?.light ?? 0) / 100, contrast: 1 + (look?.contrast ?? 0) / 100, color: 1 + (look?.color ?? 0) / 100,
    gray: (fx?.gray ?? 0) / 100, sepia: (fx?.sepia ?? 0) / 100, warm: [r, g, b]
  }
}
/** since: 조각이 시작한 뒤의 시각. 같은 시각이면 늘 같은 자리로 흔들린다 */
export function finishOf({ fx }: Pick<MediaClip, 'fx'>, since: number, p: { w: number; h: number }): Finish | null {
  if (!fx?.sharp && !fx?.glow && !fx?.edge && !fx?.split && !fx?.shake) return null
  const unit = Math.min(p.w, p.h) / 1080
  const s = (since / SECOND) * Math.PI * 2
  const far = ((fx.shake ?? 0) / 100) * SHAKE * unit
  const split = ((fx.split ?? 0) / 100) * SPLIT * unit
  const x = far * (0.62 * Math.sin(s * 2.3) + 0.38 * Math.sin(s * 5.7 + 1.1))
  const y = far * (0.62 * Math.sin(s * 2.9 + 2) + 0.38 * Math.sin(s * 6.3 + 0.4))
  return {
    sharp: ((fx.sharp ?? 0) / 100) * SHARP_MOST, glow: (fx.glow ?? 0) / 100, edge: ((fx.edge ?? 0) / 100) * EDGE_MOST, split, x, y,
    // 가장 많이 옮겼을 때를 기준으로 늘 같은 크기로 키운다. 장마다 커졌다 작아졌다 하지 않는다
    zoom: 1 + (2 * (far + split) + (far || split ? 2 * unit : 0)) / Math.min(p.w, p.h)
  }
}
