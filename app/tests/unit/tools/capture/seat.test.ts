/** 스크롤하는 동안의 창 자리. 읽는 자리와 겹치면 그림에 찍힌다 */
import type { Rectangle } from 'electron'
import { describe, expect, it } from 'vitest'
import type { Monitor } from '../../../../src/main/tools/capture/adapter'
import { RIM, rimOf } from '../../../../src/main/tools/capture/edge'
import { onScreen, seat } from '../../../../src/main/tools/capture/seat'
import { random } from './page'

const monitor = (id: string, x: number, y: number, width: number, height: number, scale = 1, bar = 40): Monitor => ({
  id, bounds: { x, y, width, height }, workArea: { x, y, width, height: height - bar }, width: Math.round(width * scale), height: Math.round(height * scale)
})
const meets = (a: Rectangle, b: Rectangle): boolean => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
const inside = (a: Rectangle, b: Rectangle): boolean => a.x >= b.x && a.y >= b.y && a.x + a.width <= b.x + b.width && a.y + a.height <= b.y + b.height

const A = monitor('a', 0, 0, 1920, 1080, 1.25)
const B = monitor('b', -1280, 100, 1280, 720)

describe('작은 창의 자리', () => {
  it('오른쪽, 왼쪽, 아래, 위 차례로 빈 곳에 앉는다', () => {
    const at = (x: number, y: number, w: number, h: number): Rectangle | null => seat({ x: x * 1.25, y: y * 1.25, w: w * 1.25, h: h * 1.25 }, A, [A])
    expect(at(200, 100, 800, 800)).toEqual({ x: 1016, y: 100, width: 320, height: 560 })
    expect(at(700, 100, 1200, 800)).toEqual({ x: 364, y: 100, width: 320, height: 560 })
    expect(at(100, 20, 1750, 700)).toMatchObject({ y: 736, width: 640, height: 220 })
    expect(at(100, 300, 1750, 730)).toMatchObject({ y: 64, height: 220 })
  })
  it('자리가 없으면 다른 모니터에 앉고, 그것도 없으면 없다고 한다', () => {
    const whole = { x: 0, y: 0, w: A.width, h: A.height }
    expect(inside(seat(whole, A, [A, B])!, B.workArea)).toBe(true)
    expect(seat(whole, A, [A])).toBeNull()
  })
  it('어디를 고르든 읽는 자리와 겹치지 않고 화면을 벗어나지 않는다', () => {
    const next = random(5)
    let found = 0
    for (let i = 0; i < 3000; i++) {
      const m = i % 2 ? A : B
      const x = Math.floor(next() * (m.width - 20))
      const y = Math.floor(next() * (m.height - 20))
      const area = { x, y, w: 1 + Math.floor(next() * (m.width - x - 1)), h: 1 + Math.floor(next() * (m.height - y - 1)) }
      const s = seat(area, m, i % 3 ? [A, B] : [m])
      if (!s) continue
      found++
      const read = onScreen(area, m)
      expect(meets(s, { x: read.x - RIM, y: read.y - RIM, width: read.width + RIM * 2, height: read.height + RIM * 2 })).toBe(false)
      expect([A, B].some((o) => inside(s, o.workArea))).toBe(true)
    }
    expect(found).toBeGreaterThan(2500)
  })
})
describe('테두리', () => {
  it('선은 고른 자리의 바깥에만 있고, 화면 끝에 닿은 쪽은 긋지 않는다', () => {
    expect(rimOf({ x: 125, y: 250, w: 500, h: 250 }, A)).toEqual({ x: 95, y: 195, width: 410, height: 210, sides: '1111' })
    expect(rimOf({ x: 0, y: 0, w: 1280, h: 400 }, B)).toEqual({ x: -1280, y: 100, width: 1280, height: 405, sides: '0010' })
  })
  it('점이 딱 떨어지지 않는 배율에서도 자리를 덮지 않는다', () => {
    const next = random(8)
    for (let i = 0; i < 500; i++) {
      const area = { x: 100 + Math.floor(next() * 500), y: 100 + Math.floor(next() * 500), w: 50 + Math.floor(next() * 900), h: 50 + Math.floor(next() * 400) }
      const read = onScreen(area, A)
      const r = rimOf(area, A)
      // 창의 바깥 네 점까지만 선이다
      expect(inside(read, { x: r.x + 4, y: r.y + 4, width: r.width - 8, height: r.height - 8 })).toBe(true)
    }
  })
})
