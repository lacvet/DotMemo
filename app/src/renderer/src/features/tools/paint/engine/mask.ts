/** 고른 곳의 가림판을 타일마다 캔버스로 바꾼다. 투명한 곳은 고르지 않은 곳이다 */
import type { Box } from '../../common/annotate/model'
import { clipRect, createMask, type Mask, trim } from '../vendor/selection-mask'
import { type Ctx, type Grid, make, originOf, TILE } from './tiles'

/** 이 타일을 고른 만큼: 전부, 조금도 없음, 가림판 */
export type Cover = 'all' | 'none' | OffscreenCanvas
const known = new WeakMap<Mask, Map<number, Cover>>()

export function coverOf(mask: Mask | null, grid: Grid, k: number): Cover {
  if (!mask) return 'all'
  let map = known.get(mask)
  if (!map) known.set(mask, (map = new Map()))
  let c = map.get(k)
  if (c === undefined) map.set(k, (c = build(mask, grid, k)))
  return c
}
function build(mask: Mask, grid: Grid, k: number): Cover {
  const o = originOf(grid, k)
  const [w, h] = [Math.min(TILE, grid.w - o.x), Math.min(TILE, grid.h - o.y)]
  const left = Math.max(o.x, mask.x)
  const top = Math.max(o.y, mask.y)
  const right = Math.min(o.x + w, mask.x + mask.width)
  const bottom = Math.min(o.y + h, mask.y + mask.height)
  if (right <= left || bottom <= top) return 'none'
  const image = new ImageData(right - left, bottom - top)
  const dots = new Uint32Array(image.data.buffer)
  let full = right - left === w && bottom - top === h
  let some = false
  for (let y = top, i = 0; y < bottom; y++) {
    let at = (y - mask.y) * mask.width + left - mask.x
    for (let x = left; x < right; x++, i++, at++) {
      const v = mask.data[at]!
      if (v !== 255) full = false
      if (v) some = true
      dots[i] = v << 24
    }
  }
  if (full) return 'all'
  if (!some) return 'none'
  const g = make(TILE, TILE)
  g.putImageData(image, left - o.x, top - o.y)
  return g.canvas
}
/** 모양을 칠해 가림판을 만든다 */
export function maskFrom(b: Box, w: number, h: number, draw: (g: Ctx) => void, smooth = true): Mask | null {
  const r = clipRect(Math.floor(b.x) - 1, Math.floor(b.y) - 1, Math.ceil(b.w) + 3, Math.ceil(b.h) + 3, w, h)
  if (!r) return null
  const g = make(r.width, r.height)
  g.translate(-r.x, -r.y)
  g.fillStyle = '#000000'
  draw(g)
  return maskOf(g, r.x, r.y, smooth)
}
/** 그림의 불투명한 만큼을 가림판으로 바꾼다 */
export function maskOf(g: Ctx, x: number, y: number, smooth = true): Mask | null {
  const { width, height } = g.canvas
  const p = g.getImageData(0, 0, width, height).data
  const m = createMask(x, y, width, height)
  for (let i = 0; i < m.data.length; i++) {
    const a = p[i * 4 + 3]!
    m.data[i] = smooth ? a : a > 127 ? 255 : 0
  }
  return trim(m)
}
export const boxOf = (m: Mask): Box => ({ x: m.x, y: m.y, w: m.width, h: m.height })
