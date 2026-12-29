import { describe, expect, it } from 'vitest'
import { fitView, fromSlider, keep, stepZoom, toSlider, zoomAt } from '../../../../src/renderer/src/features/tools/paint/view/viewport'

const room = { w: 1000, h: 700 }

describe('보는 자리', () => {
  it('큰 그림은 줄여 다 보이고, 작은 그림은 두 배까지만 키운다', () => {
    const v = fitView({ w: 4000, h: 1000 }, room)
    expect(v.x).toBeGreaterThan(0)
    expect(v.x + 4000 * v.z).toBeLessThan(room.w)
    expect(fitView({ w: 10, h: 10 }, room).z).toBe(2)
  })
  it('키우거나 줄여도 가리킨 점은 제자리다', () => {
    const v = zoomAt({ z: 0.5, x: 30, y: 40 }, 3, 230, 140)
    expect([v.x + ((230 - 30) / 0.5) * 3, v.y + ((140 - 40) / 0.5) * 3]).toEqual([230, 140])
  })
  it('그림이 화면 밖으로 다 나가지 않는다', () => {
    const doc = { w: 500, h: 500 }
    expect(keep({ z: 1, x: -9000, y: 9000 }, doc, room)).toEqual({ z: 1, x: -452, y: 652 })
  })
  it('단추로는 정한 배율로 옮기고, 막대는 되돌려도 같다', () => {
    expect([stepZoom(1, true), stepZoom(1, false), stepZoom(32, true), stepZoom(0.02, false)]).toEqual([1.5, 0.67, 32, 0.02])
    for (const z of [0.02, 0.5, 1, 32]) expect(fromSlider(toSlider(z)) / z).toBeCloseTo(1, 2)
  })
})
