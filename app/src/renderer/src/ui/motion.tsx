/** 움직임 부품. 모두 lib/motion.ts의 규칙을 따른다: 화면은 이미 바뀌어 있고, 움직임은 그 위에 덧그린다 */
import { Component, useLayoutEffect, useRef, type ReactElement, type RefObject } from 'react'
import { byHand, flip, motion, moveFrom, play, spotOf, spotsIn, TIME, type Spot } from '../lib/motion'
import { num } from '../../../shared/i18n/dates'

interface Watched { of: RefObject<HTMLElement | null>; /** 바뀌면 움직인다. 줄의 차례나 고른 것의 이름. 긴 목록은 글자로 잇지 말고 목록 자체를 준다 */ sig: unknown }

/**
 * 목록의 차례가 바뀌면 줄이 새 자리로 옮겨 간다. 줄마다 data-flip에 바뀌지 않는 이름을 적는다.
 * 키보드로 한 일(찾기 글을 적거나 Alt+화살표로 옮기기)은 바로 바뀐다. 보는 것 자체가 바뀔 때는 key를 바꿔 처음부터 한다.
 * 바뀌기 바로 앞에 자리를 재야 하므로 클래스를 쓴다(getSnapshotBeforeUpdate). 훅에는 이 때가 없다.
 */
export class Flip extends Component<Watched & { /** 키보드로 했어도 움직인다 */ always?: boolean }> {
  override getSnapshotBeforeUpdate(prev: Watched): ReturnType<typeof spotsIn> | null {
    const box = this.props.of.current
    return box && prev.sig !== this.props.sig && motion() !== 'off' && (this.props.always || byHand()) ? spotsIn(box) : null
  }
  override componentDidUpdate(_p: Watched, _s: unknown, before: ReturnType<typeof spotsIn> | null): void {
    if (before && this.props.of.current) flip(this.props.of.current, before)
  }
  override render(): null { return null }
}

const running = new WeakMap<Element, { a: Animation; x: number; y: number; w: number; h: number }>()
/** 고른 것의 배경이 지금 보이는 자리. 옮겨 가는 도중이면 그 자리를 준다 */
function markSpot(el: Element, pseudo: string): Spot {
  const box = spotOf(el)
  const c = getComputedStyle(el, pseudo)
  const num = (v: string, or: number): number => { const n = Number.parseFloat(v); return Number.isFinite(n) ? n : or }
  const at = { left: box.left + num(c.left, 0), top: box.top + num(c.top, 0), width: num(c.width, box.width), height: num(c.height, box.height) }
  const r = running.get(el)
  const p = r?.a.playState === 'running' ? (r.a.effect?.getComputedTiming().progress ?? 1) : 1
  if (!r || p >= 1) return at
  const rest = 1 - p
  return { left: at.left + r.x * rest, top: at.top + r.y * rest, width: at.width * (1 + (r.w - 1) * rest), height: at.height * (1 + (r.h - 1) * rest) }
}
/**
 * 고른 자리를 따라 배경(또는 밑줄)이 미끄러진다. 배경은 고른 것의 ::before나 ::after로 그린다.
 * 새로 고른 것의 배경을 앞 자리에서 데려오므로, 움직이지 않을 때의 모양은 CSS만으로 정해진다.
 */
export class Glide extends Component<Watched & { /** 고른 것 */ to: string; pseudo?: '::before' | '::after' }> {
  override getSnapshotBeforeUpdate(prev: Watched): Spot | null {
    if (prev.sig === this.props.sig || motion() !== 'normal' || !byHand()) return null
    const el = this.props.of.current?.querySelector(this.props.to)
    return el ? markSpot(el, this.props.pseudo ?? '::before') : null
  }
  override componentDidUpdate(_p: unknown, _s: unknown, from: Spot | null): void {
    const el = from && this.props.of.current?.querySelector(this.props.to)
    if (!from || !el) return
    const pseudo = this.props.pseudo ?? '::before'
    running.get(el)?.a.cancel()
    const to = markSpot(el, pseudo)
    if (!to.width || !to.height || !from.width) return
    const m = { x: from.left - to.left, y: from.top - to.top, w: from.width / to.width, h: from.height / to.height }
    if (Math.abs(m.x) < 1 && Math.abs(m.y) < 1) return
    const a = play(el, [{ transformOrigin: '0 0', translate: `${m.x}px ${m.y}px`, scale: `${m.w} ${m.h}` }, { transformOrigin: '0 0', translate: '0 0', scale: '1 1' }], { pseudo })
    if (a) running.set(el, { a, ...m })
  }
  override render(): null { return null }
}

