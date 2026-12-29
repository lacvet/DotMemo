/** 조금씩 옮긴 그림 여러 장의 평균. 두 장을 반씩 섞기를 k번 하면 2^k장을 섞은 것과 같다 */
import type { Ctx } from '../engine/tiles'
import type { Sheet } from './sheet'
import { trLater } from '../../../../../../shared/i18n'

/** 더하면 꼭 1이다. 둘 다 0.5로 섞으면 8비트에서 색이 섞을 때마다 조금씩 밝아진다 */
const HALVES = [127 / 255, 128 / 255] as const
/** t는 -0.5~0.5. ahead면 0~1 */
export type Place = (g: Ctx, t: number) => void

/** 가장 멀리 옮긴 길이로 정한 되풀이 수. 옮긴 그림 사이가 한 점보다 벌어지지 않는다 */
export const timesFor = (far: number): number => Math.max(1, Math.min(8, Math.ceil(Math.log2(Math.max(2, far)))))
export function swept(from: OffscreenCanvas, pair: readonly [Ctx, Ctx], times: number, place: Place, ahead = false): Ctx {
  let now = from
  let g = pair[0]
  for (let i = 0, t = 0.25; i < times; i++, t /= 2) {
    g = pair[i % 2]!
    g.reset()
    g.globalCompositeOperation = 'lighter'
    for (const [j, at] of (ahead ? [0, t * 2] : [-t, t]).entries()) {
      g.globalAlpha = HALVES[j]!
      g.resetTransform()
      place(g, at)
      g.drawImage(now, 0, 0)
    }
    now = g.canvas
  }
  return g
}
/** 그림 밖에는 점이 없어 가장자리가 옅어진다. 모자라는 몫은 원래의 점으로 채운다 */
export function averaged(s: Sheet, times: number, place: Place): OffscreenCanvas {
  const out = swept(s.g.canvas, [s.board(), s.board()], times, place)
  out.resetTransform()
  out.globalAlpha = 1
  if (s.solid) {
    out.globalCompositeOperation = 'destination-over'
    out.drawImage(s.g.canvas, 0, 0)
    return out.canvas
  }
  const all = s.board()
  all.fillRect(0, 0, s.w, s.h)
  const cover = swept(all.canvas, [s.board(), s.board()], times, place)
  const rest = all
  rest.globalCompositeOperation = 'copy'
  rest.drawImage(s.g.canvas, 0, 0)
  rest.globalCompositeOperation = 'destination-out'
  rest.drawImage(cover.canvas, 0, 0)
  out.globalCompositeOperation = 'lighter'
  out.drawImage(rest.canvas, 0, 0)
  return out.canvas
}
/** 가운데를 정하는 두 값. 그림의 크기로 잰다 */
export const CENTER = [
  { key: 'x', label: trLater('가운데 가로'), min: 0, max: 100, first: 50, unit: '%' }, { key: 'y', label: trLater('가운데 세로'), min: 0, max: 100, first: 50, unit: '%' }
] as const
/** 가운데의 자리와 거기서 가장 먼 모서리까지의 길이 */
export function centerOf(s: Sheet, n: Readonly<Record<string, number>>): { x: number; y: number; far: number } {
  const { doc, scale } = s.at
  const [x, y] = [(doc.w * n['x']!) / 100, (doc.h * n['y']!) / 100]
  return { x: (x - s.at.x) * scale, y: (y - s.at.y) * scale, far: Math.hypot(Math.max(x, doc.w - x), Math.max(y, doc.h - y)) * scale }
}
