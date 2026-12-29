/*
 * 모자이크. Pinta의 PixelateEffect를 따르되, 네 모서리의 점 대신 칸 안의 모든 점을 평균한다.
 * Copyright (C) dotPDN LLC, Rick Brewster, Tom Jackson, and contributors. Ported to Pinta by Marco Rolappe. MIT, vendor/pinta-license.txt
 */
import type { Dots } from './sheet'
import type { Kernel } from './types'
import { trLater } from '../../../../../../shared/i18n'

/** x와 y는 이 장의 왼쪽 위가 있는 그림의 자리. 나누어 계산해도 칸이 어긋나지 않는다 */
export function cells(from: Dots, to: Dots, w: number, size: number, x: number, y: number): void {
  const h = from.length / 4 / w
  const [left, top] = [Math.floor(x / size), Math.floor(y / size)]
  const cols = Int32Array.from({ length: w }, (_, i) => Math.floor((x + i) / size) - left)
  const wide = cols[w - 1]! + 1
  const sum = new Float64Array(wide * (Math.floor((y + h - 1) / size) - top + 1) * 5)
  const each = (fn: (i: number, k: number) => void): void => {
    for (let r = 0, i = 0; r < h; r++) {
      const row = (Math.floor((y + r) / size) - top) * wide
      for (let c = 0; c < w; c++, i += 4) fn(i, (row + cols[c]!) * 5)
    }
  }
  each((i, k) => {
    const a = from[i + 3]!
    sum[k]! += from[i]! * a
    sum[k + 1]! += from[i + 1]! * a
    sum[k + 2]! += from[i + 2]! * a
    sum[k + 3]! += a
    sum[k + 4]!++
  })
  each((i, k) => {
    const a = sum[k + 3]! || 1
    to[i] = sum[k]! / a
    to[i + 1] = sum[k + 1]! / a
    to[i + 2] = sum[k + 2]! / a
    to[i + 3] = sum[k + 3]! / sum[k + 4]!
  })
}
export const pixels: Kernel = {
  id: 'pixels', name: trLater('모자이크'), kind: 'more', params: [{ key: 'size', label: trLater('칸의 크기'), min: 2, max: 100, first: 12, unit: 'px' }],
  sample: { n: { size: 24 } }, pad: ({ n }) => n['size']!, note: trLater('개인정보를 가리는 데에는 쓰지 마세요. 글자를 맞혀 볼 수 있습니다. 아래의 ‘가리기’를 쓰세요.'),
  run: (s, { n }) => s.each((from, to) => cells(from, to, s.w, Math.max(1, s.len(n['size']!)), s.len(s.at.x), s.len(s.at.y)))
}
