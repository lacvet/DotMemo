import { byTable, tableOf } from './sheet'
import type { Kernel } from './types'
import { trLater } from '../../../../../../shared/i18n'

export const levelTable = (black: number, middle: number, white: number): Uint8ClampedArray => {
  const wide = Math.max(1, white - black)
  return tableOf((v) => 255 * Math.max(0, Math.min(1, (v - black) / wide)) ** (100 / middle))
}
/** 가장 어두운 점과 밝은 점을 0.4%씩 버리고 남은 끝 */
export function endsOf(histogram: ArrayLike<number>): { black: number; white: number } {
  const all = Array.from(histogram)
  const few = all.reduce((a, b) => a + b, 0) * 0.004
  const from = (list: number[]): number => {
    let sum = 0
    return Math.max(0, list.findIndex((v) => (sum += v) > few))
  }
  const [black, white] = [from(all), 255 - from(all.toReversed())]
  return white - black < 2 ? { black: 0, white: 255 } : { black, white }
}
export const levels: Kernel = {
  id: 'levels', name: trLater('레벨'), kind: 'adjust', shows: 'levels',
  params: [
    { key: 'black', label: trLater('검정'), min: 0, max: 254, first: 0 }, { key: 'middle', label: trLater('가운데'), min: 20, max: 300, first: 100, unit: '%' },
    { key: 'white', label: trLater('흰색'), min: 1, max: 255, first: 255 }
  ],
  sample: { n: { black: 24, middle: 125, white: 225 } }, run: (s, { n }) => s.each(byTable(levelTable(n['black']!, n['middle']!, n['white']!)))
}
