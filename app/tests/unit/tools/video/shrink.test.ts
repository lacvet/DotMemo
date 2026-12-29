/** 장을 줄일 때 평균이 맞고, 한 점도 빠뜨리지 않는지 */
import { expect, it } from 'vitest'
import { lightSize } from '../../../../src/renderer/src/features/tools/video/engine/light'
import { shrinkPlane } from '../../../../src/renderer/src/features/tools/video/engine/shrink'

const run = (src: number[], w: number, h: number, tw: number, th: number, stride = w, step = 1): number[] => {
  const out = new Uint8Array(tw * th)
  shrinkPlane(Uint8Array.from(src), { at: 0, stride, step, w, h }, out, 0, tw, th)
  return [...out]
}
it('절반으로 줄이면 네 점의 평균이다. 줄 끝의 남는 자리는 읽지 않는다', () => {
  expect(run([0, 100, 200, 255, 100, 200, 255, 255], 4, 2, 2, 1)).toEqual([100, 241])
  expect(run([10, 20, 30, 40, 250, 10, 20, 30, 40, 250], 4, 2, 2, 1, 5)).toEqual([15, 35])
})
it('두 색이 번갈아 있는 면에서 제 색만 읽는다', () => {
  expect(run([10, 200, 20, 200, 30, 200, 40, 200], 2, 2, 1, 1, 4, 2)).toEqual([25])
})
it.each([[7, 5, 3, 2], [1366, 768, 960, 540], [2560, 1440, 960, 540], [3, 3, 3, 3], [1921, 1081, 960, 540]])('%i×%i을 %i×%i로 줄여도 고른 색은 그대로고, 점 하나도 빠지지 않는다', (w, h, tw, th) => {
  for (const c of [0, 1, 128, 254, 255]) expect(new Set(run(new Array(w * h).fill(c), w, h, tw, th))).toEqual(new Set([c]))
  // 한 칸짜리 세로줄이 어디에 있든 어느 점에는 남는다
  for (let x = 0; x < w; x += Math.max(1, Math.floor(w / 13))) {
    const src = new Array<number>(w * h).fill(0)
    for (let y = 0; y < h; y++) src[y * w + x] = 255
    expect(Math.max(...run(src, w, h, tw, th).slice(0, tw)), String(x)).toBeGreaterThan(50)
  }
})
it('짧은 쪽을 540으로 줄이고 짝수로 맞춘다. 작은 것은 키우지 않는다', () => {
  expect(lightSize(1920, 1080)).toEqual({ w: 960, h: 540 })
  expect(lightSize(1080, 1920)).toEqual({ w: 540, h: 960 })
  expect(lightSize(1366, 768)).toEqual({ w: 960, h: 540 })
  expect(lightSize(641, 361)).toEqual({ w: 642, h: 362 })
})
