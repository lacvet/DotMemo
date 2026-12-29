import { byTable, tableOf } from './sheet'
import type { Kernel, Setting } from './types'
import { trLater } from '../../../../../../shared/i18n'

/** 단조 삼차 곡선(Fritsch–Carlson, 1980). 점 사이에서 값이 넘치지 않는다 */
export function curveTable(points: Setting['curve']): Uint8ClampedArray {
  const p = [...points].sort((a, b) => a[0] - b[0])
  const last = p.length - 1
  if (last < 1) return tableOf((v) => v)
  const slope = p.slice(1).map(([x, y], i) => (y - p[i]![1]) / Math.max(1, x - p[i]![0]))
  const m = p.map((_, i) => {
    if (i === 0) return slope[0]!
    if (i === last) return slope[last - 1]!
    const [a, b] = [slope[i - 1]!, slope[i]!]
    return a * b <= 0 ? 0 : (a + b) / 2
  })
  slope.forEach((d, i) => {
    if (!d) {
      m[i] = 0
      m[i + 1] = 0
      return
    }
    const [a, b] = [m[i]! / d, m[i + 1]! / d]
    const far = a * a + b * b
    if (far <= 9) return
    const t = 3 / Math.sqrt(far)
    m[i] = t * a * d
    m[i + 1] = t * b * d
  })
  let i = 0
  return tableOf((v) => {
    if (v <= p[0]![0]) return p[0]![1]
    if (v >= p[last]![0]) return p[last]![1]
    while (v > p[i + 1]![0]) i++
    const [[x0, y0], [x1, y1]] = [p[i]!, p[i + 1]!]
    const w = x1 - x0
    const t = (v - x0) / w
    const u = 1 - t
    return (1 + 2 * t) * u * u * y0 + t * u * u * w * m[i]! + t * t * (3 - 2 * t) * y1 - t * t * u * w * m[i + 1]!
  })
}
export const curves: Kernel = {
  id: 'curves', name: trLater('곡선'), kind: 'adjust', params: [], shows: 'curve', note: trLater('선을 눌러 점을 더하고 끕니다. 점을 두 번 누르면 없앱니다.'),
  sample: { curve: [[0, 0], [70, 45], [190, 222], [255, 255]] }, run: (s, { curve }) => s.each(byTable(curveTable(curve)))
}
