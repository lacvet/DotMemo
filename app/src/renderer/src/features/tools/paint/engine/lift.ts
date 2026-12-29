/** 레이어에서 들어 올린 조각과, 들어 올리고 남은 자리 */
import type { Box } from '../../common/annotate/model'
import type { Doc, PixelLayer, Tiles } from '../model'
import { matrixOf, type Pose, reachOf, slideOf } from '../pose'
import { type Mask, shifted } from '../vendor/selection-mask'
import { boxOf, coverOf, maskFrom } from './mask'
import { type Ctx, type Grid, gridOf, joined, make, originOf, render, sealed, TILE, type Tile, tilesIn } from './tiles'

const seen = new WeakMap<Tile, Box | null>()
/** 타일에서 비지 않은 네모 */
function inked(t: Tile): Box | null {
  const known = seen.get(t)
  if (known !== undefined) return known
  const p = t.canvas.getContext('2d')!.getImageData(0, 0, TILE, TILE).data
  let [left, top, right, bottom] = [TILE, TILE, -1, -1]
  for (let y = 0, i = 3; y < TILE; y++) {
    for (let x = 0; x < TILE; x++, i += 4) {
      if (!p[i]) continue
      if (x < left) left = x
      if (x > right) right = x
      if (top > y) top = y
      bottom = y
    }
  }
  const b = right < 0 ? null : { x: left, y: top, w: right - left + 1, h: bottom - top + 1 }
  seen.set(t, b)
  return b
}
/** 레이어에 그려진 것이 모두 들어가는 네모 */
export function inkBox(grid: Grid, tiles: Tiles<Tile>): Box | null {
  let out: Box | null = null
  for (const [k, t] of tiles) {
    const b = inked(t)
    if (!b) continue
    const o = originOf(grid, k)
    const [x, y] = [b.x + o.x, b.y + o.y]
    if (!out) out = { x, y, w: b.w, h: b.h }
    else {
      const was: Box = out
      const [left, up] = [Math.min(was.x, x), Math.min(was.y, y)]
      out = { x: left, y: up, w: Math.max(was.x + was.w, x + b.w) - left, h: Math.max(was.y + was.h, y + b.h) - up }
    }
  }
  return out
}
const sheets = new WeakMap<Mask, OffscreenCanvas>()
/** 가림판 전체를 한 장으로 */
export function sheetOf(m: Mask): OffscreenCanvas {
  let c = sheets.get(m)
  if (!c) {
    const image = new ImageData(m.width, m.height)
    const dots = new Uint32Array(image.data.buffer)
    for (let i = 0; i < dots.length; i++) dots[i] = m.data[i]! << 24
    const g = make(m.width, m.height)
    g.putImageData(image, 0, 0)
    sheets.set(m, (c = g.canvas))
  }
  return c
}
export function movedMask(m: Mask, box: Box, p: Pose, w: number, h: number): Mask | null {
  const by = slideOf(box, p)
  if (by) return shifted(m, by.x, by.y, w, h)
  return maskFrom(reachOf(p), w, h, (g) => {
    g.transform(...matrixOf(box, p))
    g.drawImage(sheetOf(m), m.x, m.y)
  })
}
export class Lift {
  readonly box: Box
  readonly grid: Grid
  /** 들어 올린 조각. 놓은 뒤에 다시 끌어도 처음 것에서 다시 그리므로 흐려지지 않는다 */
  private float: Ctx
  private shown: Ctx
  readonly rest: Tiles<Tile>
  readonly sel: Mask | null

  /** 비어 있어 들어 올릴 것이 없으면 null */
  static of(doc: Doc<Tile>, l: PixelLayer<Tile>, gpu: boolean): Lift | null {
    const grid = gridOf(doc.w, doc.h)
    const box = doc.sel ? boxOf(doc.sel) : inkBox(grid, l.tiles)
    return box && new Lift(grid, l, doc.sel, box, gpu)
  }
  private constructor(grid: Grid, l: PixelLayer<Tile>, sel: Mask | null, box: Box, gpu: boolean) {
    this.grid = grid
    this.sel = sel
    this.box = box
    this.float = joined(grid, l.tiles, box)
    if (sel) {
      this.float.globalCompositeOperation = 'destination-in'
      this.float.drawImage(sheetOf(sel), 0, 0)
      this.float.globalCompositeOperation = 'source-over'
    }
    this.shown = this.float
    if (gpu) {
      this.shown = make(box.w, box.h, false)
      this.shown.drawImage(this.float.canvas, 0, 0)
    }
    this.rest = sel ? cut(grid, l.tiles, sel) : new Map()
  }
  /** 옮긴 자리에 그린다. g는 문서 좌표에 맞춰져 있다 */
  draw(g: Ctx, p: Pose, gpu: boolean, quality: ImageSmoothingQuality): void {
    g.save()
    g.imageSmoothingEnabled = !slideOf(this.box, p) && !(p.turn % 90 === 0 && Math.abs(p.w) === this.box.w && Math.abs(p.h) === this.box.h)
    g.imageSmoothingQuality = quality
    g.transform(...matrixOf(this.box, p))
    g.drawImage((gpu ? this.shown : this.float).canvas, this.box.x, this.box.y)
    g.restore()
  }
  /** 놓은 자리의 타일. 겹치지 않는 타일은 함께 쓴다 */
  settle(p: Pose): Map<number, Tile> {
    const out = new Map(this.rest)
    const under = tilesIn(this.grid, reachOf(p))
    for (const k of under) out.delete(k)
    const drawn = render(this.grid, (g, k) => {
      const o = originOf(this.grid, k)
      const t = this.rest.get(k)
      if (t) g.drawImage(t.canvas, o.x, o.y)
      this.draw(g, p, false, 'high')
    }, under)
    for (const [k, t] of drawn) out.set(k, t)
    return out
  }
  free(): void {
    this.float.canvas.width = 0
    this.shown.canvas.width = 0
  }
}
function cut(grid: Grid, tiles: Tiles<Tile>, sel: Mask): Tiles<Tile> {
  const out = new Map(tiles)
  for (const [k, t] of tiles) {
    const c = coverOf(sel, grid, k)
    if (c === 'none') continue
    let left: Tile | null = null
    if (c !== 'all') {
      const g = make(TILE, TILE)
      g.drawImage(t.canvas, 0, 0)
      g.globalCompositeOperation = 'destination-out'
      g.drawImage(c, 0, 0)
      left = sealed(g)
    }
    if (left) out.set(k, left)
    else out.delete(k)
  }
  return out
}
