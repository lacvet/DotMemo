/** 다듬기 창의 상태: 초안과 주석, 되돌리기 한 줄, 고른 단계, 저장 */
import { create } from 'zustand'
import type { Place } from '../../../../../shared/tools/place'
import type { StepDoc, StepsInbox } from '../../../../../shared/tools/steps'
import { api } from '../../../lib/api'
import { blank, type Doc } from '../common/annotate/model'
import { packLayers, unpackLayers } from '../common/annotate/pack'
import { indexOf, withoutRing } from './model'

/** 되돌릴 수 있는 것 한 벌. marks는 읽은 단계의 것만 든다 */
export interface Snap {
  doc: StepDoc
  marks: Readonly<Record<string, Doc>>
}
export type Saving = 'saved' | 'saving' | 'failed'
export interface Sheet {
  past: Snap[]
  now: Snap | null
  next: Snap[]
  from: Place | null
  /** 지금 보는 단계와 고른 단계들. 고른 것에는 늘 지금 보는 것이 든다 */
  current: string | null
  picked: readonly string[]
  /** 지금 보는 단계의 주석이 밖에서 바뀌면 오른다 */
  rev: number
  saving: Saving
  /** 모든 단계를 가리려고 그리는 중 */
  covering: boolean
  /** 마우스가 있던 자리를 그림 위에 보인다. 창을 열 때마다 켜져 있다 */
  pointer: boolean
  /** 방금 모든 단계에 가렸다. 가린 표시가 위에서부터 차례로 나타난다 */
  wave: boolean
  /** 그린 가리기를 모든 단계에 넓힐지 물을 것 */
  offer: { step: string; layer: number } | null
  /** 남길 그림을 물을 단계들 */
  merging: readonly string[] | null
  making: boolean
  said: string
}
const KEEP = 100
/** 이어 친 글은 이 안에서 되돌리기 한 번이 된다 */
const JOIN = 800
const EMPTY: Sheet = {
  past: [], now: null, next: [], from: null, current: null, picked: [], rev: 0, saving: 'saved', covering: false, pointer: true, wave: false, offer: null, merging: null, making: false, said: ''
}
export const useSheet = create<Sheet>()(() => EMPTY)

let last = { key: '', at: 0 }
/** 바꾼다. key가 같은 것이 잇따르거나 join이면 앞의 것과 되돌리기 한 번으로 묶는다. outside: 주석 화면이 모르는 곳에서 바꿨다 */
export function edit(f: (s: Snap) => Snap, { key = '', outside = false, join = false } = {}): void {
  const x = useSheet.getState()
  if (!x.now) return
  const now = f(x.now)
  if (now === x.now) return
  const t = performance.now()
  const joined = x.past.length > 0 && (join || (!!key && key === last.key && t - last.at < JOIN))
  last = { key, at: t }
  const past = joined ? x.past : [...x.past, x.now].slice(-KEEP)
  useSheet.setState({ now, past, next: [], rev: outside ? x.rev + 1 : x.rev })
  pickAlive()
  saveSoon()
}
export const editDoc = (f: (d: StepDoc) => StepDoc, o?: { key?: string; outside?: boolean }): void =>
  edit((s) => {
    const doc = f(s.doc)
    return doc === s.doc ? s : { ...s, doc }
  }, o)

function walk(back: boolean): void {
  const x = useSheet.getState()
  const [from, to] = back ? [x.past, x.next] : [x.next, x.past]
  const snap = back ? from.at(-1) : from[0]
  if (!snap || !x.now) return
  last = { key: '', at: 0 }
  const rest = back ? from.slice(0, -1) : from.slice(1)
  const other = back ? [x.now, ...to] : [...to, x.now]
  useSheet.setState({ now: snap, past: back ? rest : other, next: back ? other : rest, rev: x.rev + 1 })
  pickAlive()
  saveSoon()
}
export const undo = (): void => walk(true)
export const redo = (): void => walk(false)

