/** 다듬는 절차를 바꾸는 일. 받은 것은 고치지 않고 새로 만들어 돌려준다 */
import { MOST_STEPS, type Step, type StepBox, type StepDoc, type StepView, viewBox } from '../../../../../shared/tools/steps'
import { type Box, type Doc, type Layer, nextId, RED } from '../common/annotate/model'

/** 마우스가 있던 자리에 두르는 원의 지름(배율을 나눈 크기) */
const RING = 56
/** 마우스가 있던 자리. 다듬는 화면에만 보이고 만드는 그림에는 넣지 않는다 */
export function pointerAt(shot: Step['shot']): Box | null {
  if (!shot?.at) return null
  const d = RING * shot.scale
  return { x: shot.at.x - d / 2, y: shot.at.y - d / 2, w: d, h: d }
}
/** 5.31까지는 그 자리에 빨간 고리를 주석으로 넣어 두었다. 앱이 넣은 그대로면 뺀다. 옮기거나 고친 것은 남긴다 */
export function withoutRing(doc: Doc, shot: NonNullable<Step['shot']>): Doc {
  const p = pointerAt(shot)
  // 이름, 투명도, 잠금처럼 처음에 없던 것이 붙었으면 손댄 것이다
  const first: Partial<Layer> = { id: 1, kind: 'oval', ...p, ink: RED, size: 1 }
  const ours = (l: Layer): boolean => !!p && (Object.keys({ ...first, ...l }) as (keyof Layer)[]).every((k) => l[k] === first[k])
  return doc.layers.some(ours) ? { ...doc, layers: doc.layers.filter((l) => !ours(l)) } : doc
}

/** 그림을 k배로 줄일 때의 주석. 좌표는 바탕 그림의 점이고 굵기와 글자는 unit을 따른다 */
export const shrunk = (doc: Doc, k: number): Doc => ({
  ...doc, unit: doc.unit * k,
  layers: doc.layers.map((l) => ({ ...l, x: l.x * k, y: l.y * k, w: l.w * k, h: l.h * k, ...(l.points && { points: l.points.map((v) => v * k) }) }))
})

const at = (doc: StepDoc, steps: Step[]): StepDoc => ({ ...doc, steps })
export const change = (doc: StepDoc, id: string, patch: Partial<Step>): StepDoc => at(doc, doc.steps.map((s) => (s.id === id ? { ...s, ...patch } : s)))
export const indexOf = (doc: StepDoc, id: string | null): number => doc.steps.findIndex((s) => s.id === id)

/** 고른 것들을 한 칸 옮긴다. 떨어져 골랐으면 저마다 옮기되 서로 넘지 않는다 */
export function move(doc: StepDoc, ids: readonly string[], by: -1 | 1): StepDoc {
  const list = [...doc.steps]
  const picked = new Set(ids)
  const order = by < 0 ? list.map((_, i) => i) : list.map((_, i) => list.length - 1 - i)
  let moved = false
  for (const i of order) {
    const j = i + by
    if (!picked.has(list[i]!.id) || j < 0 || j >= list.length || picked.has(list[j]!.id)) continue
    ;[list[i], list[j]] = [list[j]!, list[i]!]
    moved = true
  }
  return moved ? at(doc, list) : doc
}
/** 끌어서 놓기: 고른 것들을 모아 to 번째(옮기기 전의 자리) 앞에 둔다 */
export function moveTo(doc: StepDoc, ids: readonly string[], to: number): StepDoc {
  const picked = doc.steps.filter((s) => ids.includes(s.id))
  if (!picked.length) return doc
  const before = doc.steps.slice(0, to).filter((s) => !ids.includes(s.id))
  const after = doc.steps.slice(to).filter((s) => !ids.includes(s.id))
  const list = [...before, ...picked, ...after]
  return list.every((s, i) => s === doc.steps[i]) ? doc : at(doc, list)
}
export const remove = (doc: StepDoc, ids: readonly string[]): StepDoc => at(doc, doc.steps.filter((s) => !ids.includes(s.id)))
/** 글만 있는 단계를 after 뒤에 둔다. after가 없으면 끝에 */
export function addText(doc: StepDoc, after: string | null, id: string): StepDoc {
  if (doc.steps.length >= MOST_STEPS) return doc
  const i = indexOf(doc, after)
  const step: Step = { id, text: '', shot: null, view: 'all', crop: null, marks: 'ring' }
  return at(doc, i < 0 ? [...doc.steps, step] : doc.steps.toSpliced(i + 1, 0, step))
}
/** 고른 것들을 하나로. keep의 그림과 주석이 남고, 글은 앞에서부터 줄로 잇는다. 자리는 맨 앞 것의 자리다 */
export function merge(doc: StepDoc, ids: readonly string[], keep: string): StepDoc {
  const picked = doc.steps.filter((s) => ids.includes(s.id))
  const kept = picked.find((s) => s.id === keep)
  if (picked.length < 2 || !kept) return doc
  const text = picked.map((s) => s.text.trim()).filter(Boolean).join('\n')
  const first = indexOf(doc, picked[0]!.id)
  const rest = doc.steps.filter((s) => !ids.includes(s.id))
  return at(doc, rest.toSpliced(first, 0, { ...kept, text }))
}
/** 글이 없는 다음 단계. 끝까지 가면 처음부터 */
export function nextBlank(doc: StepDoc, from: string | null): string | null {
  const i = indexOf(doc, from)
  const after = [...doc.steps.slice(i + 1), ...doc.steps.slice(0, i + 1)]
  return after.find((s) => !s.text.trim())?.id ?? null
}
export const blanks = (doc: StepDoc): number => doc.steps.filter((s) => !s.text.trim()).length

