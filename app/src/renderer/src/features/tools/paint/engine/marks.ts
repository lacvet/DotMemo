/** 주석 레이어를 타일에 그린다. 그리는 법은 주석 창의 것(common/annotate)을 그대로 쓴다 */
import { boundsOf, type Env, KINDS } from '../../common/annotate/kinds'
import { type Box, lineOf, normal } from '../../common/annotate/model'
import { paintLayer, shade } from '../../common/annotate/paint'
import type { Doc, Layer, MarkLayer } from '../model'
import { matrixOf, type Pose, poseOf, reachOf } from '../pose'
import type { Source } from './compose'
import { loadFonts } from '../../common/fonts'
import { covering, hiddenBox, mosaicOf, squared, underSig } from './hiding'
import { type Ctx, gridOf, make, originOf, TILE, type Tile } from './tiles'

export interface Fonts {
  ui: string
  mono: string
}
let ruler: Ctx | null = null
const widths = new Map<string, number>()
function widthOf(font: string, text: string): number {
  const key = `${font}\n${text}`
  let w = widths.get(key)
  if (w === undefined) {
    ruler ??= make(1, 1)
    ruler.font = font
    w = ruler.measureText(text).width
    if (widths.size > 500) widths.clear()
    widths.set(key, w)
  }
  return w
}
const isVeil = (l: Layer<Tile>): l is MarkLayer => l.kind === 'mark' && !!KINDS[l.mark.kind].veil

export class Marks {
  private tiles = new WeakMap<MarkLayer['mark'], Map<string, OffscreenCanvas | null>>()
  private ids = new WeakMap<object, number>()
  /** 모자이크마다 마지막으로 계산한 것 */
  private mosaics = new WeakMap<MarkLayer['mark'], { sig: string; g: Ctx | null }>()
  private seq = 0

  constructor(private fonts: Fonts) {}

  /** 글을 그리기 전에 부른다 */
  ready(): Promise<void> {
    return loadFonts(this.fonts.ui)
  }

