/**
 * 붓, 연필, 지우개, 복제 도장. 긋는 동안 자국은 따로 모으고, 레이어의 타일은 사본에 섞는다.
 * 그래서 한 번 긋는 동안 겹친 곳이 진해지지 않고, 놓았을 때 화면에 보이던 그대로 새 타일이 된다
 */
import type { Box } from '../../common/annotate/model'
import type { PixelLayer } from '../model'
import { Curve, type Dab, DabWalker, drawDab, Pressure, Stabilizer } from '../vendor/brush-engine'
import type { Mask } from '../vendor/selection-mask'
import { coverOf } from './mask'
import { type Ctx, type Grid, inside, make, originOf, sealed, TILE, type Tile, tilesIn } from './tiles'

export type Tip = 'brush' | 'pencil' | 'eraser' | 'stamp'
export interface Pen {
  tip: Tip
  /** #rrggbb */
  ink: string
  size: number
  /** 0에서 1까지. 1이면 가장자리가 또렷하다 */
  hard: number
  /** 한 번 그은 것 전체의 진하기 */
  opacity: number
  /** 흔들림 줄이기. 붓이 끌려오는 거리 */
  steady: number
  /** 복제 도장이 가져올 곳까지의 거리 */
  from?: { x: number; y: number }
}
export interface Move {
  x: number
  y: number
  pressure: number
  type: string
}
/** 바뀐 타일과, 그 타일 안에서 바뀐 네모 */
export type Dirty = Map<number, Box>
interface Wet {
  /** 모은 자국 */
  ink: Ctx
  /** 레이어에 섞은 모습 */
  mixed: Ctx
}
const GAP = 0.1

export class Stroke {
  private wet = new Map<number, Wet>()
  private pressure = new Pressure()
  private steady: Stabilizer
  private curve = new Curve()
  private walk: DabWalker
  private side: Ctx | null = null
  private parts: Ctx | null = null

  constructor(private grid: Grid, private layer: PixelLayer<Tile>, private mask: Mask | null, private pen: Pen) {
    this.steady = new Stabilizer(pen.steady)
    this.walk = new DabWalker(pen.tip === 'pencil' ? 0 : GAP, pen.tip === 'pencil' ? 0.5 : 1)
  }
  add(moves: readonly Move[]): Dirty {
    const dabs = moves.flatMap((m) => {
      const size = this.pen.size * (this.pen.tip === 'pencil' ? 1 : this.pressure.add(m.type, m.pressure))
      return this.steady.add({ x: m.x, y: m.y, size }).flatMap((p) => this.curve.add(p))
    })
    return this.draw(dabs.flatMap((p) => this.walk.add(p)))
  }
  /** 뗀다. 끌려오던 붓을 마지막 자리까지 보낸다 */
  finish(): Dirty {
    const rest = this.steady.finish().flatMap((p) => this.curve.add(p))
    return this.draw([...rest, ...this.curve.tail()].flatMap((p) => this.walk.add(p)))
  }
  tile = (k: number, gpu: boolean): OffscreenCanvas | null => this.wet.get(k)?.mixed.canvas ?? this.layer.tiles.get(k)?.image(gpu) ?? null

