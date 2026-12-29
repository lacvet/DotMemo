/** 곡선의 점을 옮기고 지우는 계산 */
import type { Setting } from '../kernels'

type Points = Setting['curve']
export const clamp = (v: number, min: number, max: number): number => Math.max(min, Math.min(max, Math.round(v)))
/** i번째 점을 옮긴다. 이웃한 점을 지나치지 않는다 */
export function moved(points: Points, i: number, x: number, y: number): Points {
  const [low, high] = [i ? points[i - 1]![0] + 1 : 0, i < points.length - 1 ? points[i + 1]![0] - 1 : 255]
  return points.map((p, j) => (j === i ? [clamp(x, low, high), clamp(y, 0, 255)] as const : p))
}
export const without = (points: Points, i: number): Points => (points.length > 2 && i > 0 && i < points.length - 1 ? points.filter((_, j) => j !== i) : points)
