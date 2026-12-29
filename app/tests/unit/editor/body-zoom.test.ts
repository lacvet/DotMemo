// @vitest-environment happy-dom
import './harness'
import { expect, test } from 'vitest'
import { settled, zoomed } from '../../../src/renderer/src/features/editor/body-zoom'

test('휠 한 칸은 10%이고 50%와 300%에서 멈춘다', () => {
  expect(zoomed(100, -100)).toBe(110)
  expect(zoomed(100, 120)).toBe(90)
  expect(zoomed(113, -100)).toBe(120)
  expect(zoomed(113, 100)).toBe(110)
  expect(zoomed(300, -100)).toBe(300)
  expect(zoomed(50, 100)).toBe(50)
})
test('터치패드는 조금씩 바뀌고, 되돌리면 제자리로 온다', () => {
  const up = zoomed(100, -4)
  expect(up).toBeGreaterThan(103)
  expect(up).toBeLessThan(105)
  expect(zoomed(up, 4)).toBeCloseTo(100)
})
test('100% 가까이에서 놓으면 100%가 된다', () => {
  expect([97, 103.4, 105, 88.6].map(settled)).toEqual([100, 100, 105, 89])
})