  /** 새 타일. 비었으면 null */
  sealed(): Map<number, Tile | null> {
    for (const g of [this.side, this.parts, ...[...this.wet.values()].map((w) => w.ink)]) if (g) g.canvas.width = 0
    return new Map([...this.wet].map(([k, w]) => [k, sealed(w.mixed)]))
  }
  private draw(dabs: readonly Dab[]): Dirty {
    const dirty: Dirty = new Map()
    for (const d of dabs) {
      const b = this.pen.tip === 'pencil' ? squareOf(d) : { x: d.x - d.size / 2 - 1, y: d.y - d.size / 2 - 1, w: d.size + 2, h: d.size + 2 }
      for (const k of tilesIn(this.grid, b)) {
        if (coverOf(this.mask, this.grid, k) === 'none') continue
        const o = originOf(this.grid, k)
        const { ink } = this.wet.get(k) ?? this.open(k)
        if (this.pen.tip === 'pencil') {
          ink.fillStyle = this.pen.ink
          ink.fillRect(b.x - o.x, b.y - o.y, b.w, b.h)
        } else drawDab(ink, { ...d, x: d.x - o.x, y: d.y - o.y }, this.pen.hard, '#000000')
        grow(dirty, k, b, o)
      }
    }
    for (const [k, b] of dirty) this.mix(k, b)
    return dirty
  }
  private open(k: number): Wet {
    const mixed = inside(this.grid, k)
    const t = this.layer.tiles.get(k)
    if (t) mixed.drawImage(t.canvas, 0, 0)
    const w = { ink: make(TILE, TILE), mixed }
    this.wet.set(k, w)
    return w
  }
  /** 바뀐 네모만 다시 섞는다 */
  private mix(k: number, b: Box): void {
    const { ink, mixed: g } = this.wet.get(k)!
    const cover = coverOf(this.mask, this.grid, k)
    const base = this.layer.tiles.get(k)
    let from = ink.canvas
    const { tip } = this.pen
    if (typeof cover !== 'string' || tip === 'stamp' || tip === 'brush') {
      const side = (this.side ??= make(TILE, TILE))
      side.save()
      side.beginPath()
      side.rect(b.x, b.y, b.w, b.h)
      side.clip()
      side.globalCompositeOperation = 'copy'
      side.drawImage(ink.canvas, 0, 0)
      if (tip === 'stamp') this.stamp(side, k, b)
      // 자국은 모양만 모은다. 색을 실은 채 겹치면 반올림이 쌓여 고른 색과 달라진다
      if (tip === 'brush') {
        side.globalCompositeOperation = 'source-in'
        side.fillStyle = this.pen.ink
        side.fillRect(b.x, b.y, b.w, b.h)
      }
      side.globalCompositeOperation = 'destination-in'
      if (typeof cover !== 'string') side.drawImage(cover, 0, 0)
      side.restore()
      from = side.canvas
    }
    g.save()
    g.beginPath()
    g.rect(b.x, b.y, b.w, b.h)
    g.clip()
    g.clearRect(0, 0, TILE, TILE)
    if (base) g.drawImage(base.canvas, 0, 0)
    g.globalAlpha = this.pen.opacity
    if (tip === 'eraser') g.globalCompositeOperation = 'destination-out'
    g.drawImage(from, 0, 0)
    g.restore()
  }
  /** 자국의 모양대로 다른 자리의 점을 가져온다. 긋기 전의 레이어에서 가져오므로 되풀이되지 않는다 */
  private stamp(side: Ctx, k: number, b: Box): void {
    const o = originOf(this.grid, k)
    const { x, y } = this.pen.from!
    const parts = (this.parts ??= make(TILE, TILE))
    parts.clearRect(b.x - 1, b.y - 1, b.w + 2, b.h + 2)
    for (const j of tilesIn(this.grid, { x: o.x + b.x + x, y: o.y + b.y + y, w: b.w, h: b.h })) {
      const t = this.layer.tiles.get(j)
      const p = originOf(this.grid, j)
      if (t) parts.drawImage(t.canvas, p.x - o.x - x, p.y - o.y - y)
    }
    side.globalCompositeOperation = 'source-in'
    side.drawImage(parts.canvas, 0, 0)
  }
}
function squareOf(d: Dab): Box {
  const n = Math.max(1, Math.round(d.size))
  return { x: Math.round(d.x - n / 2), y: Math.round(d.y - n / 2), w: n, h: n }
}
/** 타일 안에서 바뀐 네모를 넓힌다 */
function grow(dirty: Dirty, k: number, b: Box, o: { x: number; y: number }): void {
  const [x, y] = [Math.max(0, Math.floor(b.x - o.x)), Math.max(0, Math.floor(b.y - o.y))]
  const [right, bottom] = [Math.min(TILE, Math.ceil(b.x - o.x + b.w)), Math.min(TILE, Math.ceil(b.y - o.y + b.h))]
  const was = dirty.get(k)
  if (!was) dirty.set(k, { x, y, w: right - x, h: bottom - y })
  else {
    const [l, t] = [Math.min(was.x, x), Math.min(was.y, y)]
    dirty.set(k, { x: l, y: t, w: Math.max(was.x + was.w, right) - l, h: Math.max(was.y + was.h, bottom) - t })
  }
}
