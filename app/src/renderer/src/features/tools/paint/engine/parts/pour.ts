/** 한꺼번에 칠하기: 채우기와 그러데이션 */
import type { Point } from '../../../common/annotate/model'
import { type PixelLayer, replace, withTiles } from '../../model'
import { combine, fromColor, fromRect } from '../../vendor/selection-mask'
import type { Desk } from '../desk'
import { sheetOf } from '../lift'
import { coverOf } from '../mask'
import { Scratch } from '../scratch'
import { type Ctx, everyTile, joined, make, originOf, render, TILE, type Tile } from '../tiles'
import { tr } from '../../../../../../../shared/i18n'

export interface Ramp {
  from: Point
  to: Point
  /** #rrggbb 또는 #rrggbbaa */
  start: string
  end: string
  round: boolean
}
export class Pour {
  private ramp: Ramp | null = null
  private scratch: Scratch | null = null
  private side: Ctx | null = null

  constructor(private desk: Desk) {
    desk.onHalt(() => this.stop())
  }
  /** 누른 곳과 비슷한 색을 이 색으로 */
  fill(x: number, y: number, ink: string, opacity: number, tolerance: number, near: boolean): void {
    const { desk } = this
    desk.halt()
    const l = desk.paintable()
    const { doc } = desk
    const { grid } = desk.session.comp
    const [px, py] = [Math.floor(x), Math.floor(y)]
    if (px < 0 || py < 0 || px >= doc.w || py >= doc.h) return
    let m = fromRect(0, 0, doc.w, doc.h, doc.w, doc.h)
    // 빈 레이어는 온통 같은 색이다
    if (l.tiles.size) {
      const g = joined(grid, l.tiles)
      const { data } = g.getImageData(0, 0, doc.w, doc.h)
      g.canvas.width = 0
      const at = (py * doc.w + px) * 4
      m = fromColor(data, doc.w, doc.h, data.slice(at, at + 4), tolerance, near ? { x: px, y: py } : null)
    }
    if (doc.sel) m = combine(m, doc.sel, 'intersect')
    if (!m) return
    const paint = make(m.width, m.height)
    paint.drawImage(sheetOf(m), 0, 0)
    paint.globalCompositeOperation = 'source-in'
    paint.fillStyle = ink
    paint.fillRect(0, 0, m.width, m.height)
    const keys = everyTile(grid).filter((k) => coverOf(m, grid, k) !== 'none')
    const drawn = render(grid, (g, k) => {
      const o = originOf(grid, k)
      const t = l.tiles.get(k)
      if (t) g.drawImage(t.canvas, o.x, o.y)
      g.globalAlpha = opacity
      g.drawImage(paint.canvas, m.x, m.y)
    }, keys)
    paint.canvas.width = 0
    desk.commit(replace(doc, l.id, () => ({ ...l, tiles: withTiles(l.tiles, drawn) })), tr('채우기'), 'paint-bucket')
  }
  /** 고른 곳을 통째로 이 색으로 */
  flood(ink: string): void {
    const { desk } = this
    desk.halt()
    const l = desk.paintable()
    const { doc } = desk
    const { grid } = desk.session.comp
    const drawn = render(grid, (g, k) => {
      const o = originOf(grid, k)
      const t = l.tiles.get(k)
      if (t) g.drawImage(t.canvas, o.x, o.y)
      const c = coverOf(doc.sel, grid, k)
      if (typeof c === 'string') {
        g.fillStyle = ink
        g.fillRect(o.x, o.y, TILE, TILE)
        return
      }
      const side = make(TILE, TILE)
      side.drawImage(c, 0, 0)
      side.globalCompositeOperation = 'source-in'
      side.fillStyle = ink
      side.fillRect(0, 0, TILE, TILE)
      g.drawImage(side.canvas, o.x, o.y)
    }, everyTile(grid).filter((k) => coverOf(doc.sel, grid, k) !== 'none'))
    desk.commit(replace(doc, l.id, () => ({ ...l, tiles: withTiles(l.tiles, drawn) })), tr('채우기'), 'paint-bucket')
  }
  /** 끄는 동안 */
  blend(r: Ramp): void {
    const { desk } = this
    if (!this.ramp) {
      desk.halt()
      desk.paintable()
    }
    this.ramp = r
    const l = desk.paintable()
    const { grid } = desk.session.comp
    const scratch = (this.scratch ??= new Scratch(grid))
    desk.preview({
      id: l.id, tile: (k, gpu) => scratch.tile(k, gpu, (g) => this.tile(g, l, k, r, gpu)),
      whole: (g) => {
        for (const [k, t] of l.tiles) {
          const o = originOf(grid, k)
          g.drawImage(t.canvas, o.x, o.y)
        }
        const { sel } = desk.doc
        if (!sel) {
          this.wash(g, r)
          return
        }
        const { width, height } = g.canvas
        const side = (this.side ??= make(width, height))
        side.save()
        side.clearRect(0, 0, width, height)
        side.setTransform(g.getTransform())
        side.drawImage(sheetOf(sel), sel.x, sel.y)
        side.globalCompositeOperation = 'source-in'
        this.wash(side, r)
        side.restore()
        g.save()
        g.setTransform(1, 0, 0, 1, 0, 0)
        g.drawImage(side.canvas, 0, 0)
        g.restore()
      }
    })
  }
  end(): void {
    const { desk, ramp: r } = this
    if (!r) return
    const l = desk.paintable()
    const { grid } = desk.session.comp
    const { doc } = desk
    const keys = everyTile(grid).filter((k) => coverOf(doc.sel, grid, k) !== 'none')
    const drawn = render(grid, (g, k) => this.tile(g, l, k, r, false), keys)
    this.stop()
    desk.commit(replace(doc, l.id, () => ({ ...l, tiles: withTiles(l.tiles, drawn) })), tr('그러데이션'), 'blend')
  }
  private stop(): void {
    this.ramp = null
    this.scratch?.free()
    this.scratch = null
    if (this.side) this.side.canvas.width = 0
    this.side = null
  }
  private tile(g: Ctx, l: PixelLayer<Tile>, k: number, r: Ramp, gpu: boolean): void {
    const { grid } = this.desk.session.comp
    const o = originOf(grid, k)
    const t = l.tiles.get(k)
    if (t) g.drawImage(t.image(gpu), o.x, o.y)
    const c = coverOf(this.desk.doc.sel, grid, k)
    if (c === 'none') return
    if (c === 'all') {
      this.wash(g, r)
      return
    }
    const side = make(TILE, TILE, !gpu)
    side.drawImage(c, 0, 0)
    side.globalCompositeOperation = 'source-in'
    side.translate(-o.x, -o.y)
    this.wash(side, r)
    g.drawImage(side.canvas, o.x, o.y)
    side.canvas.width = 0
  }
  private wash(g: Ctx, { from, to, start, end, round }: Ramp): void {
    const { w, h } = this.desk.doc
    const long = Math.hypot(to.x - from.x, to.y - from.y)
    const c = round ? g.createRadialGradient(from.x, from.y, 0, from.x, from.y, Math.max(1, long)) : g.createLinearGradient(from.x, from.y, to.x, to.y)
    c.addColorStop(0, start)
    c.addColorStop(1, end)
    g.fillStyle = c
    g.fillRect(0, 0, w, h)
  }
}
