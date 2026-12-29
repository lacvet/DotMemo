/**
 * 움직임의 공통 규칙. 모양과 시간은 styles/motion.css에 있고, 여기서는 CSS만으로 못 하는 것을 한다:
 * 자리가 바뀐 것을 옮겨 보이기, 사라지는 것을 잠깐 남기기.
 * 화면은 언제나 먼저 바뀌어 있다. 움직임은 그 위에 덧그리는 것이라 기다릴 일이 없고, 도중에도 누를 수 있다.
 */
export type Motion = 'normal' | 'less' | 'off'
/** styles/motion.css의 --t-*와 같다 (ms) */
export const TIME = { press: 100, small: 140, view: 200, long: 300, leave: 110 } as const
export const EASE = 'cubic-bezier(0.2, 0, 0, 1)'
export const EASE_LEAVE = 'cubic-bezier(0.4, 0, 1, 1)'
/** 이보다 멀리 옮길 때는 날아가지 않고 새 자리에 나타난다 */
const FAR = 480
/** 한 번에 옮기는 줄의 수. 화면에 보이는 것만 센다 */
const MANY = 80
/** 한꺼번에 이보다 많이 없어지면(거르기, 묶기) 사라지는 모습을 남기지 않는다 */
const GONE = 8
/** 이보다 큰 것은 사라지는 모습을 남기지 않는다. 베끼는 데 시간이 든다 */
const HEAVY = 1200

/** 설정값과 운영체제의 '동작 줄이기'를 합친다. 운영체제가 줄이라고 하면 '기본'도 줄인다 */
export const motionOf = (setting: string | undefined, reduced: boolean): Motion =>
  setting === 'off' ? 'off' : setting === 'less' || reduced ? 'less' : 'normal'
export const motion = (): Motion => (document.documentElement.dataset['motion'] as Motion | undefined) ?? 'normal'
/** 마우스로 한 일인지. 키보드로 시작한 일은 움직이지 않고 바로 보인다 */
export const byHand = (): boolean => document.documentElement.dataset['pointer'] !== undefined

type Frame = Keyframe & { opacity?: number; translate?: string; scale?: string; transform?: string }
/** 줄이기에서는 자리와 크기를 빼고 옅기만 남긴다. 남는 것이 없으면 null */
export function framesFor(level: Motion, frames: readonly Frame[]): Frame[] | null {
  if (level === 'off') return null
  if (level === 'normal') return [...frames]
  const kept = frames.map(({ translate: _t, scale: _s, transform: _f, transformOrigin: _o, ...rest }) => rest as Frame)
  return kept.some((f) => f.opacity !== undefined) ? kept : null
}
export function play(el: Element, frames: readonly Frame[], o: { time?: number; ease?: string; delay?: number; pseudo?: string } = {}): Animation | null {
  const list = framesFor(motion(), frames)
  if (!list) return null
  return el.animate(list, { duration: o.time ?? TIME.view, easing: o.ease ?? EASE, delay: o.delay ?? 0, fill: 'backwards', ...(o.pseudo && { pseudoElement: o.pseudo }) })
}

export interface Spot { left: number; top: number; width: number; height: number }
export const spotOf = (el: Element): Spot => {
  const { left, top, width, height } = el.getBoundingClientRect()
  return { left, top, width, height }
}
/** 옛 자리에서 새 자리로. 거의 그대로면 null, 너무 멀면 'far' */
export function shift(from: Spot, to: Spot): { x: number; y: number } | 'far' | null {
  const x = from.left - to.left
  const y = from.top - to.top
  if (Math.abs(x) < 1 && Math.abs(y) < 1) return null
  return Math.hypot(x, y) > FAR ? 'far' : { x, y }
}

/** 바깥 것이 옮겨 간 만큼을 뺀다. 바깥이 새로 나타나면 안의 것은 함께 나타난다 */
export function within(d: ReturnType<typeof shift>, outer: ReturnType<typeof shift>): ReturnType<typeof shift> {
  if (!outer) return d
  if (outer === 'far') return null
  if (d === 'far') return d
  const [x, y] = [(d?.x ?? 0) - outer.x, (d?.y ?? 0) - outer.y]
  return Math.abs(x) < 1 && Math.abs(y) < 1 ? null : { x, y }
}

