/** 레이어의 한 조각을 계산할 장으로 뜬다 */
import type { Box } from '../../common/annotate/model'
import { Sheet } from '../kernels/sheet'
import type { Tiles } from '../model'
import { type Grid, make, originOf, type Tile, tilesIn } from './tiles'

/** area는 그림 밖까지 갈 수 있다. 그림 밖은 가장자리의 점을 늘여 채워, 흐려도 가장자리가 비치지 않는다 */
export function sheetFrom(grid: Grid, tiles: Tiles<Tile>, area: Box, scale: number, gpu = false): Sheet {
  const g = make(Math.max(1, Math.round(area.w * scale)), Math.max(1, Math.round(area.h * scale)))
  g.imageSmoothingQuality = 'medium'
  const [sx, sy] = [g.canvas.width / area.w, g.canvas.height / area.h]
  g.setTransform(sx, 0, 0, sy, -area.x * sx, -area.y * sy)
  for (const k of tilesIn(grid, area)) {
    const t = tiles.get(k)
    const o = originOf(grid, k)
    if (t) g.drawImage(t.canvas, o.x, o.y)
  }
  g.resetTransform()
  stretch(g, { x: -area.x * sx, y: -area.y * sy, w: grid.w * sx, h: grid.h * sy })
  return new Sheet(g, { x: area.x, y: area.y, scale: sx, doc: { w: grid.w, h: grid.h } }, gpu)
}
/** 그림이 놓인 네모(b)의 끝 점을 바깥으로 늘인다 */
export function stretch(g: OffscreenCanvasRenderingContext2D, b: Box): void {
  const { width: w, height: h } = g.canvas
  const [left, top] = [Math.ceil(b.x), Math.ceil(b.y)]
  const [right, bottom] = [Math.floor(b.x + b.w), Math.floor(b.y + b.h)]
  g.imageSmoothingEnabled = false
  if (left > 0) g.drawImage(g.canvas, left, 0, 1, h, 0, 0, left, h)
  if (right < w) g.drawImage(g.canvas, right - 1, 0, 1, h, right, 0, w - right, h)
  if (top > 0) g.drawImage(g.canvas, 0, top, w, 1, 0, 0, w, top)
  if (bottom < h) g.drawImage(g.canvas, 0, bottom - 1, w, 1, 0, bottom, w, h - bottom)
}
export const grown = (b: Box, by: number): Box => ({ x: b.x - by, y: b.y - by, w: b.w + by * 2, h: b.h + by * 2 })
