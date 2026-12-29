/**
 * 그림 편집의 문서를 글과 조각으로 적고 읽는다. 레이어 파일(v2)과 이어 하기 파일이 함께 쓴다.
 * 레이어 파일은 [글의 길이 4][글][조각들]이다. 조각은 줄인 타일이고, 같은 타일은 하나만 담는다.
 * 앱이 만든 것이라도 깨졌거나 모르는 값이 있으면 쓰지 않는다. 그때는 합친 그림을 연다
 */
import * as v from 'valibot'
import type { Kind } from '../common/annotate/model'
import { KINDS } from '../common/annotate/kinds'
import { BLENDS, type Blend, type Doc, type Layer, type MarkLayer } from './model'
import { tr } from '../../../../../shared/i18n'

export const VERSION = 2
const TILE = 512
const MAX_DOTS = 50_000_000
const LIMIT = 1e6
const num = v.pipe(v.number(), v.finite(), v.minValue(-LIMIT), v.maxValue(LIMIT))
const count = v.pipe(v.number(), v.integer(), v.minValue(0))
const BASE = {
  id: count, name: v.string(), hidden: v.boolean(), locked: v.boolean(), opacity: v.pipe(v.number(), v.minValue(0), v.maxValue(1)),
  blend: v.picklist(BLENDS.map((b) => b.value) as [Blend, ...Blend[]])
}
/** 얹은 그림은 열 때 그림 레이어로 바꾸므로 없다 */
const MARK = v.strictObject({
  id: count, kind: v.picklist((Object.keys(KINDS) as Kind[]).filter((k) => k !== 'picture')), x: num, y: num, w: num, h: num,
  ink: v.pipe(v.string(), v.regex(/^#[0-9a-f]{6}$/i)), size: v.picklist([0, 1, 2] as const), text: v.optional(v.string()), mono: v.optional(v.boolean()),
  n: v.optional(count), seed: v.optional(v.number()), points: v.optional(v.array(num)), even: v.optional(v.boolean()), group: v.optional(count)
})
const LAYER = v.variant('kind', [
  // [자리, 조각의 번호]
  v.strictObject({ ...BASE, kind: v.literal('pixels'), tiles: v.array(v.tuple([count, count])) }),
  v.strictObject({ ...BASE, kind: v.literal('mark'), mark: MARK, unit: v.pipe(v.number(), v.gtValue(0), v.maxValue(LIMIT)), turn: num })
])
const PAGE = {
  width: v.pipe(count, v.minValue(1)), height: v.pipe(count, v.minValue(1)), tile: v.literal(TILE), active: count,
  layers: v.pipe(v.array(LAYER), v.minLength(1))
}
const FILE = v.strictObject({ v: v.literal(VERSION), ...PAGE, sizes: v.array(count) })
/** 이어 하기 파일의 문서. 조각의 번호는 파일 안의 타일 번호다 */
const DRAFT = v.strictObject({ v: v.literal(VERSION), ...PAGE, gone: v.boolean() })
type Page = { [K in keyof typeof PAGE]: v.InferOutput<(typeof PAGE)[K]> }

const plain = ({ picture: _, points, name: _n, hidden: _h, locked: _l, opacity: _o, ...m }: MarkLayer['mark']): v.InferOutput<typeof MARK> =>
  ({ ...m, ...(points && { points: [...points] }) }) as v.InferOutput<typeof MARK>
function pageOf<T>(d: Doc<T>, numberOf: (t: T) => number): Page {
  return {
    width: d.w, height: d.h, tile: TILE, active: d.active,
    layers: d.layers.map((l) => {
      const { id, name, hidden, locked, opacity, blend } = l
      const base = { id, name, hidden, locked, opacity, blend }
      return l.kind === 'mark'
        ? { ...base, kind: 'mark' as const, mark: plain(l.mark), unit: l.unit, turn: l.turn }
        : { ...base, kind: 'pixels' as const, tiles: [...l.tiles].map(([k, t]): [number, number] => [k, numberOf(t)]) }
    })
  }
}
function docFrom<T>({ width: w, height: h, active, layers }: Page, tileOf: (n: number) => T | undefined): Doc<T> {
  const spots = Math.ceil(w / TILE) * Math.ceil(h / TILE)
  const ids = new Set(layers.map((l) => l.id))
  if (w * h > MAX_DOTS || ids.size !== layers.length || !ids.has(active)) throw new Error(tr('그림의 크기나 레이어의 번호가 맞지 않습니다.'))
  return {
    w, h, active, sel: null,
    layers: layers.map((l): Layer<T> => {
      if (l.kind === 'mark') return l
      return { ...l, tiles: new Map(l.tiles.map(([k, n]) => {
        const t = tileOf(n)
        if (t === undefined || k >= spots) throw new Error(tr('그림의 조각이 없습니다.'))
        return [k, t]
      })) }
    })
  }
}

// ── 레이어 파일 ──
/** parts는 packed가 준 번호의 차례다 */
export function pack<T>(doc: Doc<T>, tiles: readonly T[], parts: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  const at = new Map(tiles.map((t, i) => [t, i]))
  const page = { v: VERSION, ...pageOf(doc, (t) => at.get(t)!), sizes: parts.map((p) => p.byteLength) } satisfies v.InferInput<typeof FILE>
  const head = new TextEncoder().encode(JSON.stringify(page))
  const out = new Uint8Array(4 + head.byteLength + parts.reduce((n, p) => n + p.byteLength, 0))
  new DataView(out.buffer).setUint32(0, head.byteLength)
  let to = 4
  for (const p of [head, ...parts]) {
    out.set(p, to)
    to += p.byteLength
  }
  return out
}
const headOf = (all: Uint8Array): { json: unknown; end: number } => {
  const end = 4 + new DataView(all.buffer, all.byteOffset, all.byteLength).getUint32(0)
  return { json: JSON.parse(new TextDecoder().decode(all.subarray(4, end))), end }
}
/** 어느 창에서 만든 자료인지. 읽을 수 없으면 null */
export function versionOf(all: Uint8Array): number | null {
  try {
    return v.parse(v.object({ v: v.number() }), headOf(all).json).v
  } catch {
    return null
  }
}
/** 읽을 수 없으면 null. make는 조각 하나로 타일을 만든다. 조각을 푸는 것은 부른 쪽이 한다 */
export function unpack<T>(all: Uint8Array<ArrayBuffer>, make: (part: Uint8Array<ArrayBuffer>) => T): Doc<T> | null {
  try {
    const { json, end } = headOf(all)
    const { sizes, ...page } = v.parse(FILE, json)
    let at = end
    const parts = sizes.map((n) => all.slice(at, (at += n)))
    if (at !== all.byteLength || parts.some((p, i) => p.byteLength !== sizes[i])) return null
    const tiles = parts.map(make)
    return docFrom(page, (n) => tiles[n])
  } catch (e) {
    console.warn('레이어 자료를 읽지 못해 합친 그림을 엽니다', e)
    return null
  }
}

// ── 이어 하기 ──
export const draftOf = <T>(doc: Doc<T>, numberOf: (t: T) => number): string =>
  JSON.stringify({ v: VERSION, ...pageOf(doc, numberOf), gone: !!doc.gone } satisfies v.InferInput<typeof DRAFT>)
function draftIn(json: string): v.InferOutput<typeof DRAFT> {
  try {
    return v.parse(DRAFT, JSON.parse(json))
  } catch (e) {
    throw new Error(tr('이 앱에서 읽을 수 없는 자료라 이어서 할 수 없습니다. 새 버전에서 고치던 그림이면 그 버전에서 여세요.'), { cause: e })
  }
}
/** 문서에 드는 타일의 번호 */
export function tilesIn(json: string): number[] {
  return [...new Set(draftIn(json).layers.flatMap((l) => (l.kind === 'pixels' ? l.tiles.map(([, n]) => n) : [])))]
}
export function fromDraft<T>(json: string, tileOf: (n: number) => T | undefined): Doc<T> {
  const { gone, ...page } = draftIn(json)
  return { ...docFrom(page, tileOf), ...(gone && { gone }) }
}
