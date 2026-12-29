import { describe, expect, it } from 'vitest'
import { timesFor } from '../../../../src/renderer/src/features/tools/paint/kernels/average'
import { noisy } from '../../../../src/renderer/src/features/tools/paint/kernels/noise'
import { distances, ring } from '../../../../src/renderer/src/features/tools/paint/kernels/outline'
import { cells } from '../../../../src/renderer/src/features/tools/paint/kernels/pixels'
import { edgesOf, embossed } from '../../../../src/renderer/src/features/tools/paint/kernels/relief'
import { sketched } from '../../../../src/renderer/src/features/tools/paint/kernels/sketch'
import { posterTable } from '../../../../src/renderer/src/features/tools/paint/kernels/tint'

type Dots = Uint8ClampedArray<ArrayBuffer>
const make = (w: number, h: number, f: (x: number, y: number) => number[]): Dots => {
  const out = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out.set(f(x, y), (y * w + x) * 4)
  return out
}
const at = (d: Dots, w: number, x: number, y: number): number[] => [...d.slice((y * w + x) * 4, (y * w + x) * 4 + 4)]
const bump = (x: number, y: number): number[] => [(x * 37 + y * 11) % 256, (x * y) % 256, (x + y * 5) % 256, 255]
/** 그림의 한 조각만 떼어 계산해도 온 그림에서 계산한 것과 같은지. pad는 둘레의 여유 */
function samePart(run: (from: Dots, to: Dots, w: number, x: number, y: number) => void, pad: number): void {
  const [w, h] = [64, 48]
  const whole = make(w, h, bump)
  const all = whole.slice()
  run(whole, all, w, 0, 0)
  const [x0, y0, pw, ph] = [21 - pad, 13 - pad, 20 + pad * 2, 15 + pad * 2]
  const part = make(pw, ph, (x, y) => bump(x + x0, y + y0))
  const got = part.slice()
  run(part, got, pw, x0, y0)
  for (let y = pad; y < pad + 15; y++) for (let x = pad; x < pad + 20; x++) expect(at(got, pw, x, y)).toEqual(at(all, w, x + x0, y + y0))
}

