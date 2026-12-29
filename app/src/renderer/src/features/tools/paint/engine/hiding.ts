/**
 * 가리기와 모자이크. 편집하는 동안에는 다시 고칠 수 있는 레이어로 두고, 점으로 바꿀 때 그 아래에 있던 것을 모든 레이어에서 없앤다.
 * 모자이크의 모습은 주석 창과 같은 함수(burn)로 만든다. 화면에서 가려 보이는데 파일에는 남는 일이 없게 한다
 */
import { burn, outward, type Surface } from '../../common/annotate/burn'
import { KINDS, titleOf } from '../../common/annotate/kinds'
import { type Box, type Layer as Mark, meets, normal, PLAIN, within } from '../../common/annotate/model'
import { type Doc, type Layer, type MarkLayer, opOf, type PixelLayer, pixels, withTiles } from '../model'
import { apply, type Matrix } from '../pose'
import type { Source } from './compose'
import { type Ctx, everyTile, type Grid, gridOf, make, originOf, render, sealed, TILE, type Tile, tilesIn } from './tiles'
import { tr } from '../../../../../../shared/i18n'

type Page = { w: number; h: number }
export const covering = (l: MarkLayer): boolean => !!KINDS[l.mark.kind].hides
export const hides = (l: Layer<Tile>): l is MarkLayer => l.kind === 'mark' && covering(l)
/** 가리는 네모. 조금이라도 걸친 점은 모두 넣는다. 그림 밖이면 null */
export const hiddenBox = (l: MarkLayer, { w, h }: Page): Box | null => outward(l.mark, w, h)
/** 어떻게 바꿔도 네모로 남긴다. 비스듬해지면 다 덮는 네모로 넓힌다 */
export function carried(l: MarkLayer, m: Matrix): MarkLayer {
  const b = normal(l.mark)
  const c = [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]].map(([x, y]) => apply(m, x!, y!))
  const [xs, ys] = [c.map((p) => p.x), c.map((p) => p.y)]
  return squared(l, { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) })
}
/** 점에 맞춘다. 보이는 것과 가려지는 것이 한 점도 다르지 않다 */
export function squared(l: MarkLayer, b: Box): MarkLayer {
  const near = (v: number): number => (Math.abs(v - Math.round(v)) < 0.01 ? Math.round(v) : v)
  const [x, y] = [Math.floor(near(b.x)), Math.floor(near(b.y))]
  return { ...l, turn: 0, mark: { ...l.mark, x, y, w: Math.max(1, Math.ceil(near(b.x + b.w)) - x), h: Math.max(1, Math.ceil(near(b.y + b.h)) - y) } }
}

/** 보이지 않는 레이어. 투명도를 0으로 둔 것도 눈을 끈 것과 같다 */
export const unseen = (l: Layer<Tile>): boolean => l.hidden || l.opacity === 0

// ── 모자이크 ──
const shown = (l: Layer<Tile>): boolean => !unseen(l)
const below = (doc: Doc<Tile>, l: MarkLayer): Layer<Tile>[] => doc.layers.slice(0, doc.layers.findIndex((x) => x.id === l.id)).filter(shown)
/** 아래에 무엇이 있는지. 같은 글이면 모자이크도 같다 */
export function underSig(doc: Doc<Tile>, l: MarkLayer, source: Source): string {
  const b = hiddenBox(l, doc)
  if (!b) return ''
  const layers = below(doc, l)
  const covers = coversOf(doc).map((c) => `${c.x},${c.y},${c.w},${c.h}`).join(';')
  const under = (k: number): string => layers.map((x) => `${source(x, k, false, doc)?.id}:${x.opacity}:${x.blend}`).join(' ')
  return `${tilesIn(gridOf(doc.w, doc.h), b).map(under).join('/')}|${covers}`
}
const coversOf = (doc: Doc<Tile>): Mark[] => doc.layers.flatMap((x) => (x.kind === 'mark' && x.mark.kind === 'cover' && !x.hidden ? [x.mark] : []))
/** 모자이크한 네모 하나 */
export function mosaicOf(doc: Doc<Tile>, l: MarkLayer, source: Source): Ctx | null {
  const b = hiddenBox(l, doc)
  if (!b) return null
  const grid = gridOf(doc.w, doc.h)
  const g = make(b.w, b.h)
  g.translate(-b.x, -b.y)
  for (const x of below(doc, l)) {
    g.globalAlpha = x.opacity
    g.globalCompositeOperation = opOf(x.blend)
    for (const k of tilesIn(grid, b)) {
      const o = originOf(grid, k)
      const s = source(x, k, false, doc)
      if (s) g.drawImage(s.image(), o.x, o.y)
    }
  }
  const on: Surface = {
    width: doc.w, height: doc.h, draw: () => {},
    read: (r) => {
      const { data } = g.getImageData(r.x - b.x, r.y - b.y, r.w, r.h)
      return { data, width: r.w, height: r.h }
    },
    write: (r, p) => g.putImageData(new ImageData(p.data, p.width, p.height), r.x - b.x, r.y - b.y)
  }
  burn(on, [l.mark], { layers: [...coversOf(doc), l.mark], crop: null, look: PLAIN, unit: l.unit })
  return g
}