/** 지금 옮기고 있는 움직임. 도중에 다시 바뀌면 이것을 멈추고 보이던 자리에서 이어 간다 */
const moving = new WeakMap<Element, Animation>()
/** 옛 자리(from)에서 지금 자리로 옮겨 가는 것을 보인다 */
export function moveFrom(el: Element, from: Spot, time: number = TIME.view): void {
  moving.get(el)?.cancel()
  const d = shift(from, spotOf(el))
  if (!d) return
  const a = d === 'far' ? play(el, [{ opacity: 0 }, { opacity: 1 }], { time }) : play(el, [{ translate: `${d.x}px ${d.y}px` }, { translate: '0 0' }], { time })
  if (a) moving.set(el, a)
}

const visible = (s: Spot): boolean => s.height > 0 && s.top < window.innerHeight && s.top + s.height > 0
/** box 안의 [data-flip] 가운데 보이는 것들의 자리 */
export function spotsIn(box: Element): Map<string, { el: HTMLElement; spot: Spot }> {
  const map = new Map<string, { el: HTMLElement; spot: Spot }>()
  for (const el of box.querySelectorAll<HTMLElement>('[data-flip]')) {
    const spot = spotOf(el)
    if (visible(spot)) map.set(el.dataset['flip']!, { el, spot })
  }
  return map
}
/** 바뀌기 전의 자리를 받아 옮겨 간 줄, 새로 생긴 줄, 없어진 줄을 차례로 보인다 */
export function flip(box: Element, before: ReturnType<typeof spotsIn>): void {
  if (motion() === 'off' || before.size > MANY) return
  const now = [...box.querySelectorAll<HTMLElement>('[data-flip]')]
  // 자리를 모두 잰 뒤에 움직인다. 섞으면 줄마다 다시 배치한다
  for (const el of now) moving.get(el)?.cancel()
  const spots = now.map((el) => ({ el, was: before.get(el.dataset['flip']!), to: spotOf(el) }))
  const left = new Set(now.map((el) => el.dataset['flip']))
  const moved = new Map<Element, ReturnType<typeof shift>>()
  let n = 0
  for (const { el, was, to } of spots) {
    if (!visible(to) && !was) continue
    if (n++ > MANY) break
    const d = was ? shift(was.spot, to) : 'far'
    moved.set(el, d)
    // 바깥 것과 함께 옮겨 가는 것은 빼고, 따로 움직인 만큼만 옮긴다
    const by = within(d, moved.get(el.parentElement?.closest('[data-flip]') ?? box) ?? null)
    // 스스로 나타나는 모양(CSS)이 있는 것은 그것에 맡긴다. 줄일 때는 자리만 바뀐 줄을 다시 그리지 않는다
    if (!by || (!was && el.getAnimations().length) || (was && motion() === 'less')) continue
    const a = by === 'far' ? play(el, [{ opacity: 0 }, { opacity: 1 }]) : play(el, [{ translate: `${by.x}px ${by.y}px` }, { translate: '0 0' }])
    if (a) moving.set(el, a)
  }
  const gone = [...before].filter(([key]) => !left.has(key))
  if (gone.length <= GONE) for (const [, { el, spot }] of gone) ghost(el, box as HTMLElement, spot)
}

/** 베낀 것에서 지우는 이름표. 앱과 시험이 진짜 대신 이것을 찾지 않게 한다. data-state처럼 모양을 정하는 것은 둔다 */
const NAMES = [
  'id', 'role', 'name', 'for', 'form', 'autofocus', 'data-flip', 'data-toast', 'data-testid', 'data-entry-id', 'data-index', 'data-date', 'data-ev', 'data-tab',
  'data-task', 'data-column', 'data-bucket'
]
/** 스크롤한 만큼. 화면에서 빠지면 0이 되므로 빠지기 전에 잰다 */
const scrolls = (el: HTMLElement): [number, number][] => [...el.getElementsByTagName('*')].flatMap((x, i) => (x.scrollTop ? [[i, x.scrollTop] as [number, number]] : []))

