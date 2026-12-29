/**
 * 줄의 시각. 본문의 오른쪽 여백에 겹쳐 그린다. 편집하는 글에는 손대지 않으므로 한글 조합이 끊기지 않고 실행 취소에도 남지 않는다.
 * 글자를 적을 때마다 자리를 다시 재므로 보이는 곳의 앞뒤 한 화면만 그린다.
 */
import { listed, tr } from '../../../../../shared/i18n'
import { voiceClock } from '../../../../../shared/tools/voice'
import { motion } from '../../../lib/motion'
import type { LineTrack, Spot } from '../../../lib/line-track'
import { idOf } from './model'
import s from './margin.module.css'

export interface MarginLook {
  /** 녹음하는 중에는 누를 수 없다 */
  live: boolean
  /** 듣고 있는 줄 */
  on: string | null
  /** 한 줄에 녹음 둘의 시각이 있으면 이 녹음의 것을 보인다 */
  voice: string | null
  plays(voice: string): boolean
}
interface Row {
  band: HTMLElement
  at: HTMLButtonElement
  time: Text
  top: number
  end: number
}
/** 한 줄에 보일 것 */
interface Seat extends Spot {
  flag: boolean
}
const PLAY = '<svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 4.6v14.8a1.6 1.6 0 0 0 2.5 1.3l11-7.4a1.6 1.6 0 0 0 0-2.6l-11-7.4A1.6 1.6 0 0 0 6 4.6Z"/></svg>'
/** 화면 끝에서 이만큼 안이면 옮기지 않는다 */
const EDGE = 96

/** 세로로 굴러가는 상자 */
export function scrollerOf(el: Element): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY)) return p
  return null
}

export class Margin {
  private readonly layer = document.createElement('div')
  private readonly bands = document.createElement('div')
  private readonly times = document.createElement('div')
  private readonly rows = new Map<string, Row>()
  private readonly box: HTMLElement | null
  private readonly sizes = new ResizeObserver(() => this.update())
  private readonly off = new AbortController()
  private frame = 0
  /** 잰 곳. 이 안에서 굴리면 다시 재지 않는다 */
  private seen = { top: 0, bottom: 0, at: 0 }
  private hover: string | null = null

  constructor(private track: LineTrack, private o: { look(): MarginLook; press(key: string): void }) {
    const { layer, bands, times, track: { root } } = this
    layer.className = s.layer!
    bands.setAttribute('aria-hidden', 'true')
    times.setAttribute('role', 'group')
    times.setAttribute('aria-label', tr('줄을 적은 시각'))
    layer.append(bands, times)
    root.append(layer)
    this.box = scrollerOf(root)
    const { signal } = this.off
    this.box?.addEventListener('scroll', () => this.scrolled(), { passive: true, signal })
    root.addEventListener('pointermove', (e) => this.point(e), { passive: true, signal })
    root.addEventListener('pointerleave', () => this.light(null), { signal })
    layer.addEventListener('keydown', (e) => this.key(e), { signal })
    this.sizes.observe(root)
    if (this.box) this.sizes.observe(this.box)
    this.update()
  }
  close(): void {
    cancelAnimationFrame(this.frame)
    this.off.abort()
    this.sizes.disconnect()
    this.layer.remove()
  }
  /** 다음 장면에서 한 번만 다시 잰다 */
  update(): void {
    this.frame ||= requestAnimationFrame(() => {
      this.frame = 0
      this.draw()
    })
  }
  private scrolled(): void {
    const { box, seen } = this
    if (!box) return
    const by = box.scrollTop - seen.at
    if (by < 0 ? -by > seen.top : by > seen.bottom) this.update()
  }

