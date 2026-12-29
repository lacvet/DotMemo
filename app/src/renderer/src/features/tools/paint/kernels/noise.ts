/*
 * 잡티 넣기. Pinta의 AddNoiseEffect를 옮겼다. 무작위 수는 점의 자리로 정해, 나누어 계산하거나 다시 계산해도 같다.
 * Copyright (C) dotPDN LLC, Rick Brewster, Tom Jackson, and contributors. Ported to Pinta by Hanh Pham. MIT, vendor/pinta-license.txt
 */
import type { Dots } from './sheet'
import type { Kernel } from './types'
import { trLater } from '../../../../../../shared/i18n'

const SIZE = 16384
let known: Float32Array | null = null
/** 고르게 뽑으면 정규 분포가 되는 표 */
function bell(): Float32Array {
  if (known) return known
  const heights = Float64Array.from({ length: SIZE }, (_, i) => Math.exp(-(((16 * (i - SIZE / 2)) / SIZE) ** 2) / 2))
  const all = heights.reduce((a, b) => a + b, 0)
  known = new Float32Array(SIZE)
  let sum = 0
  for (let i = 0, j = 0; i < SIZE; i++) {
    sum += (heights[i]! / all) * SIZE
    while (j < sum && j < SIZE) known[j++] = (16 * (i - SIZE / 2)) / SIZE
  }
  return known
}
function mixed(v: number): number {
  let h = Math.imul(v ^ (v >>> 15), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return (h ^ (h >>> 16)) >>> 0
}
/** much는 밝기가 흔들리는 폭(표준편차), color는 색마다 따로 흔들리는 정도 0~1 */
export function noisy(from: Dots, to: Dots, w: number, x: number, y: number, much: number, color: number, cover: number): void {
  const table = bell()
  const most = cover * 65536
  for (let i = 0, n = 0; i < from.length; i += 4, n++) {
    const a = mixed(Math.imul(x + (n % w), 0x9e3779b1) ^ Math.imul(y + Math.floor(n / w), 0x27d4eb2f))
    const b = mixed(a ^ 0x5bd1e995)
    if (b >>> 16 >= most) continue
    const [r, g, u] = [table[a & (SIZE - 1)]!, table[(a >>> 16) & (SIZE - 1)]!, table[b & (SIZE - 1)]!]
    const all = r * 0.299 + g * 0.587 + u * 0.114
    to[i] = from[i]! + (all + (r - all) * color) * much
    to[i + 1] = from[i + 1]! + (all + (g - all) * color) * much
    to[i + 2] = from[i + 2]! + (all + (u - all) * color) * much
  }
}
export const noise: Kernel = {
  id: 'noise', name: trLater('잡티 넣기'), kind: 'more',
  params: [
    { key: 'much', label: trLater('세기'), min: 0, max: 100, first: 32 }, { key: 'color', label: trLater('색'), min: 0, max: 100, first: 100, unit: '%' },
    { key: 'cover', label: trLater('덮는 넓이'), min: 1, max: 100, first: 100, unit: '%' }
  ],
  sample: { n: { much: 70 } }, pad: () => 0,
  // 줄여서 보일 때는 여러 점이 섞여 잡티가 옅어진다
  run: (s, { n }) => s.each((from, to) => noisy(
    from, to, s.w, Math.round(s.len(s.at.x)), Math.round(s.len(s.at.y)), (n['much']! ** 2 / 64) * Math.min(1, s.at.scale), n['color']! / 100, n['cover']! / 100
  ))
}
