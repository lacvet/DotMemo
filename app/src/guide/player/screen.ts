/** 녹화한 앱 화면을 되살린다. rrweb의 재생기를 부르는 곳은 여기뿐이다. 시계는 Film이 쥐고, 여기서는 정한 시각의 모습만 만든다 */
import { Replayer } from '@rrweb/replay'
import type { Floating, Recorded, Reel } from '../format'
import { el } from './dom'

/** 멈춰 있을 때와 건너뛸 때는 열리는 움직임의 끝난 모습을 보인다. 이름을 없애면 다시 틀 때 처음부터 움직이므로 길이만 줄인다 */
const CALM = [`.guide-calm *, .guide-calm *::before, .guide-calm *::after {
  animation-duration: 0s !important; animation-delay: 0s !important; transition: none !important;
}`,
// 캔버스를 그림으로 바꾼 것(capture/wash.ts). 캔버스의 width와 height는 그림의 점 수이지 화면에서의 크기가 아니다
':where(img[data-guide-canvas], img[data-guide-video]) { width: auto; height: auto; }', ':where(img[data-guide-video]) { object-fit: contain; }']

/** rrweb가 화면 전체를 적은 것(FullSnapshot)의 번호 */
const WHOLE = 2
/** 바뀐 것을 적은 것(IncrementalSnapshot)과, 그 가운데 스크롤의 번호 */
const CHANGE = 3
const SCROLL = 3

/** 컴퓨터 한 대의 화면 */
class Monitor {
  readonly root = el('div', { class: 'monitor' })
  private readonly replayer: Replayer
  private readonly times: number[]
  /** 첫 화면의 모습이 적힌 곳. 창의 크기를 적은 것이 그보다 조금 앞에 있다 */
  private readonly first: number
  private shown = -1

  /** 자리(host)가 문서에 붙어 있어야 rrweb가 화면을 만든다 */
  constructor(host: HTMLElement, private readonly events: readonly Recorded[]) {
    host.append(this.root)
    this.times = events.map((e) => e.timestamp)
    this.first = Math.max(0, events.findIndex((e) => e.type === WHOLE))
    this.replayer = new Replayer(events as unknown as ConstructorParameters<typeof Replayer>[0], {
      root: this.root, mouseTail: false, triggerFocus: false, pauseAnimation: false, showWarning: false, insertStyleRules: CALM
    })
  }
  show(t: number, moving: boolean): void {
    const i = Math.max(this.first, this.times.findLastIndex((x) => x <= t))
    // 되살리기는 정한 시각보다 앞선 것만 그린다
    if (i !== this.shown) this.replayer.pause(this.times[i]! - this.times[0]! + 1)
    const jumped = Math.abs(i - this.shown) > 40
    this.shown = i
    const doc = this.replayer.iframe.contentDocument
    doc?.documentElement.classList.toggle('guide-calm', !moving || jumped)
    const late = [...(doc?.images ?? [])].filter((x) => !x.complete)
    if (late.length) void this.steady(i, late)
  }
  /** 그림이 다 열리기 전에는 글이 짧아 스크롤한 자리에 닿지 못한다. 다 열린 뒤에 다시 맞춘다 */
  private async steady(i: number, late: readonly HTMLImageElement[]): Promise<void> {
    await Promise.all(late.map((x) => x.decode().catch(() => {})))
    if (this.shown !== i) return
    const at = new Map<number, [x: number, y: number]>()
    for (const { type, data } of this.events.slice(this.events.findLastIndex((e, k) => k <= i && e.type === WHOLE), i + 1)) {
      const d = data as { source?: number; id?: number; x?: number; y?: number }
      if (type === CHANGE && d.source === SCROLL) at.set(d.id!, [d.x!, d.y!])
    }
    for (const [id, [x, y]] of at) (this.replayer.getMirror().getNode(id) as Element | null)?.scrollTo?.(x, y)
  }
  close(): void { this.replayer.destroy() }
}

/** 한 장(章)의 화면. 컴퓨터가 둘이면 지금 보이는 것만 내놓는다 */
export class Screen {
  /** 보조 기술과 키보드는 되살린 화면에 들어가지 않는다 */
  readonly root = el('div', { class: 'screen', inert: '', 'aria-hidden': 'true' })
  private readonly monitors: ReadonlyMap<string, Monitor>

  constructor(host: HTMLElement, reel: Reel, private readonly windows: Readonly<Record<string, Floating>> = {}) {
    host.prepend(this.root)
    this.monitors = new Map(Object.entries(reel).map(([name, events]) => [name, new Monitor(this.root, events)]))
    for (const [name, { at: [x, y], clear }] of Object.entries(windows)) {
      const { root } = this.monitors.get(name)!
      root.dataset['name'] = name
      root.classList.add('float')
      root.classList.toggle('clear', !!clear)
      Object.assign(root.style, { left: `${x}px`, top: `${y}px` })
    }
  }
  /** name이 없으면 하나뿐인 화면이다 */
  show(t: number, name: string | null, moving: boolean): void {
    const base = this.monitors.values().next().value
    const now = name === null ? base : this.monitors.get(name)
    const floating = name === null ? undefined : this.windows[name]
    const under = !floating ? [] : floating.over ? floating.over.map((n) => this.monitors.get(n)) : [base]
    const seen = new Set([...under, now])
    for (const m of this.monitors.values()) m.root.hidden = !seen.has(m)
    for (const m of seen) m?.show(t, moving)
  }
  close(): void {
    for (const m of this.monitors.values()) m.close()
    this.root.remove()
  }
}
