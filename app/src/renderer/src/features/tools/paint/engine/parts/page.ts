/** 그림 전체를 바꾸는 것: 자르기, 돌리기, 뒤집기, 크기 */
import type { Box } from '../../../common/annotate/model'
import type { Doc, Layer, MarkLayer, PixelLayer } from '../../model'
import { matrixOf, type Matrix, reachOf } from '../../pose'
import { type Mask, shifted } from '../../vendor/selection-mask'
import type { Desk } from '../desk'
import { burnt, carried, covering, dotted, trimmed } from '../hiding'
import { sheetOf } from '../lift'
import { scaledMark, slidMark } from '../marks'
import { boxOf, maskFrom } from '../mask'
import { type Ctx, gridOf, joined, originOf, render, type Tile } from '../tiles'
import { tr } from '../../../../../../../shared/i18n'

/** 바탕을 넓힐 때 원래 그림을 붙일 곳. 0은 왼쪽이나 위, 1은 오른쪽이나 아래 */
export type Anchor = readonly [x: 0 | 0.5 | 1, y: 0 | 0.5 | 1]

export class Page {
  constructor(private desk: Desk) {}

  /** box가 없으면 고른 곳으로 자른다. 네모가 아니면 바깥을 비운다 */
  crop(box: Box | null): void {
    const { doc } = this.desk
    const b = box ? whole(box, doc) : doc.sel && boxOf(doc.sel)
    if (!b) throw new Error(tr('먼저 남길 곳을 고르세요.'))
    const next = this.trimmed(this.cut(doc, b))
    const keep = !box && doc.sel ? this.within(next, shifted(doc.sel, -b.x, -b.y, b.w, b.h)) : next
    this.commit({ ...keep, sel: null }, tr('자르기'), 'crop')
  }
  /** 바탕의 크기만 바꾼다. 그림은 늘거나 줄지 않는다 */
  canvas(w: number, h: number, [ax, ay]: Anchor): void {
    const { doc } = this.desk
    this.desk.check(w, h, doc.layers.length)
    const next = this.cut(doc, { x: Math.round((doc.w - w) * ax), y: Math.round((doc.h - h) * ay), w, h })
    this.commit(w < doc.w || h < doc.h ? this.trimmed(next) : next, tr('바탕 크기'), 'scan')
  }
  /** 오른쪽과 아래로 넓힌 문서. 목록에는 적지 않는다 */
  widened(w: number, h: number): Doc<Tile> {
    return this.cut(this.desk.doc, { x: 0, y: 0, w, h })
  }
  /** 그림을 늘이거나 줄인다. smooth가 아니면 점을 그대로 키운다 */
  resize(w: number, h: number, smooth: boolean): void {
    const { doc } = this.desk
    this.desk.check(w, h, doc.layers.length)
    const [sx, sy] = [w / doc.w, h / doc.h]
    const even = Math.abs(sx - sy) < 0.002
    const next = this.remake(doc, w, h, [sx, 0, 0, sy, 0, 0], smooth, (l) => (even ? scaledMark(l, (sx + sy) / 2) : null))
    this.commit(next, tr('그림 크기'), 'scan')
  }
  /** 시계 방향으로 90도씩 */
  turn(quarters: 1 | 2 | 3): void {
    const { doc } = this.desk
    const [w, h] = quarters === 2 ? [doc.w, doc.h] : [doc.h, doc.w]
    const m = matrixOf({ x: 0, y: 0, w: doc.w, h: doc.h }, { x: w / 2, y: h / 2, w: doc.w, h: doc.h, turn: quarters * 90 })
    const next = this.remake(doc, w, h, m, false, (l) => {
      const at = this.desk.marks.pose(l)
      return this.desk.marks.moved(l, {
        ...at, turn: ((at.turn + quarters * 90 + 180) % 360) - 180, x: m[0] * at.x + m[2] * at.y + m[4], y: m[1] * at.x + m[3] * at.y + m[5]
      })
    })
    this.commit(next, ['', tr('오른쪽으로 90도'), tr('180도 돌리기'), tr('왼쪽으로 90도')][quarters]!, 'rotate-cw')
  }
  /** 글과 도형은 뒤집을 수 없어 점으로 바뀐다 */
  flip(across: boolean): void {
    const { doc } = this.desk
    const m: Matrix = across ? [-1, 0, 0, 1, doc.w, 0] : [1, 0, 0, -1, 0, doc.h]
    this.commit(this.remake(doc, doc.w, doc.h, m, false, () => null), across ? tr('좌우 뒤집기') : tr('위아래 뒤집기'), across ? 'flip-h' : 'flip-v')
  }