describe('모자이크', () => {
  it('칸 안은 평균 한 색이고, 비치는 점의 색은 섞이지 않는다', () => {
    const from = make(4, 2, (x) => (x === 0 ? [200, 0, 0, 255] : x === 1 ? [0, 255, 0, 0] : [10, 20, 30, 255]))
    const to = from.slice()
    cells(from, to, 4, 2, 0, 0)
    expect(at(to, 4, 0, 0)).toEqual([200, 0, 0, 128])
    expect(at(to, 4, 1, 1)).toEqual([200, 0, 0, 128])
    expect(at(to, 4, 3, 1)).toEqual([10, 20, 30, 255])
  })
  it('나누어 계산해도 칸이 어긋나지 않는다', () => samePart((f, t, w, x, y) => cells(f, t, w, 7, x, y), 7))
})
describe('가장자리 찾기와 양각', () => {
  it('고른 색에는 아무것도 없고, 그림의 끝에 테두리가 생기지 않는다', () => {
    const from = make(5, 5, () => [90, 90, 90, 255])
    const [a, b] = [from.slice(), from.slice()]
    edgesOf(from, a, 5, 30)
    embossed(from, b, 5, 30)
    for (let i = 0; i < 25; i++) {
      expect([...a.slice(i * 4, i * 4 + 4)]).toEqual([0, 0, 0, 255])
      expect([...b.slice(i * 4, i * 4 + 4)]).toEqual([128, 128, 128, 255])
    }
  })
  it('각도를 반대로 돌리면 반대쪽 가장자리가 보인다', () => {
    const from = make(8, 3, (x) => (x > 2 && x < 6 ? [255, 255, 255, 255] : [0, 0, 0, 255]))
    const find = (angle: number): number[] => {
      const to = from.slice()
      edgesOf(from, to, 8, angle)
      return [0, 1, 2, 3, 4, 5, 6, 7].filter((x) => at(to, 8, x, 1)[0]! > 100)
    }
    expect(find(0)).toEqual([5, 6])
    expect(find(180)).toEqual([2, 3])
  })
  it('나누어 계산해도 같다', () => {
    samePart((f, t, w) => edgesOf(f, t, w, 45), 1)
    samePart((f, t, w) => embossed(f, t, w, 200), 1)
  })
})
describe('테두리', () => {
  it('거리가 하나씩 견주어 구한 것과 같다', () => {
    const [w, h] = [23, 17]
    const inside = (x: number, y: number): boolean => (x * 7 + y * 13) % 41 === 0
    const got = distances(make(w, h, (x, y) => [0, 0, 0, inside(x, y) ? 255 : 0]), w)
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let best = Infinity
        for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) if (inside(u, v)) best = Math.min(best, (u - x) ** 2 + (v - y) ** 2)
        expect(got[y * w + x], `${x},${y}`).toBe(best)
      }
    }
  })
  it('빈 레이어에는 아무것도 두르지 않고, 두께만큼만 두른다', () => {
    const empty = make(9, 9, () => [0, 0, 0, 0])
    const to = empty.slice()
    ring(distances(empty, 9), to, 3, 0, '#3366ff')
    expect(to.filter((_, i) => i % 4 === 3).every((a) => a === 0)).toBe(true)
    const dot = make(9, 1, (x) => [9, 9, 9, x === 4 ? 255 : 0])
    const out = dot.slice()
    ring(distances(dot, 9), out, 2, 0, '#3366ff')
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8].map((x) => at(out, 9, x, 0)[3])).toEqual([0, 0, 128, 255, 255, 255, 128, 0, 0])
    expect(at(out, 9, 3, 0)).toEqual([51, 102, 255, 255])
  })
})
describe('그 밖의 효과', () => {
  it('둘레와 밝기가 같은 곳은 흰 종이로 남는다', () => {
    const from = make(2, 1, (x) => (x ? [60, 60, 60, 255] : [120, 120, 120, 255]))
    const soft = make(2, 1, () => [120, 120, 120, 255])
    const to = from.slice()
    sketched(from, soft, to, Array.from({ length: 256 }, (_, i) => i))
    expect([at(to, 2, 0, 0), at(to, 2, 1, 0)]).toEqual([[255, 255, 255, 255], [128, 128, 128, 255]])
  })
  it('잡티는 다시 계산해도, 나누어 계산해도 같고, 평균 밝기를 바꾸지 않는다', () => {
    samePart((f, t, w, x, y) => noisy(f, t, w, x, y, 16, 1, 0.7), 0)
    const from = make(200, 200, () => [128, 128, 128, 255])
    const to = from.slice()
    noisy(from, to, 200, 0, 0, 16, 1, 1)
    const reds = Array.from({ length: 40_000 }, (_, i) => to[i * 4]! - 128)
    const mean = reds.reduce((a, b) => a + b, 0) / reds.length
    expect(Math.abs(mean)).toBeLessThan(0.5)
    expect(Math.sqrt(reds.reduce((a, b) => a + (b - mean) ** 2, 0) / reds.length)).toBeCloseTo(16, 0)
  })
  it('색 단계를 정한 수만큼만 남기고 검정과 흰색은 지킨다', () => {
    for (const n of [2, 4, 7, 32]) {
      const t = posterTable(n)
      expect(new Set(t).size).toBe(n)
      expect([t[0], t[255]]).toEqual([0, 255])
    }
  })
  it('겹치는 수는 한 점보다 벌어지지 않을 만큼이다', () => {
    expect([timesFor(1), timesFor(8), timesFor(9), timesFor(9999)]).toEqual([1, 3, 4, 8])
  })
})