/** 이미 모습을 남긴 것. 두 곳이 같은 상자를 지켜보면 하나만 남긴다 */
const ghosted = new WeakSet<Element>()
/** 화면에서 빠진 것을 그 자리에 잠깐 남겨 옅어지게 한다. 진짜는 이미 없어서 초점도 누르기도 막지 않는다 */
function ghost(el: HTMLElement, parent: HTMLElement, at: Spot, scrolled: [number, number][] = []): void {
  if (motion() === 'off' || !parent.isConnected || document.hidden || ghosted.has(el)) return
  ghosted.add(el)
  if (el.getElementsByTagName('*').length > HEAVY || el.querySelector('canvas, video, iframe, object')) return
  const copy = el.cloneNode(true) as HTMLElement
  const inside = copy.getElementsByTagName('*')
  for (const x of [copy, ...inside]) for (const name of NAMES) x.removeAttribute(name)
  copy.inert = true
  copy.setAttribute('aria-hidden', 'true')
  copy.dataset['leaving'] = ''
  Object.assign(copy.style, {
    position: 'fixed', left: '0', top: '0', right: 'auto', bottom: 'auto', margin: '0', width: `${at.width}px`, height: `${at.height}px`,
    maxWidth: 'none', maxHeight: 'none', transform: 'none', translate: 'none'
  })
  parent.append(copy)
  // 조상이 위치의 기준을 바꾸면(container-type 등) 화면 왼쪽 위에서 시작하지 않는다
  const zero = spotOf(copy)
  copy.style.left = `${at.left - zero.left}px`
  copy.style.top = `${at.top - zero.top}px`
  for (const [i, top] of scrolled) inside[i]!.scrollTop = top
  const a = play(copy, [{ opacity: 1, scale: '1' }, { opacity: 0, scale: '0.985' }], { time: TIME.leave, ease: EASE_LEAVE })
  const gone = (): void => copy.remove()
  if (a) {
    a.onfinish = gone
    a.oncancel = gone
  } else gone()
}

/**
 * ref로 달면 사라질 때 옅어지는 모습을 남긴다. 부모까지 함께 없어지면(화면을 옮겼으면) 남기지 않는다.
 * React는 화면에서 빼기 전에 ref의 정리 함수를 부른다. 그때 자리와 스크롤을 재고, 정말 빠졌는지는 바로 뒤에 확인한다.
 */
export function leave(el: HTMLElement | null, into?: () => HTMLElement | null): (() => void) | undefined {
  if (!el) return
  return () => {
    if (motion() === 'off') return
    const parent = into?.() ?? el.parentElement
    const at = spotOf(el)
    if (!parent || !visible(at)) return
    const scrolled = scrolls(el)
    queueMicrotask(() => { if (!el.isConnected) ghost(el, parent, at, scrolled) })
  }
}
/** 말풍선의 ref. 키보드로 초점을 옮길 때는 바로 나타난다. 나타나는 도중에 닫히면 Radix가 움직임이 끝나기를 기다리며 Esc를 가로챈다 */
export function instant(el: HTMLElement | null): void {
  // style은 Radix가 자리를 잡으면서 지운다
  if (el && !byHand()) el.dataset['instant'] = ''
}
/** 메뉴와 창의 ref. 마우스로 열고 닫으면 움직이고, 키보드로 열고 닫으면 바로 나타나고 사라진다. 자리는 몸통에 남긴다 */
export function overlay(el: HTMLElement | null): (() => void) | undefined {
  if (!el) return
  instant(el)
  const out = leave(el, () => document.body)
  return () => { if (byHand()) out?.() }
}

/** 옆 판과 떠 있는 막대의 ref를 만든다. from에서 들어오고 닫으면 옅어진다. 파일 바깥쪽에서 한 번만 만들어 쓴다 */
export const slide = (from: string) => (el: HTMLElement | null): (() => void) | undefined => {
  if (!el) return
  if (byHand()) play(el, [{ opacity: 0, translate: from }, { opacity: 1, translate: '0 0' }])
  const out = leave(el)
  return () => { if (byHand()) out?.() }
}

/** 테마처럼 화면 전체의 색이 바뀔 때 앞 화면에서 겹쳐 넘어간다. 드물게 하는 일에만 쓴다: 바뀌는 순간에는 화면이 멈춘다 */
export function crossFade(apply: () => void): void {
  if (motion() === 'off' || document.hidden) {
    apply()
    return
  }
  const t = document.startViewTransition(apply)
  // 도중에 또 바꾸면 앞의 것은 버려진다. 오류가 아니다
  void t.ready.catch(() => undefined)
  void t.finished.catch(() => undefined)
}
