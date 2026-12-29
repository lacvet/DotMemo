/** 주석을 단 그림을 만든다: 가린 바탕, 합친 그림, 다시 고칠 수 있게 남길 것 */
import { type Pixels } from '../picture'
import { burn, cropOf, hides, type Surface } from './burn'
import type { Env } from './kinds'
import { dress } from './look'
import type { Box, Doc, Layer } from './model'
import { paint } from './paint'
import { split } from './split'
import { tr } from '../../../../../../shared/i18n'

/** 고치는 그림 하나. 바탕은 바뀌지 않고, 가리면 새 바탕을 만든다 */
export interface Work {
  source: HTMLCanvasElement
  /** source를 담은 파일. 바탕이 그대로면 다시 압축하지 않는다 */
  bytes: Uint8Array<ArrayBuffer> | null
  doc: Doc
}
export interface Drawn {
  /** 합친 그림. 밖으로 나가는 것은 이것뿐이다 */
  canvas: HTMLCanvasElement
  /** 다시 고칠 때 쓸 것. 가린 내용은 여기에도 없다 */
  rest: Work
  /** 가리거나 잘라 낸 것이 있다 */
  hides: boolean
}
const canvasOf = (width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  const g = c.getContext('2d')
  if (!g) throw new Error(tr('그림이 너무 커서 만들지 못했습니다.'))
  return [c, g]
}
/** 가리기, 모자이크와 그 아래에 깔린 레이어를 굳힌 바탕. 굳힐 것이 없으면 원래 바탕 그대로다. 크기는 바꾸지 않는다 */
export function bake(source: HTMLCanvasElement, doc: Doc, burned: readonly Layer[], env: Env): HTMLCanvasElement {
  if (!burned.length) return source
  const { width, height } = source
  const [c, g] = canvasOf(width, height)
  g.drawImage(source, 0, 0)
  const page = { x: 0, y: 0, w: width, h: height }
  const holes = burned.filter((l) => l.kind === 'spot')
  const on: Surface = {
    width, height,
    read: (b) => {
      const { data } = g.getImageData(b.x, b.y, b.w, b.h)
      return { data: data as Pixels['data'], width: b.w, height: b.h }
    },
    write: (b, p) => g.putImageData(new ImageData(p.data, p.width, p.height), b.x, b.y),
    draw: (l) => paint(g, l === holes[0] ? holes : l.kind === 'spot' ? [] : [l], page, env)
  }
  burn(on, burned, doc)
  return c
}
function cut(source: HTMLCanvasElement, b: Box): HTMLCanvasElement {
  const [c, g] = canvasOf(b.w, b.h)
  g.drawImage(source, -b.x, -b.y)
  return c
}
/** 바탕과 레이어를 합치고 둘레를 꾸민 그림 */
export function merge({ source, doc }: Pick<Work, 'source' | 'doc'>, env: Env): HTMLCanvasElement {
  const [c, g] = canvasOf(source.width, source.height)
  g.drawImage(source, 0, 0)
  paint(g, doc.layers, { x: 0, y: 0, w: source.width, h: source.height }, env)
  return dress(c, doc.look, doc.unit)
}
export function flatten(work: Work, env: Env): Drawn {
  const { source, doc } = work
  const { width, height } = source
  const { burned, rest } = split(doc, width, height, env)
  const area = cropOf(doc, width, height)
  const baked = bake(source, doc, burned, env)
  const base = area ? cut(baked, area) : baked
  const layers = area ? rest.map((l) => ({ ...l, x: l.x - area.x, y: l.y - area.y })) : rest
  const next: Work = { source: base, bytes: base === source ? work.bytes : null, doc: { ...doc, layers, crop: null } }
  return { canvas: merge(next, env), rest: next, hides: hides(doc, width, height) }
}
