/**
 * 그림 편집의 자료. 고칠 때마다 새 문서를 만들고, 바뀌지 않은 타일은 앞 문서와 함께 쓴다. 그래서 되돌리기는 앞 문서로 돌아가는 것이다.
 * 타일이 무엇인지는 모른다(T). 작업자에서는 캔버스이고 시험에서는 아무 값이나 된다
 */
import type { Layer as Mark } from '../common/annotate/model'
import type { Mask } from './vendor/selection-mask'
import { type Msg, tr, trLater } from '../../../../../shared/i18n'

/** 새로 만들거나 바꿀 때의 가장 긴 변 */
export const SIDE = 30_000
export const BLENDS = [
  { value: 'normal', label: trLater('보통'), op: 'source-over' },
  { value: 'multiply', label: trLater('곱하기'), op: 'multiply' },
  { value: 'screen', label: trLater('스크린'), op: 'screen' },
  { value: 'overlay', label: trLater('오버레이'), op: 'overlay' },
  { value: 'darken', label: trLater('어둡게'), op: 'darken' },
  { value: 'lighten', label: trLater('밝게'), op: 'lighten' },
  { value: 'difference', label: trLater('차이'), op: 'difference' },
  { value: 'color', label: trLater('색'), op: 'color' }
] as const satisfies readonly { value: string; label: Msg; op: GlobalCompositeOperation }[]
export type Blend = (typeof BLENDS)[number]['value']
export const opOf = (b: Blend): GlobalCompositeOperation => BLENDS.find((x) => x.value === b)!.op

interface Base {
  id: number
  name: string
  hidden: boolean
  locked: boolean
  /** 0 이상 1 이하 */
  opacity: number
  blend: Blend
}
export type Tiles<T> = ReadonlyMap<number, T>
export interface PixelLayer<T> extends Base {
  kind: 'pixels'
  /** 자리(왼쪽 위부터 오른쪽으로 센 번호)마다 타일 하나. 빈 자리는 없다 */
  tiles: Tiles<T>
}
/** 다시 고칠 수 있는 주석. 그리는 법은 주석 창과 같다 */
export interface MarkLayer extends Base {
  kind: 'mark'
  mark: Mark
  /** 굵기와 글자 크기에 곱하는 값 */
  unit: number
  /** 가운데를 축으로 돌린 각도 */
  turn: number
}
export type Layer<T> = PixelLayer<T> | MarkLayer
export interface Doc<T> {
  w: number
  h: number
  /** 뒤에 있을수록 위에 보인다. 한 장은 늘 있다 */
  layers: readonly Layer<T>[]
  /** 고른 레이어 */
  active: number
  sel: Mask | null
  /** 가린 것을 굳혔거나 잘라 낸 것이 있다. 저장하면 원래 그림을 남기지 않는다 */
  gone?: boolean
}
export type LayerPatch = Partial<Pick<Base, 'name' | 'hidden' | 'locked' | 'opacity' | 'blend'>>

export const layerOf = <T>(d: Doc<T>, id = d.active): Layer<T> | undefined => d.layers.find((l) => l.id === id)
export const indexOf = <T>(d: Doc<T>, id = d.active): number => d.layers.findIndex((l) => l.id === id)
export const nextId = <T>(d: Doc<T>): number => 1 + Math.max(0, ...d.layers.map((l) => l.id))
export const pixels = <T>(id: number, name: string, tiles: Tiles<T> = new Map()): PixelLayer<T> =>
  ({ kind: 'pixels', id, name, hidden: false, locked: false, opacity: 1, blend: 'normal', tiles })
export const docOf = <T>(w: number, h: number, layer: PixelLayer<T>): Doc<T> => ({ w, h, layers: [layer], active: layer.id, sel: null })

