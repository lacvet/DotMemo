/*
 * 연필 스케치. Pinta의 PencilSketchEffect를 옮겼다.
 * Copyright (C) dotPDN LLC, Rick Brewster, Tom Jackson, and contributors. Ported to Pinta by Jonathan Pobst. MIT, vendor/pinta-license.txt
 */
import { spread } from './blur'
import { brightTable } from './bright'
import type { Dots } from './sheet'
import type { Kernel } from './types'
import { trLater } from '../../../../../../shared/i18n'

const gray = (d: Dots, i: number): number => (d[i]! * 77 + d[i + 1]! * 150 + d[i + 2]! * 29) >> 8
/** 둘레보다 어두운 곳만 남는다. 흐린 그림을 뒤집어 색상 닷지로 섞은 것과 같다 */
export function sketched(from: Dots, soft: Dots, to: Dots, table: ArrayLike<number>): void {
  for (let i = 0; i < from.length; i += 4) {
    const around = table[gray(soft, i)]!
    to[i] = to[i + 1] = to[i + 2] = around ? (gray(from, i) * 255) / around : 255
  }
}
export const sketch: Kernel = {
  id: 'sketch', name: trLater('연필 스케치'), kind: 'more',
  params: [{ key: 'tip', label: trLater('연필 굵기'), min: 1, max: 20, first: 4, unit: 'px' }, { key: 'dark', label: trLater('진하기'), min: -20, max: 20, first: 0 }],
  sample: { n: { tip: 12 } }, pad: ({ n }) => spread(n['tip']!),
  run(s, { n }) {
    const soft = s.filtered(`blur(${s.len(n['tip']!)}px)`).getImageData(0, 0, s.w, s.h).data
    return s.each((from, to) => sketched(from, soft, to, brightTable(n['dark']!, -n['dark']!)))
  }
}
