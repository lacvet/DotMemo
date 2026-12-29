/** 끌거나 눌러서 생기는 레이어. 끄는 동안 보이는 것과 놓았을 때 생기는 것이 같은 함수에서 나온다 */
import { KINDS } from './kinds'
import { widthOf } from './kinds/stroke'
import { type Box, constrain, type Doc, type Draft, type Kind, lineOf, normal, type Point, type Size, strokeOf } from './model'
import { along, type Ruler, type Side } from './ruler'

/** 지금 도구로 고른 색과 굵기 */
export interface Brush {
  kind: Kind
  ink: string
  size: Size
  mono?: boolean
}
export interface Pull {
  from: Point
  to: Point
  /** 펜과 형광펜이 지난 점 */
  path: readonly Point[]
  /** Shift를 누르고 있다 */
  straight: boolean
  /** 눈금자의 모서리에서 시작했다 */
  side: Side | null
}
export function pulled(b: Brush, p: Pull, ruler: Ruler | null, unit: number): Draft {
  const { form } = KINDS[b.kind]
  const line = form === 'stroke' ? widthOf(b, unit) : lineOf(b.size, unit)
  const held = ruler && p.side ? (at: Point): Point => along(ruler, p.side!, at, line) : null
  const [from, to] = held ? [held(p.from), held(p.to)] : [p.from, p.to]
  if (form === 'stroke') {
    const even = p.straight || !!held
    return { ...b, ...strokeOf(even ? [from, to] : p.path), ...(even && { even }) }
  }
  if (form === 'point') return { ...b, ...to, w: 0, h: 0 }
  const [w, h] = [to.x - from.x, to.y - from.y]
  const size = p.straight && !held ? constrain(form, w, h) : { w, h }
  return { ...b, ...(form === 'box' ? normal({ ...from, ...size }) : { ...from, ...size }) }
}
/** 누르기만 하고 끌지 않았으면 도형으로 보지 않는다. 펜은 점도 찍힌다 */
export function isTiny(l: Draft, unit: number): boolean {
  const { form } = KINDS[l.kind]
  if (form === 'point' || form === 'stroke') return false
  return (form === 'ends' ? Math.hypot(l.w, l.h) : Math.min(Math.abs(l.w), Math.abs(l.h))) < 3 * unit
}
/** 키보드로 넣은 것은 보이는 곳의 가운데에서 시작한다. 같은 자리에 겹치지 않게 조금씩 옮긴다 */
export function centred(b: Brush, d: Doc, seen: Box, ruler: Ruler | null): Draft {
  const { form } = KINDS[b.kind]
  const step = (d.layers.length % 6) * 12 * d.unit
  const middle = { x: seen.x + seen.w / 2 + step, y: seen.y + seen.h / 2 + step }
  const [w, h] = form === 'point' ? [0, 0] : [seen.w / 4, form === 'box' ? seen.h / 8 : form === 'ends' ? -seen.h / 6 : 0]
  if (ruler && (form === 'stroke' || form === 'ends')) {
    const [slope, half] = [(ruler.angle * Math.PI) / 180, ruler.length / 4]
    const [a, z] = [-half, half].map((far) => ({ x: ruler.x + far * Math.cos(slope), y: ruler.y + far * Math.sin(slope) }))
    return pulled(b, { from: a!, to: z!, path: [], straight: true, side: 1 }, ruler, d.unit)
  }
  const from = { x: middle.x - w / 2, y: middle.y - h / 2 }
  const to = { x: from.x + w, y: from.y + h }
  return pulled(b, { from, to, path: [from, to], straight: form === 'stroke', side: null }, null, d.unit)
}
