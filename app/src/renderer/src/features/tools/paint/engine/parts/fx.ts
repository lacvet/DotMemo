/** 조정과 효과. 끄는 동안에는 보이는 곳을 줄인 크기로 계산하고, 멈추면 또렷하게 다시 그린다. 적용은 보조 작업자가 나누어 한다 */
import type { Box } from '../../../common/annotate/model'
import { type Kernel, kernelOf, KERNELS, mostOf, sampleOf, type Setting } from '../../kernels'
import { Sheet } from '../../kernels/sheet'
import { layerOf, type PixelLayer, replace, withTiles } from '../../model'
import type { Desk } from '../desk'
import { sheetOf } from '../lift'
import { coverOf } from '../mask'
import { flat } from '../merge'
import { Scratch } from '../scratch'
import { grown, sheetFrom } from '../sheets'
import { type Ctx, everyTile, joined, make, originOf, render, TILE, type Tile } from '../tiles'
import { tr } from '../../../../../../../shared/i18n'

/** 끄는 동안 계산하는 점의 수. 한 번에 BUDGET을 넘으면 줄이고, 멈추면 또렷하게 다시 그린다 */
const QUICK = 1_000_000
const LEAST = 160_000
const BUDGET = 9
/** 멈춘 뒤 다시 그리는 점의 수 */
const FINE = 4_000_000
const SETTLE = 140
/** 한 번에 넘기는 조각: 타일 두 개 곱하기 두 개 */
const BLOCK = 2
const SAMPLE = { w: 204, h: 136, scale: 0.35 }

interface On {
  kernel: Kernel
  l: PixelLayer<Tile>
  setting: Setting
  /** 이 자리(문서의 가로)의 왼쪽은 고치기 전을 보인다 */
  cut: number | null
  sheet: Sheet | null
  area: Box
  key: string
  /** 계산한 그림과 그것이 덮는 자리 */
  shown: { canvas: OffscreenCanvas; box: Box } | null
}
export interface Sample {
  id: string
  image: ImageBitmap
}
export class Fx {
  private on: On | null = null
  private scratch: Scratch | null = null
  private side: Ctx | null = null
  private turn = 0
  private room = QUICK
  private timer: ReturnType<typeof setTimeout> | undefined

