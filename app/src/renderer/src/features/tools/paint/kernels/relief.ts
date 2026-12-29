/*
 * 가장자리 찾기와 양각. Pinta의 EdgeDetectEffect, EmbossEffect, ColorDifference를 옮겼다. 그림의 끝에서는 끝의 점을 되풀이해 읽어 테두리가 생기지 않게 했다.
 * Copyright (C) dotPDN LLC, Rick Brewster, Tom Jackson, and contributors. Ported to Pinta by Krzysztof Marecki, Marco Rolappe. MIT, vendor/pinta-license.txt
 */
import type { Dots } from './sheet'
import type { Kernel, Param } from './types'
import { trLater } from '../../../../../../shared/i18n'

/** 마주 보는 두 점의 차이에 곱할 값. 가운데에서 ↖, ↑, ↗, ← 의 차례 */
function weights(angle: number): readonly [number, number, number, number] {
  const a = (angle * Math.PI) / 180
  return [Math.cos(a + Math.PI / 4), Math.cos(a + Math.PI / 2), Math.cos(a + (Math.PI * 3) / 4), Math.cos(a)]
}
/** 점마다 angle 쪽으로 밝아지는 만큼을 fn에 넘긴다. i는 점의 자리 */
function slopes(from: Dots, w: number, angle: number, fn: (i: number, at: (channel: number) => number) => void): void {
  const h = from.length / 4 / w
  const [a, b, c, d] = weights(angle)
  let [n, m, s] = [0, 0, 0]
  let [l, x, r] = [0, 0, 0]
  const at = (k: number): number =>
    a * (from[n + l + k]! - from[s + r + k]!) + b * (from[n + x + k]! - from[s + x + k]!) +
    c * (from[n + r + k]! - from[s + l + k]!) + d * (from[m + l + k]! - from[m + r + k]!)
  for (let y = 0; y < h; y++) {
    n = Math.max(0, y - 1) * w * 4
    m = y * w * 4
    s = Math.min(h - 1, y + 1) * w * 4
    for (let i = 0; i < w; i++) {
      l = Math.max(0, i - 1) * 4
      x = i * 4
      r = Math.min(w - 1, i + 1) * 4
      fn(m + x, at)
    }
  }
}
export function edgesOf(from: Dots, to: Dots, w: number, angle: number): void {
  slopes(from, w, angle, (i, at) => {
    to[i] = at(0)
    to[i + 1] = at(1)
    to[i + 2] = at(2)
  })
}
export function embossed(from: Dots, to: Dots, w: number, angle: number): void {
  slopes(from, w, angle, (i, at) => { to[i] = to[i + 1] = to[i + 2] = 128 + (at(0) * 77 + at(1) * 150 + at(2) * 29) / 256 })
}
const ANGLE = (first: number): Param => ({ key: 'angle', label: trLater('각도'), min: 0, max: 360, first, unit: '°' })
export const edges: Kernel = {
  id: 'edges', name: trLater('가장자리 찾기'), kind: 'more', params: [ANGLE(45)], pad: () => 2, run: (s, { n }) => s.each((from, to) => edgesOf(from, to, s.w, n['angle']!))
}
export const emboss: Kernel = {
  id: 'emboss', name: trLater('양각'), kind: 'more', params: [ANGLE(45)], pad: () => 2, run: (s, { n }) => s.each((from, to) => embossed(from, to, s.w, n['angle']!))
}