  private env = (unit: number): Env => ({ unit, font: this.fonts.ui, mono: this.fonts.mono, width: widthOf })
  /** 돌리기 전에 그려지는 네모. 문서 좌표다 */
  box(l: MarkLayer): Box {
    return boundsOf(l.mark, this.env(l.unit))
  }
  pose(l: MarkLayer): Pose {
    return poseOf(this.box(l), l.turn)
  }
  /** g는 문서 좌표에 맞춰져 있다 */
  draw(g: Ctx, l: MarkLayer): void {
    const box = this.box(l)
    g.save()
    if (l.turn) g.transform(...matrixOf(box, poseOf(box, l.turn)))
    g.translate(l.mark.x, l.mark.y)
    paintLayer(g, l.mark, this.env(l.unit))
    g.restore()
  }
  /** 옮기고 키우고 돌린 레이어. 선의 굵기는 그대로 두고, 글과 번호는 글자의 크기가 바뀐다 */
  moved(l: MarkLayer, p: Pose): MarkLayer {
    if (covering(l)) {
      // 둘레의 여유(한 점)를 뺀다
      const r = reachOf(p)
      return squared(l, { x: r.x + 1, y: r.y + 1, w: Math.max(1, r.w - 2), h: Math.max(1, r.h - 2) })
    }
    const box = this.box(l)
    const { form } = KINDS[l.mark.kind]
    let { mark, unit } = l
    if (form === 'point') unit *= Math.sqrt(Math.abs((p.w / box.w) * (p.h / box.h)))
    else {
      // 둘레의 여유는 선의 굵기라 함께 커지지 않는다
      const [dw, dh] = [Math.abs(p.w) - box.w, Math.abs(p.h) - box.h]
      const grown = (v: number, by: number, back: boolean): number => (v < 0 ? -1 : 1) * Math.max(form === 'box' ? 1 : 0, Math.abs(v) + by) * (back ? -1 : 1)
      const w = grown(mark.w, dw, form === 'ends' && p.w < 0)
      const h = grown(mark.h, dh, form === 'ends' && p.h < 0)
      const by = [mark.w ? w / mark.w : 1, mark.h ? h / mark.h : 1]
      mark = { ...mark, w, h, ...(mark.points && { points: mark.points.map((v, i) => v * by[i % 2]!) }) }
    }
    const next = { ...l, mark, unit, turn: p.turn }
    const at = poseOf(this.box(next))
    return { ...next, mark: { ...mark, x: mark.x + p.x - at.x, y: mark.y + p.y - at.y } }
  }
  /** 모자이크는 아래의 그림이 바뀌면 함께 바뀐다 */
  private mosaic(l: MarkLayer, k: number, doc: Doc<Tile>): ReturnType<Source> {
    const b = hiddenBox(l, doc)
    const o = originOf(gridOf(doc.w, doc.h), k)
    if (!b || b.x >= o.x + TILE || b.y >= o.y + TILE || b.x + b.w <= o.x || b.y + b.h <= o.y) return null
    const sig = underSig(doc, l, this.source)
    return {
      id: `z${this.idOf(l.mark)},${l.unit}[${sig}]`,
      image: () => {
        let known = this.mosaics.get(l.mark)
        if (known?.sig !== sig) {
          if (known?.g) known.g.canvas.width = 0
          known = { sig, g: mosaicOf(doc, l, this.source) }
          this.mosaics.set(l.mark, known)
        }
        const g = make(TILE, TILE)
        if (known.g) g.drawImage(known.g.canvas, b.x - o.x, b.y - o.y)
        return g.canvas
      }
    }
  }
  /** 번호: 같은 객체는 같은 그림이다 */
  private idOf(o: object): number {
    let id = this.ids.get(o)
    if (!id) this.ids.set(o, (id = ++this.seq))
    return id
  }
  /** 타일의 그림. 비추기는 보이는 것을 모두 모아 맨 아래의 자리에서 한 번에 그린다 */
  source: Source = (l, k, gpu, doc) => {
    if (l.kind === 'pixels') {
      const t = l.tiles.get(k)
      return t ? { id: String(t.id), image: () => t.image(gpu) } : null
    }
    const grid = gridOf(doc.w, doc.h)
    const o = originOf(grid, k)
    let holes: MarkLayer[] = []
    if (isVeil(l)) {
      holes = doc.layers.filter(isVeil).filter((x) => !x.hidden)
      if (holes[0] !== l) return null
    } else {
      const r = reachOf(this.pose(l))
      if (r.x >= o.x + TILE || r.y >= o.y + TILE || r.x + r.w <= o.x || r.y + r.h <= o.y) return null
    }
    if (l.mark.kind === 'mosaic') return this.mosaic(l, k, doc)
    const id = `m${[l, ...holes].map((x) => `${this.idOf(x.mark)},${x.unit},${x.turn}`).join('+')}/${grid.cols}`
    return {
      id,
      image: () => {
        let known = this.tiles.get(l.mark)
        if (!known) this.tiles.set(l.mark, (known = new Map()))
        const key = `${id}/${k}/${gpu}`
        let c = known.get(key)
        if (!c) {
          // 끄는 동안에는 모양이 계속 바뀐다. 지난 것을 모두 들고 있지 않는다
          if (known.size > 64) known.clear()
          const g = make(TILE, TILE, !gpu)
          g.translate(-o.x, -o.y)
          if (holes.length) shade(g, holes.map((x) => x.mark), { x: 0, y: 0, w: doc.w, h: doc.h }, l.unit)
          else this.draw(g, l)
          known.set(key, (c = g.canvas))
        }
        return c
      }
    }
  }
}
/** 크기를 바꾼 그림에 맞춘다. 가로와 세로를 같은 비율로 바꿀 때만 쓴다 */
export function scaledMark(l: MarkLayer, by: number): MarkLayer {
  const { mark } = l
  return {
    ...l, unit: l.unit * by,
    mark: { ...mark, x: mark.x * by, y: mark.y * by, w: mark.w * by, h: mark.h * by, ...(mark.points && { points: mark.points.map((v) => v * by) }) }
  }
}
export const slidMark = (l: MarkLayer, dx: number, dy: number): MarkLayer => ({ ...l, mark: { ...l.mark, x: l.mark.x + dx, y: l.mark.y + dy } })
/** 그려도 보이지 않을 만큼 작은지 */
export const isDotMark = (l: MarkLayer): boolean => {
  const b = normal(l.mark)
  return KINDS[l.mark.kind].form !== 'point' && Math.max(b.w, b.h) < lineOf(0, l.unit)
}
