/** 화면 안내의 말풍선 자리 */
import { expect, test } from 'vitest'
import { placeTip, type Side } from '../../../src/renderer/src/features/tools/common/tour/place'

const tip = { w: 288, h: 160 }
test('바라는 쪽에 두고, 자리가 없으면 맞은편에 둔다', () => {
  const win = { w: 1280, h: 800 }
  expect(placeTip({ x: 10, y: 100, w: 80, h: 500 }, tip, 'right', win)).toMatchObject({ side: 'right', x: 104 })
  expect(placeTip({ x: 400, y: 700, w: 400, h: 50 }, tip, 'top', win)).toMatchObject({ side: 'top', y: 526, x: 456, point: 144 })
  expect(placeTip({ x: 400, y: 20, w: 400, h: 50 }, tip, 'top', win).side).toBe('bottom')
  // 오른쪽 끝의 단추: 창 안으로 밀고 뾰족한 끝은 그 단추를 짚는다
  const save = placeTip({ x: 1180, y: 6, w: 90, h: 34 }, tip, 'bottom', win)
  expect(save).toMatchObject({ side: 'bottom', x: 980 })
  expect(save.x + save.point).toBe(1225)
})
test('어느 창 크기에서도 화면 밖으로 나가지 않고, 끝은 말풍선의 둥근 모서리를 피한다', () => {
  for (const win of [{ w: 560, h: 420 }, { w: 720, h: 560 }, { w: 1280, h: 800 }, { w: 2560, h: 1400 }]) {
    for (const want of ['top', 'right', 'bottom', 'left'] as Side[]) {
      for (const [x, y] of [[0, 0], [0.5, 0], [0.9, 0], [0, 0.5], [0.5, 0.5], [0.9, 0.9]] as const) {
        const p = placeTip({ x: x * win.w, y: y * win.h, w: 60, h: 40 }, tip, want, win)
        expect(p.x).toBeGreaterThanOrEqual(12)
        expect(p.y).toBeGreaterThanOrEqual(12)
        expect(p.x + tip.w).toBeLessThanOrEqual(win.w - 12)
        expect(p.y + tip.h).toBeLessThanOrEqual(win.h - 12)
        const long = p.side === 'top' || p.side === 'bottom' ? tip.w : tip.h
        expect(p.point).toBeGreaterThanOrEqual(22)
        expect(p.point).toBeLessThanOrEqual(long - 22)
      }
    }
  }
})
