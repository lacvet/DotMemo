/** 시간 줄의 끌기. 조각의 가운데는 옮기기, 끝은 길이 바꾸기, 영상 위는 들어낼 구간 고르기다. 놓을 때 한 번만 되돌리기에 남는다 */
import { create } from 'zustand'
import { move, reorder, trim, trimMain } from '../project/edits'
import { type Clip, clipOf, endOf, mainClips, type Project, trackOf } from '../project/model'
import { FRAME, grid, SECOND } from '../project/time'
import { draft, drop, edit, select, settle } from '../state/edit'
import { useMode } from '../state/mode'
import { pause, peek, play, seek } from '../state/screen'
import { end, headAt, shown, useVideo } from '../state/store'
import { edgesOf, nearest } from './lanes'
import { tr } from '../../../../../../shared/i18n'

/** 끝이 달라붙은 자리. 점선을 긋는다 */
export const useGuide = create<{ t: number | null }>(() => ({ t: null }))
/** 이만큼 움직이기 전에는 누른 것으로 본다 (px) */
const SLOP = 3
/** 끝에서 이만큼 안쪽이면 길이를 바꾼다 (px) */
export const EDGE = 11
/** 달라붙는 거리 (px) */
const STICKY = 8
/** 가장자리에 이만큼 다가가면 함께 구른다 (px) */
const ROLL = 28

export interface Room {
  /** 시간 줄의 내용. 왼쪽 끝이 0초다 */
  box: HTMLElement
  /** 구르는 상자 */
  roll: HTMLElement
  /** 1초의 폭 */
  pps: number
  /** 왼쪽에 붙어 있는 이름의 폭 */
  names: number
}
/** 손을 뗄 때까지 따라간다. Esc나 다른 프로그램이 가로채면 그만둔다 */
function track(e: PointerEvent, room: Room, on: { move: (m: PointerEvent) => void; up: (moved: boolean) => void; cancel: () => void }): void {
  const x0 = e.clientX
  let moved = false
  let waiting = 0
  let last: PointerEvent | null = null
  const run = (): void => {
    waiting = 0
    if (!last) return
    const r = room.roll.getBoundingClientRect()
    const over = Math.max(0, last.clientX - (r.right - ROLL)) - Math.max(0, r.left + room.names + ROLL - last.clientX)
    if (over) room.roll.scrollLeft += over / 2
    on.move(last)
  }
  const onMove = (m: PointerEvent): void => {
    if (m.pointerId !== e.pointerId) return
    if (!moved && Math.abs(m.clientX - x0) < SLOP) return
    moved = true
    last = m
    waiting ||= requestAnimationFrame(run)
  }
  const quit = (how: () => void): void => {
    cancelAnimationFrame(waiting)
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onCancel)
    window.removeEventListener('keydown', onKey, true)
    how()
  }
  const onUp = (m: PointerEvent): void => {
    if (m.pointerId !== e.pointerId) return
    if (moved && last) run()
    quit(() => on.up(moved))
  }
  const onCancel = (m: PointerEvent): void => { if (m.pointerId === e.pointerId) quit(on.cancel) }
  const onKey = (k: KeyboardEvent): void => {
    if (k.key !== 'Escape') return
    k.preventDefault()
    k.stopPropagation()
    quit(on.cancel)
  }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onCancel)
  window.addEventListener('keydown', onKey, true)
}
const timeAt = (m: { clientX: number }, { box, pps }: Room): number => ((m.clientX - box.getBoundingClientRect().left) / pps) * SECOND