  constructor(private desk: Desk) {
    desk.onHalt(() => this.stop())
    desk.onLook(() => {
      clearTimeout(this.timer)
      if (this.on) this.timer = setTimeout(() => this.quick(), 40)
    })
  }
  /** 밝기의 분포를 돌려준다 */
  open(id: string, setting: Setting, cut: number | null): number[] {
    const { desk } = this
    desk.halt()
    const kernel = kernelOf(id)
    const l = desk.paintable(tr('글과 도형에는 조정과 효과를 쓸 수 없습니다. ‘그림’ 메뉴에서 그림으로 바꾼 뒤 다시 하세요.'))
    if (!l.tiles.size) throw new Error(tr('빈 레이어입니다. 그림이 있는 레이어를 고르세요.'))
    this.on = { kernel, l, setting, cut, sheet: null, area: { x: 0, y: 0, w: 0, h: 0 }, key: '', shown: null }
    this.quick()
    return kernel.shows ? this.histogram(l) : []
  }
  /** 목록을 훑는 동안 그림에 비춰 본다. 걸린 시간(ms)을 돌려주고, 쓸 수 없는 레이어면 null이다 */
  peek(id: string, setting: Setting): number | null {
    const l = layerOf(this.desk.doc)
    if (l?.kind !== 'pixels' || l.locked || l.hidden || !l.tiles.size) return null
    const from = performance.now()
    this.open(id, setting, null)
    return performance.now() - from
  }
  set(setting: Setting): void {
    if (!this.on) return
    this.on.setting = setting
    this.quick()
  }
  split(cut: number | null): void {
    if (!this.on) return
    this.on.cut = cut
    this.show()
  }
  async apply(label: string, icon: string): Promise<void> {
    const { desk, on } = this
    if (!on) return
    clearTimeout(this.timer)
    this.turn++
    const drawn = await this.compute(on, label)
    const { doc } = desk
    desk.commit(replace(doc, on.l.id, () => ({ ...on.l, tiles: withTiles(on.l.tiles, drawn) })), label, icon)
    this.stop()
  }
  /** 판을 열지 않고 바로 한다 */
  async again(id: string, setting: Setting, label: string, icon: string): Promise<void> {
    this.open(id, setting, null)
    await this.apply(label, icon)
  }
  /** 목록에 보일 작은 그림. 고른 레이어가 비었거나 글이면 보이는 그림으로 만든다 */
  samples(kind: Kernel['kind']): Sample[] {
    const { desk } = this
    const { doc } = desk
    const { grid } = desk.session.comp
    const now = layerOf(doc)
    const l = now?.kind === 'pixels' && now.tiles.size ? now : flat(doc, desk.source).layers[0]!
    const full = joined(grid, l.kind === 'pixels' ? l.tiles : new Map())
    const g = make(SAMPLE.w, SAMPLE.h)
    const k = Math.max(SAMPLE.w / doc.w, SAMPLE.h / doc.h)
    g.imageSmoothingQuality = 'high'
    g.drawImage(full.canvas, (SAMPLE.w - doc.w * k) / 2, (SAMPLE.h - doc.h * k) / 2, doc.w * k, doc.h * k)
    full.canvas.width = 0
    const s = new Sheet(g, { x: 0, y: 0, scale: SAMPLE.scale, doc: { w: SAMPLE.w / SAMPLE.scale, h: SAMPLE.h / SAMPLE.scale } })
    const out = KERNELS.filter((x) => x.kind === kind).map((x) => {
      const copy = new OffscreenCanvas(SAMPLE.w, SAMPLE.h)
      copy.getContext('2d')!.drawImage(x.run(s.begin(), sampleOf(x)), 0, 0)
      return { id: x.id, image: copy.transferToImageBitmap() }
    })
    s.free()
    return out
  }

  /** 표의 이름과 값의 범위. 속도를 잴 때 쓴다 */
  table(): Pick<Kernel, 'id' | 'params'>[] {
    return KERNELS.map(({ id, params }) => ({ id, params }))
  }

