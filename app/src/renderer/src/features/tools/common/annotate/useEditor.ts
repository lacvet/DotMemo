/** 주석 화면의 상태와 할 일. 도구 막대, 레이어 목록, 그림, 키보드가 모두 여기의 일을 부른다 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toastError } from '../../../../lib/toast'
import { readBitmap } from '../picture'
import type { Work } from './flatten'
import { type Env, KINDS, titleOf } from './kinds'
import { bind, duplicate, moveTo, shift, unbind, whole } from './list'
import {
  add, type Box, change, cropAt, type Doc, type Draft, type History, type Kind, type Layer, type Look, moveCrop, nextNumber, put, redo, remove, type Size,
  start, type Tool, undo
} from './model'
import { envOf } from './paint'
import { centred, isTiny } from './place'
import type { Ruler } from './ruler'
import { tr } from '../../../../../../shared/i18n'

/** 쓰는 중인 글 */
export interface Writing {
  /** 고치던 글. 새 글이면 null */
  id: number | null
  x: number
  y: number
  text: string
}
type Brushes = Record<Kind, { ink: string; size: Size }>
/** 그림을 바꿔 열어도 지난번에 쓰던 색과 굵기에서 시작한다. 앱을 끄면 잊는다 */
let kept: { brushes: Brushes; mono: boolean; tool: Tool } = {
  brushes: Object.fromEntries(Object.entries(KINDS).map(([k, x]) => [k, { ink: x.ink, size: 1 }])) as unknown as Brushes, mono: false, tool: 'arrow'
}
export const newSeed = (): number => crypto.getRandomValues(new Uint32Array(1))[0]!
export const isKind = (t: Tool): t is Exclude<Kind, 'picture'> => t !== 'select' && t !== 'eraser' && t !== 'crop'
const LIMIT = 30 * 1024 * 1024

export interface Editor {
  doc: Doc
  env: Env
  width: number
  height: number
  tool: Tool
  picked: readonly number[]
  chosen: readonly Layer[]
  /** 색과 굵기를 바꿀 종류. 없으면 null */
  kind: Kind | null
  brushes: Brushes
  mono: boolean
  writing: Writing | null
  ruler: Ruler | null
  said: string
  canUndo: boolean
  canRedo: boolean
  /** 지금 보이는 곳. 키보드로 넣은 것이 여기에 생긴다 */
  seen: { current: Box }
  say(text: string): void
  use(t: Tool): void
  pick(ids: readonly number[], more?: boolean): void
  pickNext(): void
  place(l: Draft): void
  placeHere(): void
  patch(ids: readonly number[], p: Partial<Layer> | ((l: Layer) => Partial<Layer>)): void
  brush(p: { ink?: string; size?: Size }): void
  setMono(on: boolean): void
  drop(ids: readonly number[]): void
  copy(): void
  move(by: 1 | -1): void
  reorder(id: number, over: number): void
  group(on: boolean): void
  /** 숨기거나 잠근다. 묶은 것은 함께 바뀐다 */
  toggle(id: number, what: 'hidden' | 'locked'): void
  crop(b: Box | null): void
  nudge(dx: number, dy: number, resize: boolean): void
  look(k: Partial<Look>): void
  write(w: Writing | null): void
  edit(id: number): void
  /** 쓰던 글을 끝낸다 */
  finish(): void
  undo(): void
  redo(): void
  setRuler(r: Ruler | null): void
  addPicture(file: Blob): Promise<void>
  /** 쓰던 글까지 넣은 자료 */
  settled(): Doc
  /** 밖에서 바꾼 자료로 갈아 끼운다. 여기의 되돌리기는 비운다 */
  reset(d: Doc): void
}

/** 종류마다 놓을 때 정하는 값 */
const extra = (kind: Kind, d: Doc): Partial<Layer> => ({
  ...(kind === 'number' && { n: nextNumber(d) }), ...(kind === 'mosaic' && { seed: newSeed() }),
  ...(kind === 'spot' && { opacity: d.layers.find((l) => l.kind === 'spot')?.opacity })
})

