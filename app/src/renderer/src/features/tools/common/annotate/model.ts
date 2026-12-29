/** 주석의 자료: 레이어 목록, 자를 자리, 테두리와 여백. 그림은 건드리지 않고 이 자료만 바뀐다. 좌표는 모두 바탕 그림의 점이다 */
import { type Msg, trLater } from '../../../../../../shared/i18n'

export type Kind = 'pen' | 'marker' | 'arrow' | 'line' | 'box' | 'oval' | 'text' | 'number' | 'spot' | 'measure' | 'cover' | 'mosaic' | 'picture'
/** 끌거나 눌러서 쓰는 도구. 그림 얹기는 파일을 고르면 바로 끝나므로 도구가 아니다 */
export type Tool = 'select' | 'eraser' | 'crop' | Exclude<Kind, 'picture'>
export interface Point {
  x: number
  y: number
}
export interface Box extends Point {
  w: number
  h: number
}
/** 얹은 그림. 바뀌지 않으므로 레이어끼리 함께 쓴다 */
export interface Picture {
  image: ImageBitmap
  bytes: Uint8Array<ArrayBuffer>
}
/**
 * 화살표, 선, 치수선은 (x, y)에서 (x+w, y+h)로 가므로 w와 h가 음수일 수 있다. 번호와 글은 x, y만 쓴다.
 * 목록의 뒤에 있을수록 위에 보인다
 */
export interface Layer extends Box {
  id: number
  kind: Kind
  ink: string
  size: Size
  text?: string
  /** 글자 폭이 같은 글꼴 */
  mono?: boolean
  n?: number
  /** 모자이크의 색을 흩뜨리는 씨앗. 다시 그려도 같은 모양이 나온다 */
  seed?: number
  /** 그은 선이 지난 점. (x, y)에서 잰 값을 x, y, x, y… 로 적는다 */
  points?: readonly number[]
  /** 눈금자를 대거나 곧게 그었다. 굵기가 고르다 */
  even?: boolean
  picture?: Picture
  name?: string
  hidden?: boolean
  locked?: boolean
  /** 0보다 크고 1 이하. 없으면 1 */
  opacity?: number
  /** 함께 묶은 레이어는 이 번호가 같고 목록에서 이어져 있다 */
  group?: number
}
export type Draft = Omit<Layer, 'id'>
export type Size = 0 | 1 | 2
/** 그림 둘레의 꾸밈. 저장하는 그림에만 넣고 바탕은 그대로 둔다 */
export interface Look {
  border: string | null
  shadow: boolean
  pad: Size | null
  back: string
}
export interface Doc {
  layers: readonly Layer[]
  crop: Box | null
  look: Look
  /** 굵기와 글자 크기에 곱하는 값. 자른 뒤에 다시 열어도 굵기가 달라지지 않게 적어 둔다 */
  unit: number
}
export const PLAIN: Look = { border: null, shadow: false, pad: null, back: '#ffffff' }
/** 큰 그림에서는 굵게 그린다. 배율이 2인 화면을 찍은 그림에서 선이 실처럼 보이지 않게 한다 */
export const unitOf = (width: number): number => Math.min(4, Math.max(1, width / 1000))
export const blank = (width: number): Doc => ({ layers: [], crop: null, look: PLAIN, unit: unitOf(width) })
export const hasLook = (k: Look): boolean => k.border !== null || k.shadow || k.pad !== null
export const isBlank = (d: Doc): boolean => !d.layers.length && !d.crop && !hasLook(d.look)

/** 그림에 찍히는 색이라 테마와 상관없이 같다 */
export const INKS = [
  { value: '#e5484d', label: trLater('빨강') },
  { value: '#f76b15', label: trLater('주황') },
  { value: '#ffc53d', label: trLater('노랑') },
  { value: '#30a46c', label: trLater('초록') },
  { value: '#0090ff', label: trLater('파랑') },
  { value: '#8e4ec6', label: trLater('보라') },
  { value: '#111113', label: trLater('검정') },
  { value: '#ffffff', label: trLater('흰색') }
] as const
export const RED = INKS[0].value
export const YELLOW = INKS[2].value
export const BLACK = INKS[6].value
/** 밝은 색 위에는 검은 글자를 쓴다 */
export const onInk = (ink: string): string => {
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(ink.slice(i, i + 2), 16))
  return (r! * 299 + g! * 587 + b! * 114) / 1000 > 160 ? BLACK : '#ffffff'
}
export const SIZES: readonly { value: Size; label: Msg }[] = [
  { value: 0, label: trLater('가늘게') },
  { value: 1, label: trLater('보통') },
  { value: 2, label: trLater('굵게') }
]
export const lineOf = (size: Size, unit: number): number => [2, 4, 7][size]! * unit
export const fontOf = (size: Size, unit: number): number => [16, 22, 32][size]! * unit

