import { describe, expect, it } from 'vitest'
import {
  combine, contract, expand, feather, fromColor, fromRect, invert, type Mask, outline, shifted, valueAt
} from '../../../../src/renderer/src/features/tools/paint/vendor/selection-mask'

const rect = (x: number, y: number, w: number, h: number): Mask => fromRect(x, y, w, h, 40, 30)!
/** 고른 점의 수 */
const count = (m: Mask | null): number => (m ? m.data.reduce((n, v) => n + (v ? 1 : 0), 0) : 0)
const boxOf = (m: Mask | null): number[] | null => m && [m.x, m.y, m.width, m.height]

describe('고른 곳', () => {
  it('더하고 빼고 겹친 곳만 남긴다', () => {
    const [a, b] = [rect(2, 2, 10, 10), rect(8, 8, 10, 10)]
    expect([count(combine(a, b, 'add')), boxOf(combine(a, b, 'add'))]).toEqual([184, [2, 2, 16, 16]])
    expect(count(combine(a, b, 'subtract'))).toBe(84)
    expect(boxOf(combine(a, b, 'intersect'))).toEqual([8, 8, 4, 4])
    expect(combine(a, b, 'replace')).toEqual(b)
    expect(combine(a, rect(20, 20, 3, 3), 'intersect')).toBeNull()
    expect(combine(a, a, 'subtract')).toBeNull()
    expect(combine(null, a, 'add')).toEqual(a)
    expect(combine(null, a, 'subtract')).toBeNull()
  })
  it('그림 밖은 고르지 않는다', () => {
    expect(boxOf(rect(-5, -5, 10, 10))).toEqual([0, 0, 5, 5])
    expect(fromRect(50, 50, 5, 5, 40, 30)).toBeNull()
  })
  it('뒤집고, 다시 뒤집으면 처음과 같다', () => {
    const a = rect(5, 5, 10, 10)
    const b = invert(a, 40, 30)
    expect([count(b), valueAt(b!, 7, 7), valueAt(b!, 0, 0)]).toEqual([1100, 0, 255])
    expect(invert(b, 40, 30)).toEqual(a)
  })
  it('넓히고 좁힌다. 흐리게 하면 가장자리만 옅어진다', () => {
    const a = rect(10, 10, 10, 10)
    expect(boxOf(expand(a, 2, 40, 30))).toEqual([8, 8, 14, 14])
    expect(boxOf(contract(a, 2, 40, 30))).toEqual([12, 12, 6, 6])
    const f = feather(a, 3, 40, 30)!
    expect(valueAt(f, 15, 15)).toBeGreaterThan(200)
    expect(valueAt(f, 9, 15)).toBeGreaterThan(0)
    expect(valueAt(f, 9, 15)).toBeLessThan(255)
  })
  it('둘레의 선분은 사각형이면 넷이다', () => {
    const lines = outline(rect(3, 4, 6, 5))
    expect(lines.length).toBe(16)
    const xs = Array.from(lines).filter((_, i) => i % 2 === 0)
    expect([Math.min(...xs), Math.max(...xs)]).toEqual([3, 9])
  })
  it('비슷한 색을 고른다. 이어진 곳만이거나 그림 전체이다', () => {
    const w = 8
    const dots = new Uint8ClampedArray(w * 4 * 4).fill(255)
    // 가운데 두 줄이 검은 벽이다
    for (let y = 0; y < 4; y++) for (const x of [3, 4]) dots.set([0, 0, 0, 255], (y * w + x) * 4)
    const white = [255, 255, 255, 255] as const
    expect(count(fromColor(dots, w, 4, white, 10, { x: 0, y: 0 }))).toBe(12)
    expect(count(fromColor(dots, w, 4, white, 10, null))).toBe(24)
  })
  it('옮기면 그림 밖으로 나간 것은 잘린다', () => {
    expect(boxOf(shifted(rect(30, 20, 8, 8), 6, 6, 40, 30))).toEqual([36, 26, 4, 4])
  })
})
