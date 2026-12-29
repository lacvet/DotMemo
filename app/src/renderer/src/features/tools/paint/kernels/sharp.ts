import { spread } from './blur'
import type { Dots } from './sheet'
import type { Kernel } from './types'
import { trLater } from '../../../../../../shared/i18n'

/** 흐린 그림과 다른 만큼을 더한다 */
export function sharpen(from: Dots, soft: Dots, to: Dots, much: number): void {
  for (let i = 0; i < from.length; i += 4) {
    for (let j = i; j < i + 3; j++) to[j] = from[j]! + (from[j]! - soft[j]!) * much
  }
}
export const sharp: Kernel = {
  id: 'sharp', name: trLater('선명하게'), kind: 'effect',
  params: [{ key: 'much', label: trLater('세기'), min: 0, max: 300, first: 100, unit: '%' }, { key: 'far', label: trLater('반지름'), min: 1, max: 10, first: 2, unit: 'px' }],
  sample: { n: { much: 220 } }, pad: ({ n }) => spread(n['far']!),
  run(s, { n }) {
    const soft = s.filtered(`blur(${s.len(n['far']!)}px)`).getImageData(0, 0, s.w, s.h).data
    return s.each((from, to) => sharpen(from, soft, to, n['much']! / 100))
  }
}
