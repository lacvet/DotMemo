/** 레이어끼리 합친다 */
import { type Doc, type Layer, opOf, pixels } from '../model'
import type { Source } from './compose'
import { dottedName } from './hiding'
import { type Ctx, everyTile, gridOf, make, sealed, type Tile, TILE } from './tiles'

function stack(doc: Doc<Tile>, layers: readonly Layer<Tile>[], source: Source, whole: boolean): Map<number, Tile> {
  const out = new Map<number, Tile>()
  const grid = gridOf(doc.w, doc.h)
  for (const k of everyTile(grid)) {
    const parts = layers.flatMap((l) => {
      const s = !l.hidden && l.opacity ? source(l, k, false, doc) : null
      return s ? [{ l, s }] : []
    })
    const only = parts[0]
    if (!only) continue
    // 섞을 것이 없으면 타일을 함께 쓴다
    if (parts.length === 1 && only.l.kind === 'pixels' && only.l.opacity === 1) {
      out.set(k, only.l.tiles.get(k)!)
      continue
    }
    const g: Ctx = make(TILE, TILE)
    parts.forEach(({ l, s }, i) => {
      g.globalAlpha = l.opacity
      g.globalCompositeOperation = i || whole ? opOf(l.blend) : 'source-over'
      g.drawImage(s.image(), 0, 0)
    })
    const t = sealed(g)
    if (t) out.set(k, t)
  }
  return out
}
/** at의 레이어를 바로 아래와 합친다. 아래 레이어의 이름은 그대로 둔다 */
export function mergedDown(doc: Doc<Tile>, at: number, source: Source): Doc<Tile> {
  const [below, top] = [doc.layers[at - 1]!, doc.layers[at]!]
  // 보통으로 섞는 레이어면 투명도를 점에 굳혀 보이던 그대로 둔다. 다른 섞기는 더 아래의 그림에 달려 있어 굳히지 못하고 남긴다
  const baked = below.blend === 'normal'
  const plain: Layer<Tile> = { ...below, opacity: baked ? below.opacity : 1, blend: 'normal', hidden: false }
  const tiles = stack(doc, [plain, top], source, false)
  const merged = { ...pixels<Tile>(below.id, dottedName(below), tiles), opacity: baked ? 1 : below.opacity, blend: below.blend, hidden: below.hidden }
  return { ...doc, layers: doc.layers.toSpliced(at - 1, 2, merged), active: below.id }
}
export function flat(doc: Doc<Tile>, source: Source): Doc<Tile> {
  const first = doc.layers[0]!
  return { ...doc, layers: [pixels(first.id, dottedName(first), stack(doc, doc.layers, source, true))], active: first.id }
}
