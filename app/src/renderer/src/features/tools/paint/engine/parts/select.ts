/** 고르기. 고른 곳은 문서의 일부라 되돌릴 수 있다 */
import type { Point } from '../../../common/annotate/model'
import { layerOf, replace, withTiles } from '../../model'
import { type Combine, combine, contract, expand, feather, fromColor, fromRect, invert, type Mask } from '../../vendor/selection-mask'
import type { Desk } from '../desk'
import { coverOf, maskFrom } from '../mask'
import { flat } from '../merge'
import { type Ctx, everyTile, joined, make, sealed, TILE, type Tile } from '../tiles'
import { tr } from '../../../../../../../shared/i18n'

export type Shape = { type: 'rect' | 'oval'; x: number; y: number; w: number; h: number } | { type: 'path'; points: readonly Point[] }
export interface Wand {
  x: number
  y: number
  tolerance: number
  near: boolean
  how: Combine
}
/** 색을 견주려고 펼친 그림을 이만큼 들고 있는다. 허용 오차를 끄는 동안 다시 펼치지 않는다 */
const HOLD = 8000

export function trace(g: Ctx, s: Shape): void {
  g.beginPath()
  if (s.type === 'path') {
    s.points.forEach((p, i) => { if (i) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y) })
    g.closePath()
  } else if (s.type === 'rect') g.rect(s.x, s.y, s.w, s.h)
  else g.ellipse(s.x + s.w / 2, s.y + s.h / 2, Math.abs(s.w / 2), Math.abs(s.h / 2), 0, 0, Math.PI * 2)
}
export class Select {
  private flatDots: { key: object; dots: ImageData } | null = null
  private timer: ReturnType<typeof setTimeout> | undefined
  /** 방금 색으로 고른 것. 허용 오차를 바꾸면 처음부터 다시 고른다 */
  private last: { wand: Wand; base: Mask | null; at: Mask | null } | null = null

  constructor(private desk: Desk) {}

  shape(s: Shape, how: Combine, label: string, icon: string): void {
    const { w, h } = this.desk.doc
    // 네모는 점에 딱 맞춘다. 가장자리가 반투명해지지 않는다
    const m = s.type === 'rect' ? fromRect(s.x, s.y, s.w, s.h, w, h) : maskFrom(boxOfShape(s), w, h, (g) => {
      trace(g, s)
      g.fill()
    })
    this.put(combine(this.desk.doc.sel, m, how), label, icon)
  }
  /** 보이는 그림에서 비슷한 색을 고른다 */
  wand(o: Wand): void {
    const base = this.desk.doc.sel
    const at = this.byColor(o, base)
    this.put(at, tr('색으로 고르기'), 'wand')
    this.last = { wand: o, base, at }
  }
  /** 허용 오차나 이어진 곳을 바꾼다. 방금 고른 것이 그대로일 때만 한다 */
  retune(tolerance: number, near: boolean): void {
    const { last, desk } = this
    if (!last || desk.doc.sel !== last.at) return
    const wand = { ...last.wand, tolerance, near }
    const at = this.byColor(wand, last.base)
    desk.amend({ ...desk.doc, sel: at })
    this.last = { ...last, wand, at }
  }
  all(): void {
    const { w, h } = this.desk.doc
    this.put(fromRect(0, 0, w, h, w, h), tr('모두 고르기'), 'square-dashed')
  }
  none(): void {
    if (this.desk.doc.sel) this.put(null, tr('고르기 풀기'), 'x')
  }
  invert(): void {
    const { w, h, sel } = this.desk.doc
    this.put(invert(sel, w, h), tr('고른 곳 뒤집기'), 'square-dashed')
  }
  /** 넓히거나(양수) 좁힌다(음수) */
  grow(by: number): void {
    const { w, h, sel } = this.need()
    this.put(by > 0 ? expand(sel, by, w, h) : contract(sel, -by, w, h), by > 0 ? tr('고른 곳 넓히기') : tr('고른 곳 좁히기'), 'square-dashed')
  }
  soften(by: number): void {
    const { w, h, sel } = this.need()
    this.put(feather(sel, by, w, h), tr('가장자리 부드럽게'), 'square-dashed')
  }
  /** 레이어에 그려진 모양대로 고른다 */
  layer(id: number): void {
    const { desk } = this
    const l = layerOf(desk.doc, id)
    const { grid } = desk.session.comp
    if (!l) return
    const m = maskFrom({ x: 0, y: 0, w: grid.w, h: grid.h }, grid.w, grid.h, (g) => {
      for (const k of everyTile(grid)) {
        const s = desk.source(l, k, false, desk.doc)
        if (s) g.drawImage(s.image(), (k % grid.cols) * TILE, Math.floor(k / grid.cols) * TILE)
      }
    })
    if (!m) throw new Error(tr('빈 레이어라 고를 것이 없습니다.'))
    this.put(m, tr('레이어 모양으로 고르기'), 'square-dashed')
  }
  /** 고른 곳을 지운다. 고르지 않았으면 레이어를 비운다 */
  erase(label = tr('지우기'), icon = 'eraser'): void {
    const { desk } = this
    desk.halt()
    const l = desk.paintable()
    const { grid } = desk.session.comp
    const { sel } = desk.doc
    const changed = new Map<number, Tile | null>()
    for (const [k, t] of l.tiles) {
      const c = coverOf(sel, grid, k)
      if (c === 'none') continue
      if (c === 'all') {
        changed.set(k, null)
        continue
      }
      const g = make(TILE, TILE)
      g.drawImage(t.canvas, 0, 0)
      g.globalCompositeOperation = 'destination-out'
      g.drawImage(c, 0, 0)
      changed.set(k, sealed(g))
    }
    if (changed.size) desk.commit(replace(desk.doc, l.id, () => ({ ...l, tiles: withTiles(l.tiles, changed) })), label, icon)
  }