  private commit(doc: Doc<Tile>, label: string, icon: string): void {
    this.desk.halt()
    this.desk.commit(doc, label, icon)
  }
  /** 문서의 네모(b)를 새 그림으로. 점은 그대로 옮긴다 */
  cut(doc: Doc<Tile>, b: Box): Doc<Tile> {
    const [from, to] = [gridOf(doc.w, doc.h), gridOf(b.w, b.h)]
    const layers = doc.layers.map((l): Layer<Tile> => {
      if (l.kind === 'mark') return slidMark(l, -b.x, -b.y)
      const tiles = render(to, (g, k) => {
        const o = originOf(to, k)
        const area = { x: o.x + b.x, y: o.y + b.y, w: 512, h: 512 }
        g.drawImage(joined(from, l.tiles, area).canvas, o.x, o.y)
      })
      return { ...l, tiles }
    })
    return { ...doc, w: b.w, h: b.h, layers, sel: shifted(doc.sel, -b.x, -b.y, b.w, b.h) }
  }
  /** 레이어를 하나씩 이어 붙여 변환한다. 타일마다 늘이면 이음매가 보인다 */
  private remake(
    doc: Doc<Tile>, w: number, h: number, m: Matrix, smooth: boolean, mark: (l: Extract<Layer<Tile>, { kind: 'mark' }>) => Layer<Tile> | null
  ): Doc<Tile> {
    const [from, to] = [gridOf(doc.w, doc.h), gridOf(w, h)]
    const layers = doc.layers.map((l): Layer<Tile> => {
      if (l.kind === 'mark') {
        const next = covering(l) ? carried(l, m) : mark(l)
        if (next) return next
      }
      const p = l.kind === 'pixels' ? l : this.dots(doc, l)
      const g = joined(from, p.tiles)
      const tiles = render(to, (q) => {
        this.quality(q, smooth)
        q.transform(...m)
        q.drawImage(g.canvas, 0, 0)
      })
      g.canvas.width = 0
      return { ...p, tiles }
    })
    const { sel } = doc
    const moved = sel && maskFrom({ x: 0, y: 0, w, h }, w, h, (g) => {
      this.quality(g, smooth)
      g.transform(...m)
      g.drawImage(sheetOf(sel), sel.x, sel.y)
    })
    return { ...doc, w, h, layers, sel: moved }
  }
  private quality(g: Ctx, smooth: boolean): void {
    g.imageSmoothingEnabled = smooth
    g.imageSmoothingQuality = 'high'
  }
  private within(all: Doc<Tile>, m: Mask | null): Doc<Tile> {
    const doc = this.burnt(all)
    if (!m || (m.width === doc.w && m.height === doc.h && m.data.every((v) => v === 255))) return doc
    const grid = gridOf(doc.w, doc.h)
    const layers = doc.layers.map((l): Layer<Tile> => {
      const p = l.kind === 'pixels' ? l : this.dots(doc, l)
      return { ...p, tiles: render(grid, (g, k) => {
        const t = p.tiles.get(k)
        const o = originOf(grid, k)
        if (!t) return
        g.drawImage(t.canvas, o.x, o.y)
        g.globalCompositeOperation = 'destination-in'
        g.drawImage(sheetOf(m), m.x, m.y)
      }) }
    })
    return { ...doc, layers }
  }
  /** 주석을 점으로 바꾼 레이어 */
  dots(doc: Doc<Tile>, l: Layer<Tile>): PixelLayer<Tile> {
    return dotted(doc, l, this.desk.source)
  }
  private reach = (l: MarkLayer): Box => reachOf(this.desk.marks.pose(l))
  /** 가린 것을 굳힌 문서. 점으로 바꾸기 전에 부른다 */
  burnt(doc: Doc<Tile>, which?: (l: MarkLayer) => boolean): Doc<Tile> {
    return burnt(doc, this.desk.source, this.reach, which)
  }
  private trimmed(doc: Doc<Tile>): Doc<Tile> {
    return trimmed(doc, this.desk.source, this.reach)
  }
}
/** 점에 맞춘 네모. 그림 밖은 뺀다 */
function whole(b: Box, { w, h }: { w: number; h: number }): Box | null {
  const x = Math.max(0, Math.round(b.x))
  const y = Math.max(0, Math.round(b.y))
  const r = { x, y, w: Math.min(w, Math.round(b.x + b.w)) - x, h: Math.min(h, Math.round(b.y + b.h)) - y }
  return r.w > 0 && r.h > 0 ? r : null
}