// ── 굳히기 ──
/** 레이어의 이름에 글의 내용이 들어 있는지. 복제하면 ‘내용 사본’이 된다 */
const tellsText = (l: Layer<Tile>): boolean => l.kind === 'mark' && !!l.mark.text && l.name.includes(bareTitle(l.mark))
/** 지은 이름을 뺀, 내용으로 부르는 이름 */
const bareTitle = ({ name: _, ...bare }: MarkLayer['mark']): string => titleOf(bare)
/** 주석을 고친 뒤의 이름. 내용으로 부르던 이름은 새 내용을 따라가, 고치기 전의 글이 남지 않는다 */
export function followed(l: MarkLayer, mark: MarkLayer['mark']): string {
  if (l.name === titleOf(l.mark)) return titleOf(mark)
  return tellsText(l) ? l.name.replace(bareTitle(l.mark), () => bareTitle(mark)) : l.name
}
/** 점으로 바꾸면 쓸 이름. 나중에 그 점을 가려도 이름에 글이 남지 않게 한다 */
export const dottedName = (l: Layer<Tile>): string => (tellsText(l) ? tr(KINDS.text.label) : l.name)
/** 레이어를 점으로 */
export function dotted(doc: Doc<Tile>, l: Layer<Tile>, source: Source): PixelLayer<Tile> {
  if (l.kind === 'pixels') return l
  const grid = gridOf(doc.w, doc.h)
  const tiles = render(grid, (g, k) => {
    const o = originOf(grid, k)
    const s = source(l, k, false, doc)
    if (s) g.drawImage(s.image(), o.x, o.y)
  }, everyTile(grid))
  const { id, hidden, locked, opacity, blend } = l
  return { ...pixels(id, dottedName(l), tiles), hidden, locked, opacity, blend }
}
/** 테두리가 옅게 번진 점까지 */
const SLACK = 2
const wider = (b: Box): Box => ({ x: b.x - SLACK, y: b.y - SLACK, w: b.w + 2 * SLACK, h: b.h + 2 * SLACK })
/** 점으로 바꾼 글. 이름에 남은 글도 지운다 */
const inked = (doc: Doc<Tile>, l: MarkLayer, source: Source): PixelLayer<Tile> =>
  ({ ...dotted(doc, l, source), name: tellsText(l) || l.name === titleOf(l.mark) ? tr('가린 {label}', { label: tr(KINDS[l.mark.kind].label) }) : l.name })
