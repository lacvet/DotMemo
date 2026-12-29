/**
 * 레이어를 타일마다 합친다. 합친 타일에는 무엇을 합쳤는지 적어 두어, 바뀐 타일만 다시 합친다.
 * 고치는 레이어의 아래는 미리 합쳐 두고, 위쪽은 모두 '보통'으로 섞일 때만 미리 합친다
 */
import type { Box } from '../../common/annotate/model'
import { type Blend, type Doc, indexOf, type Layer, opOf } from '../model'
import { type Ctx, type Grid, gridOf, make, TILE, type Tile } from './tiles'

/** 고치는 중인 레이어의 모습. 끝낼 때까지 문서에 적지 않는다 */
export interface Live {
  id: number
  opacity?: number
  blend?: Blend
  /** 타일 하나의 그림. 없으면 레이어의 것을 그대로 쓴다 */
  tile?(k: number, gpu: boolean): OffscreenCanvas | null
  /** 그림 전체를 그린다. g는 문서 좌표에 맞춰져 있다. GPU가 없을 때 끄는 동안만 쓴다 */
  whole?(g: Ctx): void
}
/** 레이어의 타일 하나. id가 같으면 같은 점이다 */
export type Source = (l: Layer<Tile>, k: number, gpu: boolean, doc: Doc<Tile>) => { id: string; image: () => OffscreenCanvas } | null

interface Merged {
  g: Ctx
  sig: string
  soft: boolean
}
const put = (g: Ctx, image: CanvasImageSource, l: { opacity: number; blend: Blend }): void => {
  g.globalAlpha = l.opacity
  g.globalCompositeOperation = opOf(l.blend)
  g.drawImage(image, 0, 0)
}
const shown = (l: Layer<Tile>): boolean => !l.hidden && l.opacity > 0

export class Compositor {
  grid: Grid
  live: Live | null = null
  /** live가 바뀔 때마다 는다 */
  private stamp = 0
  private all = new Map<number, Merged>()
  private under = new Map<number, Merged>()
  private over = new Map<number, Merged>()

  constructor(public doc: Doc<Tile>, readonly gpu: boolean, private source: Source) {
    this.grid = gridOf(doc.w, doc.h)
  }
  set(doc: Doc<Tile>): void {
    if (doc.w !== this.doc.w || doc.h !== this.doc.h) {
      this.clear()
      this.grid = gridOf(doc.w, doc.h)
    }
    this.doc = doc
  }
  touch(live: Live | null): void {
    this.live = live
    this.stamp++
  }
  /**
   * 합친 타일. 바뀐 것이 없으면 다시 합치지 않는다.
   * area를 주면 타일의 그 네모만 다시 합친다. 붓처럼 touch를 한 번만 하고 조금씩 고칠 때 쓴다
   */
  tile(k: number, o: { soft?: boolean; area?: Box } = {}): OffscreenCanvas {
    const soft = !this.gpu || !!o.soft
    const { layers } = this.doc
    const mid = this.live ? indexOf(this.doc, this.live.id) : -1
    const known = this.all.get(k)
    const base = this.sigOf(layers, k)
    const sig = mid < 0 ? base : `${base}*${this.stamp}`
    const right = known && (known.sig === sig || (!!o.area && known.sig === base)) && (known.soft === soft || !o.soft)
    if (right && !o.area) return known.g.canvas
    const out = known?.soft === soft ? known : { g: make(TILE, TILE, soft), sig: '', soft }
    const { g } = out
    g.save()
    if (right && known === out) {
      g.beginPath()
      g.rect(o.area!.x, o.area!.y, o.area!.w, o.area!.h)
      g.clip()
    }
    g.clearRect(0, 0, TILE, TILE)
    if (mid < 0) this.draw(g, layers, k, soft)
    else this.drawAround(g, mid, k, soft)
    g.restore()
    out.sig = sig
    if (known && known !== out) known.g.canvas.width = 0
    this.all.set(k, out)
    return g.canvas
  }
  /** 고치던 모습 그대로 문서에 적었다. 이미 합친 타일을 새 문서의 것으로 친다 */
  settle(doc: Doc<Tile>, keys: Iterable<number>): void {
    const was = `*${this.stamp}`
    this.live = null
    this.set(doc)
    for (const k of keys) {
      const m = this.all.get(k)
      if (m?.sig.endsWith(was)) m.sig = this.sigOf(doc.layers, k)
    }
  }
  /** 지금 문서와 맞는 것을 이미 합쳐 두었는지 */
  has(k: number): boolean {
    return !this.live && this.all.get(k)?.sig === this.sigOf(this.doc.layers, k)
  }
  /** 지금 문서와 맞지 않는 것을 버린다 */
  trim(visible: ReadonlySet<number>): void {
    for (const k of this.all.keys()) if (!visible.has(k)) this.forget(this.all, k)
    const mid = indexOf(this.doc)
    for (const [map, part] of [[this.under, this.doc.layers.slice(0, mid)], [this.over, this.doc.layers.slice(mid + 1)]] as const) {
      for (const [k, m] of map) if (!visible.has(k) || m.sig !== this.sigOf(part, k)) this.forget(map, k)
    }
  }
  clear(): void {
    for (const map of [this.all, this.under, this.over]) for (const k of map.keys()) this.forget(map, k)
  }
  private forget(map: Map<number, Merged>, k: number): void {
    map.get(k)!.g.canvas.width = 0
    map.delete(k)
  }
  private sigOf(layers: readonly Layer<Tile>[], k: number): string {
    let out = ''
    for (const l of layers) {
      const s = shown(l) && this.source(l, k, false, this.doc)
      if (s) out += `${s.id}:${l.opacity}:${l.blend} `
    }
    return out
  }
  private draw(g: Ctx, layers: readonly Layer<Tile>[], k: number, soft: boolean): void {
    for (const l of layers) {
      const s = shown(l) && this.source(l, k, !soft, this.doc)
      if (s) put(g, s.image(), l)
    }
  }
  private drawAround(g: Ctx, mid: number, k: number, soft: boolean): void {
    const { layers } = this.doc
    const live = this.live!
    const l = layers[mid]!
    this.drawPart(g, this.under, layers.slice(0, mid), k, soft)
    const now = { opacity: live.opacity ?? l.opacity, blend: live.blend ?? l.blend }
    if (!l.hidden && now.opacity > 0) {
      const image = live.tile ? live.tile(k, !soft) : this.source(l, k, !soft, this.doc)?.image()
      if (image) put(g, image, now)
    }
    const above = layers.slice(mid + 1)
    if (above.every((x) => !shown(x) || x.blend === 'normal')) this.drawPart(g, this.over, above, k, soft)
    else this.draw(g, above, k, soft)
  }
  /** 둘 넘게 합칠 것만 미리 합쳐 둔다 */
  private drawPart(g: Ctx, map: Map<number, Merged>, layers: readonly Layer<Tile>[], k: number, soft: boolean): void {
    const sig = this.sigOf(layers, k)
    if (!sig) return
    if (sig.indexOf(' ') === sig.length - 1) {
      this.draw(g, layers, k, soft)
      return
    }
    let m = map.get(k)
    if (m?.sig !== sig || m.soft !== soft) {
      if (m?.soft !== soft) m = { g: make(TILE, TILE, soft), sig, soft }
      m.g.globalAlpha = 1
      m.g.clearRect(0, 0, TILE, TILE)
      this.draw(m.g, layers, k, soft)
      m.sig = sig
      map.set(k, m)
    }
    put(g, m.g.canvas, { opacity: 1, blend: 'normal' })
  }
}