  private need(): Desk['doc'] & { sel: Mask } {
    const { doc } = this.desk
    if (!doc.sel) throw new Error(tr('먼저 그림에서 고칠 곳을 고르세요.'))
    return { ...doc, sel: doc.sel }
  }
  private put(sel: Mask | null, label: string, icon: string): void {
    const { desk } = this
    desk.halt()
    if (sel !== desk.doc.sel) desk.commit({ ...desk.doc, sel }, label, icon)
  }
  private byColor(o: Wand, base: Mask | null): Mask | null {
    const { w, h } = this.desk.doc
    const [x, y] = [Math.floor(o.x), Math.floor(o.y)]
    if (x < 0 || y < 0 || x >= w || y >= h) return base
    const { data } = this.dots()
    const at = (y * w + x) * 4
    return combine(base, fromColor(data, w, h, data.slice(at, at + 4), o.tolerance, o.near ? { x, y } : null), o.how)
  }
  /** 합친 그림의 점 모두 */
  private dots(): ImageData {
    const { doc } = this.desk
    clearTimeout(this.timer)
    this.timer = setTimeout(() => { this.flatDots = null }, HOLD)
    if (this.flatDots?.key !== doc.layers) {
      const l = flat(doc, this.desk.source).layers[0]!
      const g = joined(this.desk.session.comp.grid, l.kind === 'pixels' ? l.tiles : new Map())
      this.flatDots = { key: doc.layers, dots: g.getImageData(0, 0, doc.w, doc.h) }
      g.canvas.width = 0
    }
    return this.flatDots.dots
  }
}
function boxOfShape(s: Shape): { x: number; y: number; w: number; h: number } {
  if (s.type !== 'path') return { x: Math.min(s.x, s.x + s.w), y: Math.min(s.y, s.y + s.h), w: Math.abs(s.w), h: Math.abs(s.h) }
  const least = (v: number[]): number => v.reduce((a, b) => Math.min(a, b), Number.POSITIVE_INFINITY)
  const most = (v: number[]): number => v.reduce((a, b) => Math.max(a, b), Number.NEGATIVE_INFINITY)
  const [xs, ys] = [s.points.map((p) => p.x), s.points.map((p) => p.y)]
  return { x: least(xs), y: least(ys), w: most(xs) - least(xs), h: most(ys) - least(ys) }
}
