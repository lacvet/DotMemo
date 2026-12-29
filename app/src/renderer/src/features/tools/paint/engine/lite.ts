/**
 * GPU가 없을 때 그림 전체가 바뀌는 동안(투명도, 옮기기, 효과 미리 보기) 보이는 작은 그림.
 * 제 크기로 합치면 4K 10장에 50ms가 넘는다. 화면보다 조금 작게 합치면 12ms다. 놓으면 제 크기로 다시 그린다
 */
import { type Doc, indexOf, type Layer, opOf } from '../model'
import type { Live, Source } from './compose'
import { type Ctx, everyTile, type Grid, gridOf, make, originOf, type Tile } from './tiles'

/** 작은 그림의 점 수 */
const DOTS = 920_000

export class Lite {
  private readonly grid: Grid
  private readonly scale: number
  private readonly out: Ctx
  private readonly under: Ctx
  private readonly over: { g: Ctx; l: Layer<Tile> }[]
  private own: Ctx | null = null
  private readonly mid: number

  constructor(private doc: Doc<Tile>, id: number, private source: Source) {
    this.grid = gridOf(doc.w, doc.h)
    this.scale = Math.min(1, Math.sqrt(DOTS / (doc.w * doc.h)))
    this.mid = indexOf(doc, id)
    this.out = this.blank()
    this.under = this.blank()
    const shown = (l: Layer<Tile>): boolean => !l.hidden && l.opacity > 0
    for (const l of doc.layers.slice(0, this.mid)) if (shown(l)) this.put(this.under, this.small(l), l)
    this.over = doc.layers.slice(this.mid + 1).filter(shown).map((l) => ({ g: this.small(l), l }))
  }
  draw(live: Live): OffscreenCanvas {
    const { out, doc } = this
    const l = doc.layers[this.mid]!
    out.setTransform(1, 0, 0, 1, 0, 0)
    out.globalAlpha = 1
    out.globalCompositeOperation = 'copy'
    out.drawImage(this.under.canvas, 0, 0)
    const now = { opacity: live.opacity ?? l.opacity, blend: live.blend ?? l.blend }
    if (!l.hidden && now.opacity > 0) {
      let own = this.own
      if (live.whole) {
        own = this.own = this.own ?? this.blank()
        own.setTransform(1, 0, 0, 1, 0, 0)
        own.clearRect(0, 0, own.canvas.width, own.canvas.height)
        own.scale(this.scale, this.scale)
        live.whole(own)
      } else own = this.own ??= this.small(l)
      this.put(out, own, now)
    }
    for (const o of this.over) this.put(out, o.g, o.l)
    return out.canvas
  }
  /** 마지막으로 그린 것 */
  get last(): OffscreenCanvas {
    return this.out.canvas
  }
  free(): void {
    for (const g of [this.out, this.under, this.own, ...this.over.map((o) => o.g)]) if (g) g.canvas.width = 0
  }
  private blank(): Ctx {
    return make(Math.max(1, Math.round(this.doc.w * this.scale)), Math.max(1, Math.round(this.doc.h * this.scale)))
  }
  private put(g: Ctx, from: Ctx, l: { opacity: number; blend: Layer<Tile>['blend'] }): void {
    g.globalAlpha = l.opacity
    g.globalCompositeOperation = opOf(l.blend)
    g.drawImage(from.canvas, 0, 0)
  }
  private small(l: Layer<Tile>): Ctx {
    const g = this.blank()
    g.scale(this.scale, this.scale)
    g.imageSmoothingQuality = 'low'
    for (const k of everyTile(this.grid)) {
      const { x, y } = originOf(this.grid, k)
      const s = this.source(l, k, false, this.doc)
      if (s) g.drawImage(s.image(), x, y)
    }
    g.setTransform(1, 0, 0, 1, 0, 0)
    return g
  }
}
