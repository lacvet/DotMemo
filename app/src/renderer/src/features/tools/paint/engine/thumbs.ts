/** 레이어 목록과 탭에 보일 작은 그림. 타일이 바뀐 레이어만 다시 그린다 */
import { type Doc, type Layer, opOf } from '../model'
import type { Source } from './compose'
import { THUMB } from './state'
import { type Ctx, everyTile, gridOf, make, originOf, type Tile } from './tiles'

const MID = 4

export class Thumbs {
  private made = new WeakMap<object, Ctx>()

  constructor(private source: Source) {}

  /** 그림이 달라졌는지 볼 때 쓰는 열쇠 */
  static keyOf(l: Layer<Tile>): object {
    return l.kind === 'pixels' ? l.tiles : l.mark
  }
  layer(doc: Doc<Tile>, l: Layer<Tile>): ImageBitmap {
    return createBitmap(this.small(doc, l))
  }
  whole(doc: Doc<Tile>): ImageBitmap {
    const g = make(THUMB.w, THUMB.h)
    for (const l of doc.layers) {
      if (l.hidden || !l.opacity) continue
      g.globalAlpha = l.opacity
      g.globalCompositeOperation = opOf(l.blend)
      g.drawImage(this.small(doc, l).canvas, 0, 0)
    }
    return createBitmap(g)
  }
  private small(doc: Doc<Tile>, l: Layer<Tile>): Ctx {
    const key = Thumbs.keyOf(l)
    const known = this.made.get(key)
    if (known) return known
    const grid = gridOf(doc.w, doc.h)
    const k = Math.min(THUMB.w / doc.w, THUMB.h / doc.h)
    // 한 번에 줄이면 가는 선이 사라진다. 네 배 크기로 한 번 거친다
    const mid = make(THUMB.w * MID, THUMB.h * MID)
    mid.translate((THUMB.w * MID - doc.w * k * MID) / 2, (THUMB.h * MID - doc.h * k * MID) / 2)
    mid.scale(k * MID, k * MID)
    for (const i of everyTile(grid)) {
      const o = originOf(grid, i)
      const s = this.source(l, i, false, doc)
      if (s) mid.drawImage(s.image(), o.x, o.y)
    }
    const g = make(THUMB.w, THUMB.h)
    g.imageSmoothingQuality = 'high'
    g.drawImage(mid.canvas, 0, 0, THUMB.w, THUMB.h)
    mid.canvas.width = 0
    this.made.set(key, g)
    return g
  }
}
function createBitmap(g: Ctx): ImageBitmap {
  const c = new OffscreenCanvas(g.canvas.width, g.canvas.height)
  c.getContext('2d')!.drawImage(g.canvas, 0, 0)
  return c.transferToImageBitmap()
}