/** 없어진 단계를 보고 있으면 그 자리의 다음 것으로 옮긴다 */
function pickAlive(): void {
  const { now, current, picked, past } = useSheet.getState()
  if (!now) return
  const steps = now.doc.steps
  const alive = picked.filter((id) => indexOf(now.doc, id) >= 0)
  if (current && indexOf(now.doc, current) >= 0) {
    if (alive.length !== picked.length) useSheet.setState({ picked: alive.length ? alive : [current] })
    return
  }
  const was = past.at(-1)?.doc.steps.findIndex((s) => s.id === current) ?? 0
  const next = steps[Math.min(Math.max(was, 0), steps.length - 1)]?.id ?? null
  useSheet.setState({ current: next, picked: next ? [next] : [] })
}
export function select(id: string, how: 'one' | 'range' | 'toggle' = 'one'): void {
  const { now, current, picked } = useSheet.getState()
  if (!now) return
  if (how === 'range' && current) {
    const [a, b] = [indexOf(now.doc, current), indexOf(now.doc, id)]
    const range = now.doc.steps.slice(Math.min(a, b), Math.max(a, b) + 1).map((s) => s.id)
    useSheet.setState({ picked: range, current: id })
  } else if (how === 'toggle') {
    const next = picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]
    if (!next.length) return
    useSheet.setState({ picked: next, current: next.includes(id) ? id : next.at(-1)! })
  } else if (current !== id || picked.length !== 1) {
    useSheet.setState({ current: id, picked: [id] })
  }
}

// ── 주석 ──
const saved = new Map<string, Doc>()
/** 단계의 주석을 읽어 둔다. 처음 것이므로 되돌리기의 앞뒤에도 같은 것을 넣는다 */
export async function ensure(id: string): Promise<Doc | null> {
  const x = useSheet.getState()
  const step = x.now?.doc.steps.find((s) => s.id === id)
  if (!step?.shot) return null
  const had = x.now!.marks[id]
  if (had) return had
  let doc: Doc | null = null
  if (step.marks === 'own') {
    const bytes = await api.steps.marks(id)
    const read = bytes && (await unpackLayers(bytes))
    doc = read && withoutRing(read, step.shot)
    if (doc) saved.set(id, doc)
  }
  doc ??= blank(step.shot.width)
  const late = useSheet.getState()
  if (!late.now) return doc
  const put = (s: Snap): Snap => (s.marks[id] ? s : { ...s, marks: { ...s.marks, [id]: doc! } })
  useSheet.setState({ now: put(late.now), past: late.past.map(put), next: late.next.map(put) })
  return useSheet.getState().now!.marks[id]!
}

// ── 저장 ──
let timer: ReturnType<typeof setTimeout> | undefined
let chain: Promise<unknown> = Promise.resolve()
let dirty = false
function saveSoon(): void {
  dirty = true
  useSheet.setState({ saving: 'saving' })
  clearTimeout(timer)
  timer = setTimeout(() => void flush(), 400)
}
/** 밀린 것을 지금 적는다. 적지 못하면 까닭을 돌려준다 */
export function flush(): Promise<string | null> {
  clearTimeout(timer)
  const run = chain.then(async (): Promise<string | null> => {
    const { now } = useSheet.getState()
    if (!dirty || !now) return null
    dirty = false
    try {
      const files: Record<string, Uint8Array<ArrayBuffer>> = {}
      const wrote: [string, Doc][] = []
      for (const s of now.doc.steps) {
        const doc = s.marks === 'own' ? now.marks[s.id] : undefined
        if (!doc || saved.get(s.id) === doc) continue
        files[s.id] = packLayers(doc)
        wrote.push([s.id, doc])
      }
      await api.steps.save(now.doc, files)
      for (const [id, doc] of wrote) saved.set(id, doc)
      if (!dirty) useSheet.setState({ saving: 'saved' })
      return null
    } catch (e) {
      dirty = true
      useSheet.setState({ saving: 'failed' })
      return e instanceof Error ? e.message : String(e)
    }
  })
  chain = run
  return run
}

/** 새로 열거나, 더 찍고 돌아온 것을 받는다 */
export function take(x: StepsInbox): void {
  if (x.from !== undefined) useSheet.setState({ from: x.from })
  const doc = x.doc
  if (!doc) return
  const old = useSheet.getState()
  const had = new Set(old.now?.doc.id === doc.id ? old.now.doc.steps.map((s) => s.id) : [])
  saved.clear()
  dirty = false
  clearTimeout(timer)
  // 처음 여는 것은 글이 없는 첫 단계에서, 더 찍고 돌아온 것은 새로 찍은 첫 단계에서
  const fresh = had.size ? doc.steps.find((s) => !had.has(s.id)) : undefined
  const keep = had.size && old.current && indexOf(doc, old.current) >= 0 ? old.current : null
  const current = fresh?.id ?? keep ?? doc.steps.find((s) => !s.text)?.id ?? doc.steps[0]?.id ?? null
  useSheet.setState({ ...EMPTY, from: x.from, now: { doc, marks: {} }, current, picked: current ? [current] : [], rev: old.rev + 1 })
}
export function forget(): void {
  saved.clear()
  dirty = false
  clearTimeout(timer)
  useSheet.setState(EMPTY)
}
