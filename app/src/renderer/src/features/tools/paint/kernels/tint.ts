/*
 * 세피아와 포스터화. 세피아는 Chromium의 필터를 쓰고, 포스터화의 표는 Pinta의 PosterizePixel을 옮겼다.
 * Copyright (C) dotPDN LLC, Rick Brewster, Tom Jackson, and contributors. Ported to Pinta by Krzysztof Marecki. MIT, vendor/pinta-license.txt
 */
import { byTable } from './sheet'
import type { Kernel } from './types'
import { trLater } from '../../../../../../shared/i18n'

export const sepia: Kernel = {
  id: 'sepia', name: trLater('세피아'), kind: 'more', params: [{ key: 'much', label: trLater('세기'), min: 0, max: 100, first: 100, unit: '%' }],
  run: (s, { n }) => s.filtered(`sepia(${n['much']}%)`).canvas
}
/** 색마다 count가지 밝기만 남긴다 */
export function posterTable(count: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(256)
  for (let i = 0, step = 0, over = 0; i < 256; i++) {
    out[i] = Math.floor((255 * step) / (count - 1))
    over += count
    if (over > 255) {
      over -= 255
      step++
    }
  }
  return out
}
export const poster: Kernel = {
  id: 'poster', name: trLater('포스터화'), kind: 'more', params: [{ key: 'count', label: trLater('색 단계'), min: 2, max: 32, first: 6 }], sample: { n: { count: 4 } },
  run: (s, { n }) => s.each(byTable(posterTable(n['count']!)))
}