/** 처음 나타날 때 from만큼 떨어진 곳에서 들어온다. 마우스로 연 것만. skip이면 바로 보인다 */
export function useEnter(ref: RefObject<HTMLElement | null>, from = '0 8px', skip = false): void {
  // biome-ignore lint/correctness/useExhaustiveDependencies: 처음 한 번만 움직인다
  useLayoutEffect(() => {
    if (ref.current && !skip && byHand()) play(ref.current, [{ opacity: 0, translate: from }, { opacity: 1, translate: '0 0' }])
  }, [])
}
/** 앞뒤가 있는 것을 넘긴다. at이 커지면 오른쪽(아래)에서, 작아지면 왼쪽(위)에서 들어온다. 키보드로 넘기면 바로 바뀐다 */
export function useTurn(ref: RefObject<HTMLElement | null>, at: string | number, x = 24, y = 0): void {
  const last = useRef(at)
  useLayoutEffect(() => {
    const from = last.current
    last.current = at
    if (from === at || !ref.current || !byHand()) return
    const way = at > from ? 1 : -1
    play(ref.current, [{ opacity: 0, translate: `${way * x}px ${way * y}px` }, { opacity: 1, translate: '0 0' }])
  }, [at, ref, x, y])
}
/**
 * 끌어 놓은 것이 손을 뗀 자리에서 새 자리로 간다. 바뀐 값이 화면에 그려질 때까지 잠깐 기다린다.
 * find는 놓은 것(key)이 새 칸(to)에 그려졌으면 그것을 준다.
 */
export function useDropped(find: (key: string, to: string) => Element | null | undefined): (key: string, to: string, spot: Spot | null) => void {
  const wait = useRef<{ key: string; to: string; spot: Spot; until: number } | null>(null)
  useLayoutEffect(() => {
    const d = wait.current
    if (!d) return
    const late = performance.now() > d.until
    const el = late ? null : find(d.key, d.to)
    if (el) moveFrom(el, d.spot)
    if (el || late) wait.current = null
  })
  return (key, to, spot) => { wait.current = spot && { key, to, spot, until: performance.now() + 1000 } }
}

/** 바뀐 수가 차오르거나 줄어든다. 읽는 값은 처음부터 새 값이다 */
export function Rolling({ value, text = (n) => num(n), fromZero, className }: { value: number; text?: (n: number) => string; /** 처음 보일 때 0에서 시작한다 */ fromZero?: boolean; className?: string }): ReactElement {
  const ref = useRef<HTMLSpanElement>(null)
  const shown = useRef(fromZero ? 0 : value)
  const write = useRef(text)
  write.current = text
  useLayoutEffect(() => {
    const el = ref.current
    const from = shown.current
    if (!el || from === value) return
    if (motion() !== 'normal' || document.hidden) { shown.current = value; return }
    const start = performance.now()
    let frame = 0
    const tick = (now: number): void => {
      const p = Math.min(1, Math.max(0, (now - start) / TIME.long))
      shown.current = p === 1 ? value : Math.round(from + (value - from) * (1 - (1 - p) ** 3))
      el.textContent = write.current(shown.current)
      if (p < 1) frame = requestAnimationFrame(tick)
    }
    el.textContent = write.current(from)
    frame = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(frame); el.textContent = write.current(value) }
  }, [value])
  return <span ref={ref} className={className}>{text(value)}</span>
}
