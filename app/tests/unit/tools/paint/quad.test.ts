import { describe, expect, it } from 'vitest'
import { placesOf } from '../../../../src/renderer/src/features/tools/paint/joint'
import { type Dots, flatSize, isConvex, type Quad, ratioOf, rectQuad, solve, through, warpInto } from '../../../../src/renderer/src/features/tools/paint/quad'

/** 가로 w, 세로 h인 종이를 기울여 찍은 사진의 네 점. 초점 거리는 사진 폭의 f배다 */
function photo(w: number, h: number, tilt: number, spin: number, f = 1.1): Quad {
  const doc = { w: 2000, h: 1500 }
  return rectQuad(-w / 2, -h / 2, w, h).map(({ x, y }) => {
    const [cx, sx, cy, sy] = [Math.cos(tilt), Math.sin(tilt), Math.cos(spin), Math.sin(spin)]
    const [x1, z1] = [x * cy, x * sy]
    const [y2, z2] = [y * cx - z1 * sx, y * sx + z1 * cx]
    const depth = 3 + z2
    return { x: doc.w / 2 + (x1 / depth) * f * doc.w, y: doc.h / 2 + (y2 / depth) * f * doc.w }
  }) as unknown as Quad
}
const DOC = { w: 2000, h: 1500 }
describe('원근', () => {
  it('네 점을 정한 자리로 보낸다', () => {
    const q: Quad = [{ x: 222, y: 148 }, { x: 1010, y: 86 }, { x: 1074, y: 690 }, { x: 168, y: 618 }]
    const m = solve(rectQuad(0, 0, 800, 600), q)!
    rectQuad(0, 0, 800, 600).forEach((p, i) => {
      const at = through(m, p.x, p.y)
      expect(at.x).toBeCloseTo(q[i]!.x, 6)
      expect(at.y).toBeCloseTo(q[i]!.y, 6)
    })
  })
  it('겹친 점으로는 풀지 못하고, 엇갈린 네모를 알아본다', () => {
    const p = { x: 5, y: 5 }
    expect(solve([p, p, p, p], rectQuad(0, 0, 10, 10))).toBeNull()
    const [a, b, c, d] = rectQuad(0, 0, 10, 10)
    expect(isConvex([a, b, c, d])).toBe(true)
    expect(isConvex([a, c, b, d])).toBe(false)
    expect(isConvex([a, b, { x: 2, y: 2 }, d])).toBe(false)
  })
  it('비스듬히 찍은 종이의 비율을 되찾는다', () => {
    for (const [w, h] of [[1.41, 1], [1, 1.41], [1.6, 0.9]] as const) {
      expect(ratioOf(photo(w, h, 0.5, 0.35), DOC), `${w}:${h}`).toBeCloseTo(w / h, 2)
    }
  })
  it('바로 찍었거나 한쪽으로만 기울었으면 변의 길이로 잰다', () => {
    expect(ratioOf(rectQuad(100, 100, 400, 200), DOC)).toBeCloseTo(2)
    expect(ratioOf(photo(1, 1, 0.5, 0), DOC)).toBeGreaterThan(0.9)
  })
  it('편 그림은 가장 긴 변보다 작아지지 않는다', () => {
    const q = photo(1.41, 1, 0.5, 0.35)
    const s = flatSize(q, DOC)
    expect(s.w).toBeGreaterThanOrEqual(Math.floor(Math.hypot(q[0].x - q[1].x, q[0].y - q[1].y)))
    expect(s.h).toBeGreaterThanOrEqual(Math.floor(Math.hypot(q[1].x - q[2].x, q[1].y - q[2].y)))
    expect(flatSize(rectQuad(0, 0, 300, 200), DOC)).toEqual({ w: 300, h: 200 })
  })
})
describe('점 옮겨 담기', () => {
  const make = (width: number, height: number, f: (x: number, y: number) => number[]): Dots => {
    const data = new Uint8ClampedArray(width * height * 4)
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.set(f(x, y), (y * width + x) * 4)
    return { data, width, height }
  }
  it('바로 놓인 네모는 점이 하나도 바뀌지 않는다', () => {
    const src = make(40, 30, (x, y) => [x * 6, y * 8, (x * y) % 256, 255])
    const out = make(40, 30, () => [0, 0, 0, 0])
    warpInto(out, 0, 0, src, solve(rectQuad(0, 0, 40, 30), rectQuad(0, 0, 40, 30))!)
    expect(out.data).toEqual(src.data)
  })
  it('나누어 채운 조각이 한 번에 채운 것과 같다', () => {
    const src = make(60, 60, (x, y) => [x * 4, y * 4, 90, 255])
    const m = solve(rectQuad(0, 0, 50, 40), [{ x: 6, y: 4 }, { x: 52, y: 9 }, { x: 57, y: 55 }, { x: 3, y: 48 }])!
    const whole = make(50, 40, () => [0, 0, 0, 0])
    warpInto(whole, 0, 0, src, m)
    const part = make(20, 15, () => [0, 0, 0, 0])
    warpInto(part, 30, 25, src, m)
    for (let y = 0; y < 15; y++) expect(part.data.slice(y * 80, y * 80 + 80)).toEqual(whole.data.slice(((y + 25) * 50 + 30) * 4, ((y + 25) * 50 + 50) * 4))
  })
  it('비치는 점의 색은 섞이지 않는다', () => {
    const src = make(4, 1, (x) => (x < 2 ? [200, 0, 0, 255] : [0, 255, 0, 0]))
    const out = make(8, 1, () => [0, 0, 0, 0])
    warpInto(out, 0, 0, src, solve(rectQuad(0, 0, 8, 1), rectQuad(0, 0, 4, 1))!)
    for (let i = 0; i < out.data.length; i += 4) if (out.data[i + 3]) expect([...out.data.slice(i, i + 3)]).toEqual([200, 0, 0])
  })
})
describe('이어 붙이는 자리', () => {
  const sizes = [{ w: 300, h: 200 }, { w: 100, h: 100 }, { w: 50, h: 400 }]
  it('높이를 기준 그림에 맞춰 옆으로 잇는다', () => {
    expect(placesOf(sizes, 0, { down: false, gap: 10, fit: true })).toEqual({
      boxes: [{ x: 0, y: 0, w: 300, h: 200 }, { x: 310, y: 0, w: 200, h: 200 }, { x: 520, y: 0, w: 25, h: 200 }], w: 545, h: 200
    })
  })
  it('기준 그림이 가운데에 있어도 크기를 바꾸지 않는다', () => {
    expect(placesOf(sizes, 1, { down: true, gap: 0, fit: true }).boxes)
      .toEqual([{ x: 0, y: 0, w: 100, h: 67 }, { x: 0, y: 67, w: 100, h: 100 }, { x: 0, y: 167, w: 100, h: 800 }])
  })
  it('맞추지 않으면 제 크기로 놓는다', () => {
    expect(placesOf(sizes, 0, { down: false, gap: 0, fit: false })).toMatchObject({ w: 450, h: 400 })
  })
})