/** 가린 글과 같은 글을 담은 숨긴 레이어를 없앤다. 보이는 것은 그림에 드러나 있으니 사용자가 안다 */
function untwinned(doc: Doc<Tile>, from: Doc<Tile>): Doc<Tile> {
  const left = new Set(doc.layers.map((l) => (l.kind === 'mark' ? l.id : -1)))
  const texts = new Set(from.layers.flatMap((l) => (l.kind === 'mark' && l.mark.text && !left.has(l.id) ? [l.mark.text] : [])))
  const layers = doc.layers.filter((l) => !(l.kind === 'mark' && unseen(l) && l.mark.text && texts.has(l.mark.text)))
  return standing({ ...doc, layers })
}
/** 레이어가 하나는 있고, 고른 레이어가 목록에 있게 한다 */
function standing(doc: Doc<Tile>): Doc<Tile> {
  const layers = doc.layers.length ? doc.layers : [pixels<Tile>(doc.active, tr('레이어'))]
  return { ...doc, layers, active: layers.some((l) => l.id === doc.active) ? doc.active : layers.at(-1)!.id }
}
/** 타일마다 비울 네모들 */
type Spots = ReadonlyMap<number, readonly Box[]>
/** b에 있던 점을 없앤다. only를 주면 그 네모들만 없앤다. 글이면 점으로 바꾼다 */
function cleared(doc: Doc<Tile>, l: Layer<Tile>, b: Box, source: Source, reach: (l: MarkLayer) => Box, only?: Spots): Layer<Tile> {
  let from = l
  if (l.kind === 'mark') {
    const { hides: hiding, veil } = KINDS[l.mark.kind]
    if (hiding || veil || !meets(wider(reach(l)), b)) return l
    from = inked(doc, l, source)
  }
  const { tiles } = from as PixelLayer<Tile>
  const grid = gridOf(doc.w, doc.h)
  return { ...from, tiles: withTiles(tiles, without(grid, tiles, only ?? new Map(tilesIn(grid, b).map((k) => [k, [b]])))) } as PixelLayer<Tile>
}
function without(grid: Grid, tiles: PixelLayer<Tile>['tiles'], spots: Spots): Map<number, Tile | null> {
  const out = new Map<number, Tile | null>()
  for (const [k, boxes] of spots) {
    const t = tiles.get(k)
    if (!t) continue
    const o = originOf(grid, k)
    const g = make(TILE, TILE)
    g.drawImage(t.canvas, 0, 0)
    for (const b of boxes) g.clearRect(b.x - o.x, b.y - o.y, b.w, b.h)
    out.set(k, sealed(g))
  }
  return out
}
/** 이만큼도 달라지지 않으면 눈에 띄지 않는다(0~255). 앱의 가리기 색(#111113)에 곱하거나 검은 붓으로 얹은 것은 19까지 달라진다 */
const FAINT = 24
/** 넓게 칠한 것은 이만큼만 달라도 가림과 구별된다 */
const NEAR = 6
/** 눈에 띄는지 보는 칸. 크게 보면 한 점만 보여도 그 둘레에 가린 내용이 남는다 */
const CELL = 16
/** 타일 k의 b 안에서 l이 보이는 칸의 수와, l이 있지만 눈에 띄지 않는 칸. layers의 맨 아래는 b를 다 덮는 가림이다 */
function looksOf(doc: Doc<Tile>, layers: readonly Layer<Tile>[], l: Layer<Tile>, k: number, b: Box, source: Source): { seen: number; faint: Box[] } {
  const out = { seen: 0, faint: [] as Box[] }
  if (!source(l, k, false, doc)) return out
  const o = originOf(gridOf(doc.w, doc.h), k)
  const [x, y] = [Math.max(0, b.x - o.x), Math.max(0, b.y - o.y)]
  const [w, h] = [Math.min(TILE, b.x + b.w - o.x) - x, Math.min(TILE, b.y + b.h - o.y) - y]
  const dots = (list: readonly Layer<Tile>[], plain = false): Uint8ClampedArray => {
    const g = make(TILE, TILE)
    for (const each of list) {
      if (!plain) {
        g.globalAlpha = each.opacity
        g.globalCompositeOperation = opOf(each.blend)
      }
      const s = source(each, k, false, doc)
      if (s) g.drawImage(s.image(), 0, 0)
    }
    return g.getImageData(x, y, w, h).data
  }
  const [own, over] = [dots([l], true), dots(layers.slice(layers.indexOf(l) + 1), true)]
  const [all, less] = [dots(layers), dots(layers.filter((each) => each !== l))]
  // 주석의 옅은 가장자리만 닿은 것은 없는 것으로 본다. 비우면 점으로 바뀌어 다시 고칠 수 없다
  const least = l.kind === 'mark' ? FAINT : 0
  for (let top = 0; top < h; top += CELL) {
    for (let left = 0; left < w; left += CELL) {
      const c = { x: o.x + x + left, y: o.y + y + top, w: Math.min(CELL, w - left), h: Math.min(CELL, h - top) }
      // 칸을 다 덮고 위에 얹힌 것도 없으면 제 모습 그대로 보인다. 어두운 화면을 붙인 그림에 구멍을 내지 않는다
      let bare = l.blend === 'normal' && l.opacity === 1
      let [some, far] = [false, 0]
      for (let r = top; r < top + c.h; r++) {
        for (let i = (r * w + left) * 4, end = i + c.w * 4; i < end; i += 4) {
          if (own[i + 3]! > least) some = true
          if (own[i + 3] !== 255 || over[i + 3]) bare = false
          for (let n = i; n < i + 4; n++) far = Math.max(far, Math.abs(all[n]! - less[n]!))
        }
      }
      if (!some) continue
      if (far > (bare ? NEAR : FAINT)) out.seen++
      else out.faint.push(c)
    }
  }
  return out
}
/**
 * 가림 위에 얹혔지만 그 자리에서 눈에 띄지 않는 것도 비운다.
 * 검은 가림에 곱하기로 얹은 사본이나 가림과 같은 색으로 그린 것은 보이지 않는 채로 파일에 남는다.
 * 주석은 비우면 점으로 바뀌므로, 보이지 않는 칸이 더 많을 때만 비운다
 */