  // ── 미리 보기 ──
  private quick(): void {
    const on = this.on!
    const { desk } = this
    const { grid } = desk.session.comp
    clearTimeout(this.timer)
    this.turn++
    const area = this.around(on)
    const most = Math.min(1, desk.stage.view.z)
    // 메모리에서 그리는 때에는 화면에 옮기는 시간도 함께 든다
    const scale = Math.min(most, Math.sqrt((desk.gpu ? this.room : this.room / 2) / (area.w * area.h)))
    const key = [area.x, area.y, area.w, area.h, scale].join()
    if (on.key !== key) {
      on.sheet?.free()
      on.sheet = sheetFrom(grid, on.l.tiles, area, scale, desk.gpu)
      on.area = area
      on.key = key
    }
    void on.sheet!.dots
    const from = performance.now()
    this.take(on, on.kernel.run(on.sheet!.begin(), on.setting), on.area)
    if (performance.now() - from > BUDGET) this.room = Math.max(LEAST, this.room * 0.75)
    this.show()
    const fine = Math.min(most, Math.sqrt(FINE / (area.w * area.h)))
    if (fine > scale * 1.05) this.timer = setTimeout(() => void this.fine(on, fine), SETTLE)
  }
  private async fine(on: On, scale: number): Promise<void> {
    const mine = ++this.turn
    const s = sheetFrom(this.desk.session.comp.grid, on.l.tiles, on.area, scale)
    const image = await this.desk.pool.run(on.kernel.id, on.setting, s).catch(() => null)
    if (image && mine === this.turn && this.on === on) {
      this.take(on, image, on.area)
      this.show()
    }
    image?.close()
  }
  private take(on: On, image: OffscreenCanvas | ImageBitmap, box: Box): void {
    let c = on.shown?.canvas
    if (c?.width !== image.width || c.height !== image.height) {
      if (c) c.width = 0
      // 타일마다 나누어 그리므로 GPU에는 한 번만 올린다
      c = make(image.width, image.height, !this.desk.gpu).canvas
    }
    const g = c.getContext('2d')!
    g.globalCompositeOperation = 'copy'
    g.drawImage(image, 0, 0)
    on.shown = { canvas: c, box }
  }
  /** 보이는 타일과 그 둘레. 그림 전체를 보아야 하는 효과는 전체다 */
  private around({ kernel }: On): Box {
    const { desk } = this
    const { doc } = desk
    const { grid } = desk.session.comp
    const all = { x: 0, y: 0, w: doc.w, h: doc.h }
    if (kernel.whole) return all
    const seen = desk.stage.tiles(grid).map((k) => originOf(grid, k))
    if (!seen.length) return all
    const x = Math.max(0, Math.min(...seen.map((o) => o.x)) - TILE)
    const y = Math.max(0, Math.min(...seen.map((o) => o.y)) - TILE)
    const w = Math.min(doc.w, Math.max(...seen.map((o) => o.x)) + TILE * 2) - x
    const h = Math.min(doc.h, Math.max(...seen.map((o) => o.y)) + TILE * 2) - y
    // 값을 끄는 동안 장을 다시 뜨지 않게 가장 큰 값의 여유를 잡는다
    return grown({ x, y, w, h }, Math.ceil(kernel.pad?.(mostOf(kernel), doc) ?? 0))
  }
  private show(): void {
    const { desk } = this
    const on = this.on!
    const { grid } = desk.session.comp
    const scratch = (this.scratch ??= new Scratch(grid))
    desk.preview({
      id: on.l.id, tile: (k, gpu) => scratch.tile(k, gpu, (g) => this.tile(g, on, k, on.shown!, on.cut, gpu)),
      whole: (g) => this.all(g, on)
    })
  }
  private stop(): void {
    clearTimeout(this.timer)
    this.turn++
    this.on?.sheet?.free()
    if (this.on?.shown) this.on.shown.canvas.width = 0
    this.on = null
    this.scratch?.free()
    this.scratch = null
    if (this.side) this.side.canvas.width = 0
    this.side = null
  }

  // ── 그리기 ──
  /** 타일 하나. 고른 만큼만 바뀐다. g는 문서 좌표에 맞춰져 있다 */
  private tile(g: Ctx, on: On, k: number, { canvas, box }: { canvas: CanvasImageSource; box: Box }, cut: number | null, gpu: boolean): void {
    const { desk } = this
    const { grid } = desk.session.comp
    const o = originOf(grid, k)
    const t = on.l.tiles.get(k)
    const c = coverOf(desk.doc.sel, grid, k)
    const base = (): void => { if (t) g.drawImage(t.image(gpu), o.x, o.y) }
    const out = o.x >= box.x + box.w || o.y >= box.y + box.h || o.x + TILE <= box.x || o.y + TILE <= box.y
    if (c === 'none' || out) {
      base()
      return
    }
    if (c === 'all') g.drawImage(canvas, box.x, box.y, box.w, box.h)
    else {
      const side = make(TILE, TILE, !gpu)
      side.drawImage(canvas, box.x - o.x, box.y - o.y, box.w, box.h)
      side.globalCompositeOperation = 'destination-in'
      side.drawImage(c, 0, 0)
      base()
      g.globalCompositeOperation = 'destination-out'
      g.drawImage(c, o.x, o.y)
      g.globalCompositeOperation = 'lighter'
      g.drawImage(side.canvas, o.x, o.y)
      g.globalCompositeOperation = 'source-over'
      side.canvas.width = 0
    }
    if (cut === null || cut <= o.x) return
    g.beginPath()
    g.rect(o.x, o.y, cut - o.x, TILE)
    g.clip()
    g.clearRect(o.x, o.y, TILE, TILE)
    base()
  }
  /** GPU가 없을 때 그림 전체를 한 장에 */
  private all(g: Ctx, on: On): void {
    const { grid } = this.desk.session.comp
    const { sel } = this.desk.doc
    const { canvas, box } = on.shown!
    const base = (): void => { for (const [k, t] of on.l.tiles) { const o = originOf(grid, k); g.drawImage(t.canvas, o.x, o.y) } }
    if (sel) {
      const side = (this.side ??= make(g.canvas.width, g.canvas.height))
      side.reset()
      side.setTransform(g.getTransform())
      side.drawImage(canvas, box.x, box.y, box.w, box.h)
      side.globalCompositeOperation = 'destination-in'
      side.drawImage(sheetOf(sel), sel.x, sel.y)
      base()
      g.save()
      g.globalCompositeOperation = 'destination-out'
      g.drawImage(sheetOf(sel), sel.x, sel.y)
      g.globalCompositeOperation = 'lighter'
      g.resetTransform()
      g.drawImage(side.canvas, 0, 0)
      g.restore()
    } else {
      // 보이지 않는 곳은 계산하지 않았다
      if (box.w < grid.w || box.h < grid.h) base()
      g.clearRect(box.x, box.y, box.w, box.h)
      g.drawImage(canvas, box.x, box.y, box.w, box.h)
    }
    if (on.cut === null) return
    g.save()
    g.beginPath()
    g.rect(0, 0, on.cut, grid.h)
    g.clip()
    g.clearRect(0, 0, on.cut, grid.h)
    base()
    g.restore()
  }