// ── 네모 ──
/** 왼쪽 위에서 시작하는 네모로 바꾼다 */
export const normal = (b: Box): Box => ({ x: Math.min(b.x, b.x + b.w), y: Math.min(b.y, b.y + b.h), w: Math.abs(b.w), h: Math.abs(b.h) })
/** 그림 안에 있는 부분. 밖이면 null */
export function inside(b: Box, width: number, height: number): Box | null {
  const n = normal(b)
  const x = Math.max(0, n.x)
  const y = Math.max(0, n.y)
  const w = Math.min(width, n.x + n.w) - x
  const h = Math.min(height, n.y + n.h) - y
  return w > 0 && h > 0 ? { x, y, w, h } : null
}
export const meets = (a: Box, b: Box): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
export const holds = (b: Box, x: number, y: number): boolean => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h
export const within = (a: Box, b: Box): boolean => a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h

// ── 레이어 하나 ──
const top = (list: readonly number[]): number => 1 + Math.max(0, ...list)
export const nextId = (d: Doc): number => top(d.layers.map((l) => l.id))
export const nextNumber = (d: Doc): number => top(d.layers.map((l) => l.n ?? 0))
export function add(d: Doc, l: Draft): { doc: Doc; id: number } {
  const id = nextId(d)
  return { doc: { ...d, layers: [...d.layers, { ...l, id }] }, id }
}
export const change = (d: Doc, ids: readonly number[], patch: Partial<Layer> | ((l: Layer) => Partial<Layer>)): Doc => ({
  ...d, layers: d.layers.map((l) => (ids.includes(l.id) ? { ...l, ...(typeof patch === 'function' ? patch(l) : patch) } : l))
})
/** 비추기는 여럿이 어둠 한 장을 함께 쓴다. 옅기를 바꾸면 모두 함께 바뀐다 */
export const sharing = (d: Doc, ids: readonly number[]): number[] =>
  d.layers.filter((l) => ids.includes(l.id) || (l.kind === 'spot' && d.layers.some((x) => x.kind === 'spot' && ids.includes(x.id)))).map((l) => l.id)
export const remove = (d: Doc, ids: readonly number[]): Doc =>
  d.layers.some((l) => ids.includes(l.id)) ? { ...d, layers: d.layers.filter((l) => !ids.includes(l.id)) } : d

/** 그은 점을 레이어로 바꾼다. 소수점 아래 한 자리면 화면에서 구별되지 않는다 */
export function strokeOf(all: readonly Point[]): Pick<Layer, 'x' | 'y' | 'w' | 'h' | 'points'> {
  const [xs, ys] = [all.map((p) => p.x), all.map((p) => p.y)]
  const least = (v: number[]): number => v.reduce((a, b) => Math.min(a, b), Number.POSITIVE_INFINITY)
  const most = (v: number[]): number => v.reduce((a, b) => Math.max(a, b), Number.NEGATIVE_INFINITY)
  const [x, y] = [least(xs), least(ys)]
  const round = (v: number): number => Math.round(v * 10) / 10
  return { x, y, w: most(xs) - x, h: most(ys) - y, points: all.flatMap((p) => [round(p.x - x), round(p.y - y)]) }
}
/** Shift를 누르고 끌면 선은 45도씩, 네모는 정사각형으로 맞춘다 */
export function constrain(form: 'ends' | 'box', w: number, h: number): { w: number; h: number } {
  if (form === 'box') {
    const side = Math.max(Math.abs(w), Math.abs(h))
    return { w: side * (w < 0 ? -1 : 1), h: side * (h < 0 ? -1 : 1) }
  }
  const step = Math.PI / 4
  const angle = Math.round(Math.atan2(h, w) / step) * step
  const long = Math.hypot(w, h)
  return { w: Math.cos(angle) * long, h: Math.sin(angle) * long }
}

// ── 자르기 ──
/** 자를 자리는 그림 안의 점에 맞춘다. 너무 작거나 그림 밖이면 null */
const LEAST = 8
export function cropAt(b: Box, width: number, height: number): Box | null {
  const n = inside(b, width, height)
  if (!n) return null
  const x = Math.ceil(n.x)
  const y = Math.ceil(n.y)
  const w = Math.floor(n.x + n.w) - x
  const h = Math.floor(n.y + n.h) - y
  return w >= LEAST && h >= LEAST ? { x, y, w, h } : null
}
/** 화살표 키로 옮기거나 크기를 바꾼 자를 자리. 그림 밖으로 나가지 않는다 */
export function moveCrop(b: Box, [dx, dy]: readonly [number, number], resize: boolean, width: number, height: number): Box {
  const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v))
  return resize
    ? { ...b, w: clamp(b.w + Math.round(dx), LEAST, width - b.x), h: clamp(b.h + Math.round(dy), LEAST, height - b.y) }
    : { ...b, x: clamp(b.x + Math.round(dx), 0, width - b.w), y: clamp(b.y + Math.round(dy), 0, height - b.h) }
}

// ── 되돌리기 ──
const KEEP = 50
export interface History {
  past: readonly Doc[]
  now: Doc
  next: readonly Doc[]
}
export const start = (now: Doc): History => ({ past: [], now, next: [] })
export const put = (h: History, now: Doc): History => (now === h.now ? h : { past: [...h.past, h.now].slice(-KEEP), now, next: [] })
export const undo = (h: History): History => (h.past.length ? { past: h.past.slice(0, -1), now: h.past.at(-1)!, next: [h.now, ...h.next] } : h)
export const redo = (h: History): History => (h.next.length ? { past: [...h.past, h.now], now: h.next[0]!, next: h.next.slice(1) } : h)