/** '레이어 3'처럼 아직 없는 이름 */
export function freeName<T>(d: Doc<T>, stem: string): string {
  const used = new Set(d.layers.map((l) => l.name))
  for (let i = d.layers.length + 1; ; i++) if (!used.has(`${stem} ${i}`)) return `${stem} ${i}`
}
/** 넣는 그림의 이름. 같은 이름이 있을 때만 번호를 붙인다 */
export const nameFor = <T>(d: Doc<T>, name: string): string => (d.layers.some((l) => l.name === name) ? freeName(d, name) : name)
export const replace = <T>(d: Doc<T>, id: number, make: (l: Layer<T>) => Layer<T>): Doc<T> =>
  ({ ...d, layers: d.layers.map((l) => (l.id === id ? make(l) : l)) })
export const patch = <T>(d: Doc<T>, id: number, p: LayerPatch): Doc<T> => replace(d, id, (l) => ({ ...l, ...p }))
/** 고른 레이어의 바로 위에 넣고 그것을 고른다 */
export function insert<T>(d: Doc<T>, l: Layer<T>, at = indexOf(d) + 1): Doc<T> {
  return { ...d, layers: d.layers.toSpliced(at, 0, l), active: l.id }
}
/** 마지막 한 장은 지우지 않는다 */
export function remove<T>(d: Doc<T>, id: number): Doc<T> {
  const at = indexOf(d, id)
  if (at < 0 || d.layers.length < 2) return d
  const layers = d.layers.toSpliced(at, 1)
  return { ...d, layers, active: d.active === id ? layers[Math.max(0, at - 1)]!.id : d.active }
}
/** 아래에서부터 센 자리로 옮긴다 */
export function moveTo<T>(d: Doc<T>, id: number, to: number): Doc<T> {
  const from = indexOf(d, id)
  const at = Math.max(0, Math.min(d.layers.length - 1, to))
  return from < 0 || from === at ? d : { ...d, layers: d.layers.toSpliced(from, 1).toSpliced(at, 0, d.layers[from]!) }
}
/** 바뀐 타일만 바꿔 끼운다. null은 비었다는 뜻이다 */
export function withTiles<T>(tiles: Tiles<T>, changed: ReadonlyMap<number, T | null>): Tiles<T> {
  const out = new Map(tiles)
  for (const [k, t] of changed) {
    if (t) out.set(k, t)
    else out.delete(k)
  }
  return out
}
export const tilesOf = <T>(d: Doc<T>): T[] => d.layers.flatMap((l) => (l.kind === 'pixels' ? [...l.tiles.values()] : []))

// ── 되돌리기 ──
/** 목록에 남기는 수 */
export const KEEP = 100
export interface Step<T> {
  /** 목록에서 한 번 쓰고 다시 쓰지 않는 번호 */
  id: number
  label: string
  icon: string
  doc: Doc<T>
}
export interface History<T> {
  steps: readonly Step<T>[]
  at: number
}
export const begin = <T>(doc: Doc<T>, label = tr('열기'), icon = 'image'): History<T> => ({ steps: [{ id: 1, label, icon, doc }], at: 0 })
export const current = <T>(h: History<T>): Doc<T> => h.steps[h.at]!.doc
/** 되돌린 뒤에 고치면 그 뒤의 것은 사라진다 */
export function commit<T>(h: History<T>, doc: Doc<T>, label: string, icon: string, keep = KEEP): History<T> {
  const id = 1 + Math.max(...h.steps.map((s) => s.id))
  const steps = [...h.steps.slice(0, h.at + 1), { id, label, icon, doc }].slice(-keep)
  return { steps, at: steps.length - 1 }
}
export const goTo = <T>(h: History<T>, at: number): History<T> => (h.steps[at] && at !== h.at ? { ...h, at } : h)
/** 목록에 남기지 않는 변화(레이어 고르기) */
export const amend = <T>(h: History<T>, doc: Doc<T>): History<T> => ({ ...h, steps: h.steps.with(h.at, { ...h.steps[h.at]!, doc }) })