export function useEditor({ source, doc: first }: Work, onChange?: (d: Doc) => void, given?: Tool): Editor {
  const { width, height } = source
  const [history, setHistory] = useState<History>(() => start(first))
  const [tool, setTool] = useState<Tool>(given ?? kept.tool)
  const [brushes, setBrushes] = useState(kept.brushes)
  const [mono, setMono] = useState(kept.mono)
  const [picked, setPicked] = useState<readonly number[]>([])
  const [writing, setWriting] = useState<Writing | null>(null)
  const [said, setSaid] = useState('')
  const [ruler, setRuler] = useState<Ruler | null>(null)
  const seen = useRef<Box>({ x: 0, y: 0, w: width, h: height })
  const doc = history.now
  const env = useMemo(() => envOf(doc.unit), [doc.unit])
  const chosen = useMemo(() => doc.layers.filter((l) => picked.includes(l.id)), [doc.layers, picked])
  const kind = chosen.length ? (chosen.every((l) => l.kind === chosen[0]!.kind) ? chosen[0]!.kind : null) : isKind(tool) ? tool : null
  // 켤 때 골라 준 도구는 다음에 열 때까지 이어지지 않는다
  useEffect(() => { kept = { brushes, mono, tool: tool === given ? kept.tool : tool } }, [brushes, mono, tool, given])

  const set = (now: Doc): void => setHistory((h) => put(h, now))
  const free = (ids: readonly number[]): number[] => doc.layers.filter((l) => ids.includes(l.id) && !l.locked).map((l) => l.id)
  /** 쓰던 글을 레이어로 만든 자료. 비웠으면 지운다 */
  const settle = useCallback((d: Doc, w: Writing | null): Doc => {
    if (!w) return d
    const text = w.text.trimEnd()
    if (w.id !== null) return text ? (d.layers.find((l) => l.id === w.id)?.text === text ? d : change(d, [w.id], { text })) : remove(d, [w.id])
    return text ? add(d, { kind: 'text', x: w.x, y: w.y, w: 0, h: 0, ...brushes.text, text, ...(mono && { mono }) }).doc : d
  }, [brushes.text, mono])
  // 쓰는 중인 글도 바뀐 것으로 알린다. 알리지 않으면 저장할 수 없고, 닫을 때 묻지 않고 버린다
  useEffect(() => onChange?.(settle(doc, writing)), [doc, writing, settle, onChange])
  const finish = (): void => {
    if (!writing) return
    set(settle(doc, writing))
    setWriting(null)
  }
  /** 쓰던 글도 한 번에 되돌린 것으로 본다. 다시 하기로 돌아온다 */
  const step = (f: (h: History) => History): void => {
    setPicked([])
    setHistory((h) => f(put(h, settle(h.now, writing))))
    setWriting(null)
  }
  const place = (l: Draft): void => {
    const now = settle(doc, writing)
    set(now)
    setWriting(null)
    if (isTiny(l, doc.unit)) {
      setPicked([])
      return
    }
    if (l.kind === 'text' && !l.text) {
      setWriting({ id: null, x: l.x, y: l.y, text: '' })
      return
    }
    const r = add(now, { ...l, ...extra(l.kind, now) })
    set(r.doc)
    // 펜은 이어서 긋는 일이 많다. 그을 때마다 손잡이가 보이면 방해가 된다
    setPicked(KINDS[l.kind].form === 'stroke' ? [] : [r.id])
  }
  const patch: Editor['patch'] = (ids, p) => {
    const all = free(ids)
    if (all.length) set(change(doc, all, p))
  }
  const brush: Editor['brush'] = (p) => {
    if (!kind) return
    setBrushes({ ...brushes, [kind]: { ...brushes[kind], ...p } })
    patch(picked, p)
  }
  const cropHere = (): void => {
    const at = seen.current
    const area = doc.crop ?? cropAt({ x: at.x + at.w / 8, y: at.y + at.h / 8, w: at.w * 0.75, h: at.h * 0.75 }, width, height)
    if (area && !doc.crop) set({ ...doc, crop: area })
    setSaid(area ? tr('자를 자리를 잡았습니다. 화살표로 옮기고 Alt와 화살표로 크기를 바꿉니다.') : tr('그림이 작아 자를 수 없습니다.'))
  }
  /** 도구를 고르고 Enter를 누르면 보이는 곳의 가운데에 놓는다 */
  const placeHere = (): void => {
    if (tool === 'select') pickNext()
    else if (tool === 'eraser') setSaid(tr('지울 선을 고르기 도구로 고른 뒤 Delete를 누르세요.'))
    else if (tool === 'crop') cropHere()
    else placeKind(tool)
  }
  const placeKind = (tool: Kind): void => {
    const l = centred({ kind: tool, ...brushes[tool] }, doc, seen.current, ruler)
    if (tool === 'text') {
      place(l)
      return
    }
    const r = add(doc, { ...l, ...extra(tool, doc) })
    set(r.doc)
    setPicked([r.id])
    setSaid(tr('넣은 레이어: {label}. 화살표로 옮기고 Alt와 화살표로 크기를 바꿉니다.', { label: tr(KINDS[tool].label) }))
  }
  const pickNext = (): void => {
    const list = doc.layers.filter((l) => !l.hidden && !l.locked)
    if (!list.length) {
      setSaid(tr('고를 레이어가 없습니다.'))
      return
    }
    const next = list[(list.findIndex((l) => l.id === picked[0]) + 1) % list.length]!
    setPicked(whole(doc, [next.id]))
    setSaid(tr('고른 레이어: {next}', { next: titleOf(next) }))
  }
  const nudge: Editor['nudge'] = (dx, dy, resize) => {
    if (!picked.length) {
      if (tool === 'crop' && doc.crop) set({ ...doc, crop: moveCrop(doc.crop, [dx, dy], resize, width, height) })
      return
    }
    if (!resize) return patch(picked, (l) => ({ x: l.x + dx, y: l.y + dy }))
    if (chosen.length > 1) return setSaid(tr('크기는 하나씩 바꿀 수 있습니다.'))
    patch(picked, (l) => {
      const { form } = KINDS[l.kind]
      if (form === 'point') return {}
      if (form === 'ends') return { w: l.w + dx, h: l.h + dy }
      return resized(l, Math.max(doc.unit, l.w + dx), Math.max(doc.unit, l.h + dy))
    })
  }
  const addPicture = async (file: Blob): Promise<void> => {
    if (file.size > LIMIT) throw new Error(tr('얹을 그림은 30MB까지입니다.'))
    const bytes = new Uint8Array(await file.arrayBuffer())
    const image = await readBitmap(bytes)
    const at = seen.current
    const k = Math.min(1, (at.w * 0.6) / image.width, (at.h * 0.6) / image.height)
    const [w, h] = [image.width * k, image.height * k]
    setHistory((h0) => {
      const place = { x: at.x + (at.w - w) / 2, y: at.y + (at.h - h) / 2, w, h }
      const r = add(h0.now, { kind: 'picture', ...place, ink: KINDS.picture.ink, size: 1, picture: { image, bytes } })
      setPicked([r.id])
      return put(h0, r.doc)
    })
    setTool('select')
  }
  return {
    doc, env, width, height, tool, picked, chosen, kind, brushes, mono, writing, ruler, said, seen,
    canUndo: history.past.length > 0, canRedo: history.next.length > 0,
    say: setSaid, place, placeHere, pickNext, patch, brush, nudge, finish, setRuler, write: setWriting,
    use(t) {
      finish()
      setTool(t)
      if (t !== 'select') setPicked([])
    },
    pick(ids, more = false) {
      finish()
      const all = whole(doc, ids)
      setPicked(!more ? all : all.every((id) => picked.includes(id)) ? picked.filter((id) => !all.includes(id)) : [...new Set([...picked, ...all])])
    },
    setMono(on) {
      setMono(on)
      patch(picked, (l) => (l.kind === 'text' ? { mono: on || undefined } : {}))
    },
    drop(ids) {
      const all = free(ids)
      if (!all.length) return setSaid(tr('잠근 레이어입니다. 잠금을 풀고 지우세요.'))
      set(remove(doc, all))
      if (writing?.id && all.includes(writing.id)) setWriting(null)
      setPicked([])
    },
    copy() {
      const r = duplicate(doc, picked, newSeed)
      set(r.doc)
      setPicked(r.ids)
    },
    move: (by) => set(shift(doc, picked, by)),
    reorder: (id, over) => set(moveTo(doc, id, over)),
    group(on) {
      const next = on ? bind(doc, picked) : unbind(doc, picked)
      set(next)
      setPicked(whole(next, picked))
    },
    toggle(id, what) {
      const all = whole(doc, [id])
      const on = !doc.layers.find((l) => l.id === id)![what]
      // 가린 것을 숨기면 가린 내용이 드러난다
      set(change(doc, all, (l) => (what === 'hidden' && KINDS[l.kind].hides ? {} : { [what]: on || undefined })))
    },
    crop: (b) => set({ ...doc, crop: b }),
    look: (k) => set({ ...doc, look: { ...doc.look, ...k } }),
    edit(id) {
      const l = doc.layers.find((x) => x.id === id)
      if (l?.kind === 'text' && !l.locked) setWriting({ id, x: l.x, y: l.y, text: l.text ?? '' })
    },
    undo: () => step(undo),
    redo: () => step(redo),
    addPicture: (file) => addPicture(file).catch(toastError),
    settled: () => settle(doc, writing),
    reset(d) {
      setHistory(start(d))
      setPicked([])
      setWriting(null)
    }
  }
}
/** 크기를 바꾼 값. 그은 선은 지난 점도 함께 늘린다 */
export function resized(l: Layer, w: number, h: number): Partial<Layer> {
  if (!l.points) return { w, h }
  const [kx, ky] = [l.w ? w / l.w : 1, l.h ? h / l.h : 1]
  return { w: l.w * kx, h: l.h * ky, points: l.points.map((v, i) => v * (i % 2 ? ky : kx)) }
}
