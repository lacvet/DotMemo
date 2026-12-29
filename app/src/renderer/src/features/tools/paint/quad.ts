/** 비스듬히 찍힌 네모를 바로 세우는 계산. 네 점은 왼쪽 위부터 시계 방향이다 */
import type { Point } from '../common/annotate/model'

export type Quad = readonly [Point, Point, Point, Point]
/** 원근 변환. (x, y)는 (m0x+m1y+m2, m3x+m4y+m5) / (m6x+m7y+1)로 간다 */
export type Lens = readonly number[]

/** 네 점의 짝으로 변환을 구한다. 겹치거나 한 줄에 놓여 구할 수 없으면 null */
export function solve(from: Quad, to: Quad): Lens | null {
  const rows = from.flatMap(({ x, y }, i) => {
    const { x: u, y: v } = to[i]!
    return [[x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]]
  })
  for (let i = 0; i < 8; i++) {
    let best = i
    for (let r = i + 1; r < 8; r++) if (Math.abs(rows[r]![i]!) > Math.abs(rows[best]![i]!)) best = r
    ;[rows[i], rows[best]] = [rows[best]!, rows[i]!]
    const lead = rows[i]![i]!
    if (Math.abs(lead) < 1e-9) return null
    for (let r = 0; r < 8; r++) {
      if (r === i) continue
      const by = rows[r]![i]! / lead
      if (by) for (let k = i; k < 9; k++) rows[r]![k]! -= by * rows[i]![k]!
    }
  }
  return rows.map((r, i) => r[8]! / r[i]!)
}
export function through(m: Lens, x: number, y: number): Point {
  const d = m[6]! * x + m[7]! * y + 1
  return { x: (m[0]! * x + m[1]! * y + m[2]!) / d, y: (m[3]! * x + m[4]! * y + m[5]!) / d }
}
export const rectQuad = (x: number, y: number, w: number, h: number): Quad => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }]
/** 네 점이 차례대로 놓인 볼록한 네모인지. 꼬였거나 안으로 꺾였으면 펼 수 없다 */
export const isConvex = (q: Quad): boolean => q.every((p, i) => {
  const [a, b] = [q[(i + 1) % 4]!, q[(i + 2) % 4]!]
  return (a.x - p.x) * (b.y - a.y) - (a.y - p.y) * (b.x - a.x) > 1
})

type V3 = readonly [number, number, number]
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
/** 변의 길이로 잰 비율에서 이보다 벗어난 답은 믿지 않는다 */
const DOUBT = 1.7

/**
 * 종이의 가로를 세로로 나눈 비율. 비스듬히 찍으면 먼 쪽이 짧아져 변의 길이만으로는 알 수 없다.
 * 사진의 가운데로 렌즈가 향했다고 보고 푼다(Zhang과 He, Whiteboard Scanning and Image Enhancement, 2004).
 * 잘라 낸 사진처럼 가정이 맞지 않아 엉뚱한 답이 나오면 변의 길이로 잰 것을 쓴다
 */
