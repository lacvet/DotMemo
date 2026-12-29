/*
 * 테두리 두르기. Pinta의 OutlineObjectEffect(MIT, vendor/pinta-license.txt)의 모습을 따르고, 점마다 둘레를 뒤지는 대신 거리를 한 번에 구한다.
 * 거리는 Felzenszwalb와 Huttenlocher(2012)의 방법으로 세로와 가로를 따로 푼다.
 */
import type { Dots } from './sheet'
import type { Kernel } from './types'
import { trLater } from '../../../../../../shared/i18n'

const FAR = 1e9
/** 이보다 불투명하면 모양의 안으로 본다 */
const INSIDE = 128

/** 점마다 가장 가까운 안쪽 점까지의 거리의 제곱 */
export function distances(from: Dots, w: number): Float32Array {
  const h = from.length / 4 / w
  const out = new Float32Array(w * h)
  for (let x = 0; x < w; x++) {
    let d = FAR
    for (let y = 0, i = x; y < h; y++, i += w) out[i] = d = from[i * 4 + 3]! >= INSIDE ? 0 : d + 1
    d = FAR
    for (let y = h - 1, i = y * w + x; y >= 0; y--, i -= w) {
      d = out[i] ? d + 1 : 0
      if (d < out[i]!) out[i] = d
    }
  }
  // 한 줄 안에서 세로 거리를 꼭짓점으로 하는 포물선들의 가장 아래를 따라간다
  const own = new Float64Array(w)
  const at = new Int32Array(w)
  const until = new Float64Array(w + 1)
  for (let y = 0; y < h; y++) {
    const row = y * w
    let k = -1
    for (let x = 0; x < w; x++) {
      const v = out[row + x]!
      if (v >= FAR) continue
      own[x] = v * v
      let cross = -Infinity
      while (k >= 0) {
        const p = at[k]!
        cross = (own[x]! + x * x - own[p]! - p * p) / (2 * (x - p))
        if (cross > until[k]!) break
        k--
      }
      if (k < 0) cross = -Infinity
      at[++k] = x
      until[k] = cross
    }
    if (k < 0) continue
    for (let x = 0, j = 0; x < w; x++) {
      while (j < k && until[j + 1]! < x) j++
      out[row + x] = (x - at[j]!) ** 2 + own[at[j]!]!
    }
  }
  return out
}
/** 거리가 far인 곳까지 칠한다. soft가 1이면 모양에서 멀어질수록 옅어진다 */
export function ring(d: Float32Array, to: Dots, far: number, soft: number, ink: string): void {
  const v = Number.parseInt(ink.slice(1), 16)
  const fade = Math.max(1, far * soft)
  for (let i = 0, j = 0; i < d.length; i++, j += 4) {
    to[j] = v >> 16
    to[j + 1] = (v >> 8) & 255
    to[j + 2] = v & 255
    to[j + 3] = 255 * Math.max(0, Math.min(1, (far + 0.5 - Math.sqrt(d[i]!)) / fade))
  }
}
export const outline: Kernel = {
  id: 'outline', name: trLater('테두리 두르기'), kind: 'more', inked: true,
  params: [{ key: 'far', label: trLater('두께'), min: 1, max: 60, first: 8, unit: 'px' }, { key: 'soft', label: trLater('번짐'), min: 0, max: 100, first: 0, unit: '%' }],
  pad: ({ n }) => n['far']! + 2, note: trLater('배경이 비치는 레이어의 모양을 따라 주 색으로 두릅니다. 배경 지우기를 먼저 하세요.'),
  run(s, { n, ink }) {
    if (s.solid) return s.filtered('none').canvas
    const c = s.each((from, to) => ring(distances(from, s.w), to, s.len(n['far']!), n['soft']! / 100, ink))
    c.getContext('2d')!.drawImage(s.g.canvas, 0, 0)
    return c
  }
}
