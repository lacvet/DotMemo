import { describe, expect, it } from 'vitest'
import { apply, matrixOf, type Pose, poseOf, pulled, reachOf, slideOf, spotOf, turned } from '../../../../src/renderer/src/features/tools/paint/pose'

const box = { x: 10, y: 20, w: 100, h: 40 }
const near = (a: { x: number; y: number }, x: number, y: number): void => {
  expect(a.x).toBeCloseTo(x, 6)
  expect(a.y).toBeCloseTo(y, 6)
}
describe('옮기고 키우고 돌린 자리', () => {
  it('그대로면 점도 그대로다', () => {
    const m = matrixOf(box, poseOf(box))
    near(apply(m, 10, 20), 10, 20)
    near(apply(m, 110, 60), 110, 60)
    expect(slideOf(box, poseOf(box))).toEqual({ x: 0, y: 0 })
  })
  it('네모의 끝은 자리의 끝으로 간다', () => {
    const p: Pose = { x: 200, y: 100, w: -50, h: 80, turn: 30 }
    const m = matrixOf(box, p)
    const c = spotOf(p, -0.5, -0.5)
    near(apply(m, box.x, box.y), c.x, c.y)
    near(apply(m, box.x + 50, box.y + 20), 200, 100)
  })
  it('90도는 점이 딱 떨어진다', () => {
    const m = matrixOf({ x: 0, y: 0, w: 4, h: 2 }, { x: 1, y: 2, w: 4, h: 2, turn: 90 })
    expect(apply(m, 0, 0)).toEqual({ x: 2, y: 0 })
    expect(apply(m, 4, 2)).toEqual({ x: 0, y: 4 })
  })
  it('점 단위로 옮긴 것만 그대로 옮긴다', () => {
    const p = poseOf(box)
    expect(slideOf(box, { ...p, x: p.x + 7, y: p.y - 3 })).toEqual({ x: 7, y: -3 })
    expect(slideOf(box, { ...p, x: p.x + 0.5 })).toBeNull()
    expect(slideOf(box, { ...p, turn: 90 })).toBeNull()
  })
})
describe('손잡이', () => {
  const p = poseOf(box)
  it.each([[[1, 1]], [[-1, -1]], [[1, 0]], [[0, -1]]] as const)('끌어도 반대쪽 끝은 그대로다 %s', (grip) => {
    for (const turn of [0, 25, 90]) {
      const from = { ...p, turn }
      const to = pulled(from, grip, 13, -9, false, false)
      const [a, b] = [spotOf(from, -grip[0] / 2, -grip[1] / 2), spotOf(to, -grip[0] / 2, -grip[1] / 2)]
      near(b, a.x, a.y)
      const [c, d] = [spotOf(from, grip[0] / 2, grip[1] / 2), spotOf(to, grip[0] / 2, grip[1] / 2)]
      if (grip[0] && grip[1]) near(d, c.x + 13, c.y - 9)
    }
  })
  it('비율을 지킨다', () => {
    const to = pulled(p, [1, 1], 100, 0, true, false)
    expect(to.w / to.h).toBeCloseTo(p.w / p.h, 9)
    expect(to.w).toBe(200)
  })
  it('가운데를 두고 키운다', () => {
    const to = pulled(p, [1, 0], 10, 0, false, true)
    expect(to).toMatchObject({ x: p.x, y: p.y, w: 120, h: 40 })
  })
  it('반대쪽을 지나면 뒤집히고, 크기가 0이 되지 않는다', () => {
    expect(pulled(p, [1, 0], -150, 0, false, false).w).toBe(-50)
    expect(Math.abs(pulled(p, [1, 0], -100, 0, false, false).w)).toBe(1)
  })
  it('돌린다. 맞추면 15도씩이다', () => {
    const c = { x: p.x, y: p.y }
    const to = turned(p, { x: c.x, y: c.y - 10 }, { x: c.x + 10, y: c.y }, false)
    expect(to.turn).toBe(90)
    expect(turned(p, { x: c.x, y: c.y - 10 }, { x: c.x + 3, y: c.y - 10 }, true).turn).toBe(15)
    expect(Math.abs(turned({ ...p, turn: 170 }, { x: c.x, y: c.y - 10 }, { x: c.x + 10, y: c.y - 10 }, false).turn)).toBeLessThanOrEqual(180)
  })
  it('돌아간 네모를 모두 담는다', () => {
    const r = reachOf({ ...p, turn: 90 })
    expect(r).toEqual({ x: 40, y: -10, w: 40, h: 100 })
  })
})