  private draw(): void {
    const { track, box, times } = this
    const here = track.root.getBoundingClientRect()
    const view = box?.getBoundingClientRect() ?? new DOMRect(0, 0, innerWidth, innerHeight)
    if (!view.height || !here.width) return
    const look = this.o.look()
    // 먼저 모두 재고 나서 고친다. 섞으면 줄마다 화면을 다시 놓는다
    const seats = this.seats(track.spots(view.top - view.height, view.bottom + view.height), look)
    const texts = new Map(seats.map((x) => [x.key, track.text(x.key) ?? '']))
    this.seen = { top: view.height / 2, bottom: view.height / 2, at: box?.scrollTop ?? 0 }
    const gone = new Set(this.rows.keys())
    for (const x of seats) {
      gone.delete(x.key)
      const m = idOf(x.key)
      const row = this.rows.get(x.key) ?? this.make(x.key)
      row.top = x.top - here.top
      row.end = x.end - here.top
      const clock = voiceClock(m.at)
      const deaf = look.live || !look.plays(m.voice)
      row.band.style.cssText = `top:${row.top - 2}px;height:${row.end - row.top + 4}px`
      row.at.style.top = `${row.top + (x.bottom - x.top) / 2 - 12}px`
      if (row.time.data !== clock) row.time.data = clock
      row.at.setAttribute('aria-label', `${listed([...(x.flag ? [tr('표시한 줄')] : []), deaf ? clock : tr('{time}부터 듣기', { time: clock })])}: ${texts.get(x.key)}`)
      row.at.disabled = deaf
      row.at.toggleAttribute('data-flag', x.flag)
      row.at.toggleAttribute('data-long', clock.length > 5)
      row.at.toggleAttribute('data-new', look.live && x.last)
    }
    for (const key of gone) {
      this.rows.get(key)!.band.remove()
      this.rows.get(key)!.at.remove()
      this.rows.delete(key)
    }
    // 글쇠로 옮길 때의 차례. 초점이 있는 것은 옮기지 않는다. 옮기면 초점을 잃는다
    let before: Element | null = null
    for (const x of seats) {
      const { at } = this.rows.get(x.key)!
      if (at !== document.activeElement && at.previousElementSibling !== before) times.insertBefore(at, before ? before.nextSibling : times.firstChild)
      before = at
    }
    this.mark(look.on)
  }
  /** 한 줄에 하나만. 보고 있는 녹음의 시각, 다른 녹음의 시각, 표시의 차례로 고른다 */
  private seats(spots: Spot[], look: MarginLook): Seat[] {
    const out: Seat[] = []
    const rank = (key: string): number => { const m = idOf(key); return (m.kind === 'line' ? 0 : 2) + (m.voice === look.voice ? 0 : 1) }
    for (const x of spots) {
      const flag = idOf(x.key).kind === 'flag'
      const had = out.at(-1)
      if (!had || Math.abs(had.top - x.top) > 1) {
        out.push({ ...x, flag })
        continue
      }
      had.flag ||= flag
      if (rank(x.key) < rank(had.key)) had.key = x.key
    }
    return out
  }
  private make(key: string): Row {
    const band = document.createElement('i')
    band.className = s.band!
    const at = document.createElement('button')
    at.type = 'button'
    at.className = s.at!
    at.dataset['key'] = key
    at.innerHTML = `${PLAY}<i></i>`
    const time = document.createTextNode('')
    at.append(time)
    // 적던 자리를 잃지 않는다
    at.addEventListener('mousedown', (e) => e.preventDefault())
    at.addEventListener('click', () => this.o.press(key))
    at.addEventListener('focus', () => this.light(key))
    at.addEventListener('blur', () => this.light(null))
    this.times.append(at)
    this.bands.append(band)
    const row = { band, at, time, top: 0, end: 0 }
    this.rows.set(key, row)
    return row
  }
  /** 듣고 있는 줄을 칠한다 */
  mark(on: string | null): void {
    const first = on !== null && this.rows.has(on) ? on : this.rows.keys().next().value
    for (const [key, { band, at }] of this.rows) {
      for (const el of [band, at]) el.toggleAttribute('data-on', key === on)
      // 시각이 많아도 Tab으로는 한 번에 지나간다
      at.tabIndex = key === first ? 0 : -1
    }
  }
  private point(e: PointerEvent): void {
    if (this.o.look().live) return
    const y = e.clientY - this.track.root.getBoundingClientRect().top
    this.light([...this.rows].find(([, r]) => y >= r.top - 2 && y < r.end + 2)?.[0] ?? null)
  }
  private light(key: string | null): void {
    if (key === this.hover) return
    for (const k of [this.hover, key]) {
      const row = k === null ? undefined : this.rows.get(k)
      if (row) for (const el of [row.band, row.at]) el.toggleAttribute('data-hover', k === key)
    }
    this.hover = key
  }
  private key(e: KeyboardEvent): void {
    const list = [...this.times.querySelectorAll('button')]
    const i = list.indexOf(e.target as HTMLButtonElement)
    const to = { ArrowUp: i - 1, ArrowDown: i + 1, Home: 0, End: list.length - 1 }[e.key]
    if (i < 0 || to === undefined) return
    e.preventDefault()
    list[to]?.focus({ preventScroll: true })
    list[to]?.scrollIntoView({ block: 'nearest' })
  }
  /** 이 줄이 보이지 않으면 가운데로 굴린다 */
  show(key: string): void {
    const { box } = this
    const top = this.track.top(key)
    if (!box || top === null) return
    const view = box.getBoundingClientRect()
    if (top >= view.top + EDGE && top <= view.bottom - EDGE) return
    box.scrollTo({ top: box.scrollTop + top - view.top - view.height * 0.4, behavior: motion() === 'normal' ? 'smooth' : 'instant' })
  }
}
