/** 레이어 자료를 파일로 담고 푼다. 앱이 만든 것이라도 깨졌거나 모르는 값이 있으면 쓰지 않고 합친 그림을 연다 */
import * as v from 'valibot'
import { type Format, pictureCanvas, toBytes } from '../picture'
import type { Work } from './flatten'
import { KINDS } from './kinds'
import { type Doc, hasLook, type Kind, type Layer, type Picture } from './model'
import { tr } from '../../../../../../shared/i18n'

const VERSION = 1
const LIMIT = 1e6
const num = v.pipe(v.number(), v.finite(), v.minValue(-LIMIT), v.maxValue(LIMIT))
const count = v.pipe(v.number(), v.integer(), v.minValue(0))
const ink = v.pipe(v.string(), v.regex(/^#[0-9a-f]{6}$/i))
const size = v.picklist([0, 1, 2] as const)
const LAYER = v.strictObject({
  id: count, kind: v.picklist(Object.keys(KINDS) as Kind[]), x: num, y: num, w: num, h: num, ink, size,
  text: v.optional(v.string()), mono: v.optional(v.boolean()), n: v.optional(count), seed: v.optional(v.number()),
  points: v.optional(v.array(num)), even: v.optional(v.boolean()),
  /** 뒤에 붙은 그림 가운데 몇 번째인지 */
  picture: v.optional(count), name: v.optional(v.string()), hidden: v.optional(v.boolean()), locked: v.optional(v.boolean()),
  opacity: v.optional(v.pipe(v.number(), v.gtValue(0), v.maxValue(1))), group: v.optional(count)
})
const FILE = v.strictObject({
  v: v.literal(VERSION),
  layers: v.array(LAYER),
  look: v.strictObject({ border: v.nullable(ink), shadow: v.boolean(), pad: v.nullable(size), back: ink }),
  unit: v.pipe(v.number(), v.minValue(0.1), v.maxValue(100)),
  /** 바탕의 크기. 풀었을 때 다르면 짝이 아니다 */
  width: count, height: count,
  /** 뒤에 붙은 파일의 길이: 바탕, 얹은 그림들 */
  sizes: v.array(count)
})

/** 다시 고칠 것이 없으면 null. 합친 그림만 있으면 된다 */
export async function pack({ source, bytes, doc }: Work, format: Format): Promise<Uint8Array<ArrayBuffer> | null> {
  if (!doc.layers.length && !hasLook(doc.look)) return null
  return join(doc, bytes ?? (await toBytes(source, format)), source.width, source.height)
}
/** 바탕 그림 없이 레이어만 담는다. 바탕이 따로 있는 초안에 쓴다 */
export const packLayers = (doc: Doc): Uint8Array<ArrayBuffer> => join(doc, new Uint8Array(0), 0, 0)
function join(doc: Doc, base: Uint8Array<ArrayBuffer>, width: number, height: number): Uint8Array<ArrayBuffer> {
  const pictures = [...new Set(doc.layers.flatMap((l) => l.picture ?? []))]
  const files = [base, ...pictures.map((p) => p.bytes)]
  const layers = doc.layers.map(({ picture, points, ...l }) => ({
    ...l, ...(points && { points: [...points] }), ...(picture && { picture: pictures.indexOf(picture) })
  }))
  const head = new TextEncoder().encode(JSON.stringify({
    v: VERSION, layers, look: doc.look, unit: doc.unit, width, height, sizes: files.map((f) => f.byteLength)
  } satisfies v.InferInput<typeof FILE>))
  const out = new Uint8Array(4 + head.byteLength + files.reduce((n, f) => n + f.byteLength, 0))
  new DataView(out.buffer).setUint32(0, head.byteLength)
  let at = 4
  for (const f of [head, ...files]) {
    out.set(f, at)
    at += f.byteLength
  }
  return out
}
export async function unpack(all: Uint8Array<ArrayBuffer>): Promise<Work | null> {
  try {
    const read = await split(all)
    if (!read) return null
    const { base, width, height, doc } = read
    const source = await pictureCanvas(base)
    if (source.width !== width || source.height !== height) return null
    return { source, bytes: base, doc }
  } catch (e) {
    console.warn('레이어 자료를 읽지 못해 합친 그림을 엽니다', e)
    return null
  }
}
/** packLayers로 담은 것. 읽지 못하면 null */
export async function unpackLayers(all: Uint8Array<ArrayBuffer>): Promise<Doc | null> {
  try {
    const read = await split(all)
    return read && !read.base.byteLength ? read.doc : null
  } catch (e) {
    console.warn('주석 파일을 읽지 못했습니다', e)
    return null
  }
}
async function split(all: Uint8Array<ArrayBuffer>): Promise<{ base: Uint8Array<ArrayBuffer>; width: number; height: number; doc: Doc } | null> {
  const long = new DataView(all.buffer, all.byteOffset, all.byteLength).getUint32(0)
  const { layers, look, unit, width, height, sizes } = v.parse(FILE, JSON.parse(new TextDecoder().decode(all.subarray(4, 4 + long))))
  let at = 4 + long
  const [base, ...files] = sizes.map((n) => all.slice(at, (at += n)))
  if (!base || at !== all.byteLength) return null
  const pictures = await Promise.all(files.map(async (bytes): Promise<Picture> => ({ bytes, image: await createImageBitmap(new Blob([bytes])) })))
  const doc: Doc = {
    layers: layers.map(({ picture, ...l }): Layer => {
      if (l.kind === 'picture' && !pictures[picture ?? -1]) throw new Error(tr('얹은 그림이 없습니다.'))
      return { ...l, ...(picture !== undefined && { picture: pictures[picture]! }) }
    }),
    crop: null, look, unit
  }
  return { base, width, height, doc }
}
