/** 눈금자의 계산. 펜과 형광펜은 눈금자의 모서리 가까이에서 시작하면 그 모서리를 따라 그어진다 */
import type { Point } from './model'

export interface Ruler extends Point {
  /** 가운데의 자리는 x, y, 기울기는 도 */
  angle: number
  length: number
  width: number
}
/** 어느 쪽 모서리인지. 눈금자의 아래쪽이 1이다 */
export type Side = 1 | -1

const turn = (p: Point, degrees: number): Point => {
  const a = (degrees * Math.PI) / 180
  return { x: p.x * Math.cos(a) - p.y * Math.sin(a), y: p.x * Math.sin(a) + p.y * Math.cos(a) }
}
/** 이 점에서 긋기 시작하면 따라갈 모서리. 멀면 null */
export function sideNear(r: Ruler, p: Point, reach: number): Side | null {
  const at = turn({ x: p.x - r.x, y: p.y - r.y }, -r.angle)
  const away = Math.abs(at.y) - r.width / 2
  return away <= reach && Math.abs(at.x) <= r.length / 2 + reach ? (at.y < 0 ? -1 : 1) : null
}
/** 모서리에서 선 굵기의 반만큼 떨어진 자리로 옮긴다. 선이 자의 모서리에 닿는다 */
export function along(r: Ruler, side: Side, p: Point, line: number): Point {
  const at = turn({ x: p.x - r.x, y: p.y - r.y }, -r.angle)
  const on = turn({ x: at.x, y: side * (r.width / 2 + line / 2) }, r.angle)
  return { x: r.x + on.x, y: r.y + on.y }
}
/** -180보다 크고 180 이하인 각도. 가로, 세로, 45도에 가까우면 딱 맞춘다 */
export function rotate(r: Ruler, by: number): Ruler {
  let angle = (((r.angle + by) % 360) + 360) % 360
  if (angle > 180) angle -= 360
  return { ...r, angle: Math.round(angle * 10) / 10 }
}
/** 눈금 사이의 간격(그림의 점). 화면에서 촘촘해 뭉개지지 않게 고른다 */
export function tickOf(scale: number): number {
  for (const n of [1, 2, 5, 10, 20, 50, 100, 200, 500]) if (n * scale >= 5) return n
  return 1000
}
