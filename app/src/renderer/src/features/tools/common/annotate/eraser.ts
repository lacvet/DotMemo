/** 지우개. 펜과 형광펜으로 그은 선을 지나가면 그 선을 지운다 */
import { pairs, widthOf } from './kinds/stroke'
import type { Doc, Point } from './model'

/** 점에서 선분까지의 거리 */
function away(p: Point, [ax, ay]: readonly [number, number], [bx, by]: readonly [number, number]): number {
  const [dx, dy] = [bx - ax, by - ay]
  const t = Math.min(1, Math.max(0, ((p.x - ax) * dx + (p.y - ay) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(p.x - ax - t * dx, p.y - ay - t * dy)
}
/** 이 점에 닿은 선. 숨기거나 잠근 것은 지우지 않는다 */
export function touchedBy(d: Doc, p: Point, radius: number): number[] {
  return d.layers.filter((l) => {
    if ((l.kind !== 'pen' && l.kind !== 'marker') || l.hidden || l.locked) return false
    const reach = radius + widthOf(l, d.unit) / 2
    if (p.x < l.x - reach || p.y < l.y - reach || p.x > l.x + l.w + reach || p.y > l.y + l.h + reach) return false
    const at = { x: p.x - l.x, y: p.y - l.y }
    const all = pairs(l.points ?? [])
    return all.some((a, i) => away(at, all[Math.max(0, i - 1)]!, a) <= reach)
  }).map((l) => l.id)
}