export function ratioOf(q: Quad, doc: { w: number; h: number }): number {
  const long = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y)
  const plain = Math.max(long(q[0], q[1]), long(q[3], q[2])) / Math.max(long(q[0], q[3]), long(q[1], q[2]))
  // 값이 너무 커지지 않게 그림의 크기로 나눈다
  const unit = Math.max(doc.w, doc.h)
  const [m1, m2, m4, m3] = q.map((p): V3 => [(p.x - doc.w / 2) / unit, (p.y - doc.h / 2) / unit, 1]) as [V3, V3, V3, V3]
  const k2 = dot(cross(m1, m4), m3) / dot(cross(m2, m4), m3)
  const k3 = dot(cross(m1, m4), m2) / dot(cross(m3, m4), m2)
  const n2 = m2.map((v, i) => k2 * v - m1[i]!) as unknown as V3
  const n3 = m3.map((v, i) => k3 * v - m1[i]!) as unknown as V3
  const ff = -(n2[0] * n3[0] + n2[1] * n3[1]) / (n2[2] * n3[2])
  // 한쪽으로만 기울었으면 렌즈의 초점 거리를 알 수 없다
  if (!(ff > 0.05 && ff < 100) || Math.abs(n2[2] * n3[2]) < 1e-4) return plain
  const size = (n: V3): number => Math.sqrt((n[0] * n[0] + n[1] * n[1]) / ff + n[2] * n[2])
  const ratio = size(n2) / size(n3)
  return ratio > plain / DOUBT && ratio < plain * DOUBT ? ratio : plain
}
/** 편 그림의 크기. 가장 긴 변의 점을 줄이지 않는다 */
export function flatSize(q: Quad, doc: { w: number; h: number }): { w: number; h: number } {
  const long = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y)
  const w = Math.max(long(q[0], q[1]), long(q[3], q[2]))
  const h = Math.max(long(q[0], q[3]), long(q[1], q[2]))
  const ratio = ratioOf(q, doc)
  const [fw, fh] = w / h < ratio ? [h * ratio, h] : [w, w / ratio]
  return { w: Math.max(1, Math.round(fw)), h: Math.max(1, Math.round(fh)) }
}

export interface Dots {
  data: Uint8ClampedArray
  width: number
  height: number
}
/**
 * 편 그림의 한 조각(왼쪽 위가 x0, y0)을 채운다. m은 편 그림의 자리를 원래 그림의 자리로 보낸다.
 * 점의 가운데끼리 맞추고, 가장자리 밖은 끝 점을 늘인다
 */
export function warpInto(out: Dots, x0: number, y0: number, src: Dots, m: Lens): void {
  const { data: s, width: W, height: H } = src
  const { data: o, width, height } = out
  const [m0, m1, m2, m3, m4, m5, m6, m7] = m as unknown as [number, number, number, number, number, number, number, number]
  for (let y = 0, k = 0; y < height; y++) {
    const py = y0 + y + 0.5
    for (let x = 0; x < width; x++, k += 4) {
      const px = x0 + x + 0.5
      const d = m6 * px + m7 * py + 1
      const u = Math.max(0, Math.min(W - 1, (m0 * px + m1 * py + m2) / d - 0.5))
      const v = Math.max(0, Math.min(H - 1, (m3 * px + m4 * py + m5) / d - 0.5))
      const [a, b] = [u | 0, v | 0]
      const [f, t] = [u - a, v - b]
      const i = (b * W + a) * 4
      const right = a < W - 1 ? 4 : 0
      const down = b < H - 1 ? W * 4 : 0
      const [p, q, r, z] = [i, i + right, i + down, i + down + right]
      let [wp, wq, wr, wz] = [(1 - f) * (1 - t), f * (1 - t), (1 - f) * t, f * t]
      const [ap, aq, ar, az] = [s[p + 3]!, s[q + 3]!, s[r + 3]!, s[z + 3]!]
      if ((ap & aq & ar & az) !== 255) {
        // 비치는 점의 색이 섞여 들지 않게 불투명한 만큼만 친다
        ;[wp, wq, wr, wz] = [wp * ap, wq * aq, wr * ar, wz * az]
        const sum = wp + wq + wr + wz
        if (!sum) continue
        o[k + 3] = sum
        ;[wp, wq, wr, wz] = [wp / sum, wq / sum, wr / sum, wz / sum]
      } else o[k + 3] = 255
      o[k] = s[p]! * wp + s[q]! * wq + s[r]! * wr + s[z]! * wz
      o[k + 1] = s[p + 1]! * wp + s[q + 1]! * wq + s[r + 1]! * wr + s[z + 1]! * wz
      o[k + 2] = s[p + 2]! * wp + s[q + 2]! * wq + s[r + 2]! * wr + s[z + 2]! * wz
    }
  }
}
/** CSS의 matrix3d로. 왼쪽 위가 축이다 */
export const cssOf = (m: Lens): string => `matrix3d(${[m[0], m[3], 0, m[6], m[1], m[4], 0, m[7], 0, 0, 1, 0, m[2], m[5], 0, 1].join()})`