  // ── 제 크기로 계산 ──
  private async compute(on: On, label: string): Promise<Map<number, Tile | null>> {
    const { desk } = this
    const { pool } = desk
    const { doc } = desk
    const { grid } = desk.session.comp
    const { kernel, setting, l } = on
    const drawn = new Map<number, Tile | null>()
    const keys = everyTile(grid).filter((k) => coverOf(doc.sel, grid, k) !== 'none')
    const work = desk.long(label)
    const put = (list: readonly number[], image: ImageBitmap, box: Box): void => {
      const made = render(grid, (g, k) => this.tile(g, on, k, { canvas: image, box }, null, false), list)
      for (const k of list) drawn.set(k, made.get(k) ?? null)
    }
    try {
      if (kernel.whole) {
        const box = { x: 0, y: 0, w: doc.w, h: doc.h }
        const image = await pool.run(kernel.id, setting, sheetFrom(grid, l.tiles, box, 1))
        for (const [i, k] of keys.entries()) {
          put([k], image, box)
          if (i % 8 === 7) await work.step(0.5 + i / keys.length / 2)
        }
        image.close()
        return drawn
      }
      const blocks = Map.groupBy(keys, (k) => `${Math.floor((k % grid.cols) / BLOCK)},${Math.floor(Math.floor(k / grid.cols) / BLOCK)}`)
      const left = [...blocks.values()]
      const pad = Math.ceil(kernel.pad?.(setting, doc) ?? 0)
      let done = 0
      const run = async (): Promise<void> => {
        for (let list = left.pop(); list; list = left.pop()) {
          const spots = list.map((k) => originOf(grid, k))
          const [x, y] = [Math.min(...spots.map((o) => o.x)), Math.min(...spots.map((o) => o.y))]
          const inner = { x, y, w: Math.max(...spots.map((o) => o.x)) + TILE - x, h: Math.max(...spots.map((o) => o.y)) + TILE - y }
          const box = grown(inner, pad)
          const image = await pool.run(kernel.id, setting, sheetFrom(grid, l.tiles, box, 1))
          put(list, image, box)
          image.close()
          await work.step(++done / blocks.size)
        }
      }
      await Promise.all(Array.from({ length: 5 }, run))
      return drawn
    } finally {
      pool.drop()
      work.end()
    }
  }
  private histogram(l: PixelLayer<Tile>): number[] {
    const { grid } = this.desk.session.comp
    const s = sheetFrom(grid, l.tiles, { x: 0, y: 0, w: grid.w, h: grid.h }, Math.min(1, Math.sqrt(250_000 / (grid.w * grid.h))))
    const out = new Array<number>(256).fill(0)
    const { dots } = s
    for (let i = 0; i < dots.length; i += 4) if (dots[i + 3]) out[(dots[i]! * 77 + dots[i + 1]! * 150 + dots[i + 2]! * 29) >> 8]!++
    s.free()
    return out
  }
}