// ── 보이는 곳 ──
export const sameBox = (a: StepBox | null, b: StepBox | null): boolean =>
  a === b || (!!a && !!b && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h)
/** 보이는 곳을 고른다. '직접'은 지금 보이는 자리에서 시작한다 */
export function viewOf(step: Step, view: StepView): Partial<Step> {
  if (view !== 'own') return { view, crop: null }
  const shot = step.shot!
  const seen = viewBox(step) ?? { x: Math.round(shot.width / 8), y: Math.round(shot.height / 8), w: Math.round(shot.width * 0.75), h: Math.round(shot.height * 0.75) }
  return { view: 'own', crop: seen }
}
/** 이 단계의 보이는 곳을 그림이 있는 모든 단계에. '직접'은 크기가 같은 화면에만. 바뀐 수를 함께 돌려준다 */
export function viewAll(doc: StepDoc, from: string): { doc: StepDoc; changed: number } {
  const source = doc.steps.find((s) => s.id === from)
  if (!source?.shot) return { doc, changed: 0 }
  let changed = 0
  const steps = doc.steps.map((s) => {
    if (!s.shot || s.id === from) return s
    if (source.view === 'own' && (s.shot.width !== source.shot!.width || s.shot.height !== source.shot!.height)) return s
    if (s.view === source.view && sameBox(s.crop, source.view === 'own' ? source.crop : null)) return s
    changed++
    return { ...s, view: source.view, crop: source.view === 'own' ? source.crop : null }
  })
  return { doc: changed ? at(doc, steps) : doc, changed }
}

// ── 가리기 ──
export const isCover = (l: Layer): boolean => l.kind === 'cover' || l.kind === 'mosaic'
export const covered = (marks: Doc | undefined): boolean => !!marks?.layers.some((l) => isCover(l) && !l.hidden)
/** 가리는 레이어를 다른 단계의 주석에 넣는다. 같은 자리에 이미 있으면 그대로다 */
export function withCover(marks: Doc, cover: Layer): Doc {
  const same = marks.layers.some((l) => l.kind === cover.kind && sameBox(l, cover))
  return same ? marks : { ...marks, layers: [...marks.layers, { ...cover, id: nextId(marks), group: undefined, locked: undefined }] }
}
/** 모두에 가릴 때 넣을 단계와 크기가 달라 못 넣는 수 */
export function coverTargets(doc: StepDoc, from: Pick<NonNullable<Step['shot']>, 'width' | 'height'>): { ids: string[]; other: number } {
  const shots = doc.steps.filter((s) => s.shot)
  const same = shots.filter((s) => s.shot!.width === from.width && s.shot!.height === from.height)
  return { ids: same.map((s) => s.id), other: shots.length - same.length }
}