function withoutFaint(doc: Doc<Tile>, at: number, b: Box, source: Source, reach: (l: MarkLayer) => Box): Doc<Tile> {
  let out = doc
  for (let i = at + 1; i < doc.layers.length; i++) {
    const l = out.layers[i]!
    const noted = l.kind === 'mark'
    if (unseen(l) || hides(l)) continue
    const layers = out.layers.slice(at).filter(shown)
    const spots = new Map<number, Box[]>()
    let [seen, faint] = [0, 0]
    for (const k of tilesIn(gridOf(doc.w, doc.h), b)) {
      const looks = looksOf(out, layers, l, k, b, source)
      seen += looks.seen
      faint += looks.faint.length
      if (looks.faint.length) spots.set(k, looks.faint)
    }
    if (!faint || (noted && faint <= seen)) continue
    out = { ...out, layers: out.layers.with(i, cleared(out, l, b, source, reach, spots)) }
  }
  return out
}
/**
 * 가리기와 모자이크를 점으로 바꾸고, 가린 자리에 있던 것을 아래의 모든 레이어와 숨긴 레이어에서 없앤다. 보이는 모습은 그대로다.
 * which를 주면 그것만 굳힌다. 숨긴 가리기는 가리는 것이 없으므로 그대로 둔다
 */
export function burnt(doc: Doc<Tile>, source: Source, reach: (l: MarkLayer) => Box, which: (l: MarkLayer) => boolean = () => true): Doc<Tile> {
  let out = doc
  for (const { id } of doc.layers) {
    const at = out.layers.findIndex((x) => x.id === id)
    const l = out.layers[at]!
    if (!hides(l) || l.hidden || !which(l)) continue
    const b = hiddenBox(l, doc)
    if (!b) {
      if (out.layers.length > 1) out = { ...out, layers: out.layers.toSpliced(at, 1), active: out.active === id ? out.layers[at ? at - 1 : 1]!.id : out.active }
      continue
    }
    const veil: PixelLayer<Tile> = { ...dotted(out, l, source), opacity: 1, blend: 'normal' }
    const now = out
    const layers = out.layers.map((x, i) => (i === at ? veil : i < at || unseen(x) ? cleared(now, x, b, source, reach) : x))
    out = withoutFaint({ ...out, gone: true, layers }, at, b, source, reach)
  }
  return out === doc ? doc : untwinned(out, doc)
}
/**
 * 그림을 자른 뒤에 부른다. 걸친 주석은 점으로 바꾸고, 모두 벗어난 것은 없앤다. 잘라 낸 글이 파일에 남지 않게 한다.
 * 비추기는 지우면 그림이 밝아지고, 가리기는 담은 것이 없어 그대로 둔다
 */
export function trimmed(doc: Doc<Tile>, source: Source, reach: (l: MarkLayer) => Box): Doc<Tile> {
  const page = { x: 0, y: 0, w: doc.w, h: doc.h }
  const layers = doc.layers.flatMap((l): Layer<Tile>[] => {
    if (l.kind !== 'mark' || KINDS[l.mark.kind].veil) return [l]
    const at = reach(l)
    if (!meets(at, page)) return []
    return within(at, page) || covering(l) ? [l] : [inked(doc, l, source)]
  })
  return { ...untwinned({ ...doc, layers }, doc), gone: true }
}
