/** 자리 계산 */
import type { Rect } from './format'

export type Point = readonly [x: number, y: number]

/** 모두를 감싸는 네모 */
export function around(rects: readonly Rect[]): Rect {
  const x = Math.min(...rects.map((r) => r[0]))
  const y = Math.min(...rects.map((r) => r[1]))
  return [x, y, Math.max(...rects.map((r) => r[0] + r[2])) - x, Math.max(...rects.map((r) => r[1] + r[3])) - y]
}
/** 확대할 때 보이는 네모. 화면과 같은 비율로 넓히고, 너무 크게 확대하거나 화면 밖을 보이지 않는다 */
export function frame(target: Rect | null, size: Point, max = 1.75, pad = 28): Rect {
  const [w, h] = size
  if (!target) return [0, 0, w, h]
  const zoom = Math.max(1, Math.min(max, w / (target[2] + pad * 2), h / (target[3] + pad * 2)))
  const vw = w / zoom
  const vh = h / zoom
  const at = (p: number, len: number, view: number, all: number): number => Math.max(0, Math.min(p + len / 2 - view / 2, all - view))
  return [at(target[0], target[2], vw, w), at(target[1], target[3], vh, h), vw, vh]
}
export function mix(a: Rect, b: Rect, k: number): Rect {
  const at = (i: 0 | 1 | 2 | 3): number => a[i] + (b[i] - a[i]) * k
  return [at(0), at(1), at(2), at(3)]
}