/** 눈금이나 빈 곳을 누르거나 끈다: 재생 자리를 옮긴다 */
export function scrub(e: PointerEvent, room: Room): void {
  const { playing } = useVideo.getState()
  pause()
  useVideo.setState({ band: null })
  const go = (m: PointerEvent): void => seek(timeAt(m, room))
  go(e)
  const done = (): void => { if (playing) void play() }
  track(e, room, { move: go, up: done, cancel: done })
}
/** 영상 위를 죽 끈다: 들어낼 구간을 고른다. 끄는 쪽의 장면을 보인다 */
function sweep(e: PointerEvent, room: Room): void {
  const from = Math.max(0, Math.min(grid(timeAt(e, room)), end()))
  seek(from)
  track(e, room, {
    move: (m) => {
      const to = Math.max(0, Math.min(grid(timeAt(m, room)), end()))
      const [a, b] = [Math.min(from, to), Math.max(from, to)]
      useVideo.setState({ band: b > a ? { a, b } : null })
      peek(Math.min(to, end() - FRAME))
    },
    up: () => peek(null),
    cancel: () => {
      useVideo.setState({ band: null })
      peek(null)
    }
  })
}
/** 영상 조각을 끌어 차례를 바꾼다. 놓을 자리에 점선을 긋고, 놓을 때 한 번에 바꾼다 */
function carry(e: PointerEvent, clip: Clip, el: HTMLElement, room: Room): void {
  const x0 = e.clientX
  const roll0 = room.roll.scrollLeft
  const all = mainClips(shown()!)
  const was = all.findIndex((c) => c.id === clip.id)
  const rest = all.filter((c) => c.id !== clip.id)
  let to = was
  const done = (): void => {
    useGuide.setState({ t: null })
    delete el.dataset['carry']
    el.style.translate = ''
  }
  track(e, room, {
    move: (m) => {
      if (all.length < 2) return
      el.dataset['carry'] = ''
      el.style.translate = `${m.clientX - x0 + room.roll.scrollLeft - roll0}px -4px`
      const t = timeAt(m, room)
      // 다른 조각의 가운데를 넘으면 그 뒤에 놓인다
      to = rest.filter((c) => c.at + c.long / 2 < t).length
      const next = rest[to]
      useGuide.setState({ t: to === was ? null : next ? next.at : endOf(rest.at(-1)!) })
    },
    up: (moved) => {
      done()
      if (moved && to !== was) edit(tr('차례 바꾸기'), (p) => reorder(p, clip.id, to))
      else if (!moved) lookAt(clip)
    },
    cancel: done
  })
}
/** 손 아래에 있는 같은 갈래의 줄. 줄에는 트랙의 번호가 적혀 있다 */
function laneUnder(m: PointerEvent, kind: string): HTMLElement | null {
  const el = document.elementsFromPoint(m.clientX, m.clientY).map((x) => x.closest<HTMLElement>('[data-track]')).find(Boolean) ?? null
  return el?.dataset['kind'] === kind ? el : null
}
/** 간단 모드에서 영상 조각의 가운데를 끌면 옮기지 않고 구간을 고른다. 전문가 모드에서는 차례를 바꾸고, Shift를 누르면 구간을 고른다 */
export function grab(e: PointerEvent, clip: Clip, main: boolean, el: HTMLElement, room: Room): void {
  const was = useVideo.getState().sel === clip.id
  const r = el.getBoundingClientRect()
  const edge = !was ? null : e.clientX - r.left < EDGE ? 'head' : r.right - e.clientX < EDGE ? 'tail' : null
  pause()
  select(clip.id)
  useVideo.setState({ band: null })
  if (main && !edge) {
    if (useMode.getState().expert && !e.shiftKey) carry(e, clip, el, room)
    else sweep(e, room)
    return
  }
  const p = shown()!
  const x0 = e.clientX
  const edges = edgesOf(p, clip.id, headAt())
  const near = (STICKY / room.pps) * SECOND
  const stick = (t: number): number | null => (useVideo.getState().snap ? nearest(t, edges, near) : null)
  const by = (m: PointerEvent): number => ((m.clientX - x0) / room.pps) * SECOND
  // 얹은 영상과 소리는 위아래로 끌어 다른 줄로 옮긴다
  const kind = trackOf(p, clip.id)?.kind
  const free = !edge && (kind === 'over' || kind === 'sound') ? kind : null
  let over: HTMLElement | null = null
  const mark = (next: HTMLElement | null): void => {
    if (over === next) return
    if (over) delete over.dataset['drop']
    over = next
    if (over) over.dataset['drop'] = ''
  }
  const done = (): void => {
    useGuide.setState({ t: null })
    peek(null)
    mark(null)
  }
  track(e, room, {
    move: (m) => {
      if (edge) {
        const want = (edge === 'head' ? clip.at : endOf(clip)) + by(m)
        const hit = stick(want)
        useGuide.setState({ t: hit })
        const cut = main ? trimMain : trim
        draft((q) => cut(q, clip.id, edge, Math.max(0, hit ?? want)))
        const now = clipOf(shown()!, clip.id)!
        peek(edge === 'head' ? now.at : endOf(now) - FRAME)
        return
      }
      const want = Math.max(0, clip.at + by(m))
      const [head, tail] = [stick(want), stick(want + clip.long)]
      const at = head ?? (tail === null ? want : Math.max(0, tail - clip.long))
      useGuide.setState({ t: head ?? tail })
      if (free) mark(laneUnder(m, free))
      const to = over?.dataset['track']
      draft((q) => move(q, clip.id, at, to))
    },
    up: (moved) => {
      done()
      if (moved) settle(edge ? tr('길이 바꾸기') : tr('옮기기'))
      else lookAt(clip)
    },
    cancel: () => {
      done()
      drop()
    }
  })
}
/** 고른 것이 보이는 데로 간다. 이미 보이면 그대로 둔다 */
export function lookAt(c: Clip): void {
  const t = headAt()
  if (t < c.at || t >= endOf(c)) seek(c.at)
}
/** 화살표로 끝을 옮길 때 쓴다 */
export const trimBy = (p: Project, c: Clip, main: boolean, side: 'head' | 'tail', by: number): Project =>
  (main ? trimMain : trim)(p, c.id, side, Math.max(0, (side === 'head' ? c.at : endOf(c)) + by))
