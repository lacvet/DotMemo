/** 캡처 팔레트. 얼린 화면 위에 떠 있는 가로 막대라서 찍힌 그림에 들어가지 않는다 */
import { type Frame, MAX_SIDE, MODES, type ModeId, type Plan, RATIOS, SECONDS, SIZES } from '../../../../../../shared/tools/capture-modes'
import s from './cover.module.css'
import { h, set } from './dom'
import { icon, type IconName } from './icons'
import { closeMenu, menuKey, menuOpen, openMenu } from './menu'
import type { Stage } from './stage'
import { tr } from '../../../../../../shared/i18n'

export type Tune = (change: Partial<Omit<Plan, 'last'>>) => void
export interface Bar {
  el: HTMLElement
  /** 고른 방식과 켠 것을 다시 그린다 */
  update(): void
  /** 자리를 다시 잡는다 */
  place(): void
  /** 막대가 쓴 키면 true */
  key(e: KeyboardEvent): boolean
}
/** 화면 아래에서 띄우는 만큼 */
const FOOT = 32
const EDGE = 8
const nameOf = (f: Frame): string | null => (f.type === 'free' ? null : f.type === 'size' ? `${f.w}×${f.h}` : `${f.w}:${f.h}`)
const same = (a: Frame, b: Frame): boolean => nameOf(a) === nameOf(b)

export function palette(st: Stage, tune: Tune, cancel: () => void): Bar {
  const button = (name: IconName, label: string, key: string, run: () => void): { el: HTMLButtonElement; text: HTMLElement } => {
    const text = h('span', { class: s['name']! }, label)
    const el = h('button', { type: 'button', class: s['item']!, tabindex: -1, 'aria-keyshortcuts': key }, icon(name), text, h('kbd', { 'aria-hidden': 'true' }, key))
    el.addEventListener('click', run)
    return { el, text }
  }
  /** 옆에 펼침 단추를 붙인다 */
  const split = (main: HTMLButtonElement, label: string, open: (anchor: HTMLElement) => void): HTMLElement => {
    const more = h('button', { type: 'button', class: s['more']!, tabindex: -1, 'aria-label': label, 'aria-haspopup': 'menu', 'aria-expanded': 'false' }, icon('up', 14))
    more.addEventListener('click', () => open(more))
    return h('div', { class: s['split']! }, main, more)
  }
  const pick = (mode: ModeId): void => {
    closeMenu()
    if (mode !== st.palette.mode) tune({ mode })
  }

  const modes = MODES.map((m, i) => ({ id: m.id, ...button(m.id, tr(m.name), String(i + 1), () => pick(m.id)) }))
  // 하나만 고르는 것이다. 켜고 끄는 '커서'와 다르게 알린다
  for (const m of modes) m.el.setAttribute('role', 'radio')
  const modeOf = (id: ModeId): (typeof modes)[number] => modes.find((m) => m.id === id)!
  const last = button('last', tr('지난 자리'), 'R', () => st.send({ mode: 'last' }))
  const delay = button('delay', '', 'T', () => st.send({ mode: 'delay', seconds: st.palette.seconds }))
  const cursor = button('cursor', tr('커서'), 'C', () => tune({ cursor: !st.palette.cursor }))
  const app = button('app', tr('DotMemo 보이기'), 'N', () => tune({ app: !st.palette.app }))
  const close = button('close', tr('닫기'), 'Esc', cancel)

  const sizes = (anchor: HTMLElement): void => {
    const now = st.palette.frame
    const option = (label: string, frame: Frame): { label: string; on: boolean; run: () => void } =>
      ({ label, on: same(now, frame), run: () => tune({ mode: 'region', frame }) })
    const side = (label: string, value: number): HTMLInputElement =>
      h('input', { type: 'number', min: 1, max: MAX_SIDE, required: true, 'aria-label': label, value })
    const w = side(tr('가로'), now.type === 'size' ? now.w : 1280)
    const t = side(tr('세로'), now.type === 'size' ? now.h : 720)
    const form = h('form', {}, w, '×', t, h('button', { type: 'submit' }, tr('정하기')))
    form.addEventListener('submit', (e) => {
      e.preventDefault()
      closeMenu(true)
      tune({ mode: 'region', frame: { type: 'size', w: w.valueAsNumber, h: t.valueAsNumber } })
    })
    openMenu(st.root, anchor, tr('영역의 크기'), [
      option(tr('마음대로'), { type: 'free' }),
      ...RATIOS.map(([a, b]) => option(tr('{a}:{b} 비율', { a, b }), { type: 'ratio', w: a, h: b })),
      ...SIZES.map(([a, b]) => option(`${a} × ${b}`, { type: 'size', w: a, h: b }))
    ], form)
  }
  const waits = (anchor: HTMLElement): void => openMenu(st.root, anchor, tr('기다릴 시간'),
    SECONDS.map((n) => ({ label: tr('{n}초 뒤', { n }), on: n === st.palette.seconds, run: () => st.send({ mode: 'delay', seconds: n }) })))
  const monitors = (anchor: HTMLElement): void => openMenu(st.root, anchor, tr('찍을 모니터'), [
    { label: tr('모니터 하나'), on: true, run: () => pick('screen') },
    { label: tr('모니터 모두 한 장으로'), on: false, run: () => st.send({ mode: 'all' }) }
  ])

  const grip = h('button', { type: 'button', class: s['grip']!, tabindex: -1, 'aria-label': tr('막대 옮기기. 화살표로 옮깁니다.') }, icon('grip', 16))
  const line = (): HTMLElement => h('i', { role: 'separator', 'aria-orientation': 'vertical' })
  const bar = h('div', { class: s['bar']!, role: 'toolbar', 'aria-label': tr('화면 캡처') },
    grip,
    h('div', { class: s['modes']!, role: 'radiogroup', 'aria-label': tr('찍는 방식') },
      ...modes.map((m) => (m.id === 'region' ? split(m.el, tr('영역의 크기 고르기'), sizes)
        : m.id === 'screen' && st.palette.monitors > 1 ? split(m.el, tr('찍을 모니터 고르기'), monitors) : m.el))),
    line(), last.el, split(delay.el, tr('기다릴 시간 고르기'), waits), cursor.el, app.el, line(), close.el)
  const help = h('p', { class: s['help']! })
  const el = h('div', { class: s['dock']!, 'data-ui': true }, help, bar)

  // ── 자리 ──
  /** 옮기는 동안의 가운데. 화면의 크기에 견준 값 */
  let at = st.palette.bar
  const place = (): void => {
    const { offsetWidth: w, offsetHeight: t } = el
    const x = (at ? at.x * innerWidth : innerWidth / 2) - w / 2
    const y = at ? at.y * innerHeight - bar.offsetHeight / 2 - (t - bar.offsetHeight) : innerHeight - FOOT - t
    const fit = (n: number, room: number): number => Math.round(Math.min(Math.max(EDGE, n), Math.max(EDGE, room - EDGE)))
    Object.assign(el.style, { left: `${fit(x, innerWidth - w)}px`, top: `${fit(y, innerHeight - t)}px` })
  }
  const center = (): { x: number; y: number } => {
    const b = bar.getBoundingClientRect()
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 }
  }
  const moveTo = (x: number, y: number): void => {
    at = { x: x / innerWidth, y: y / innerHeight }
    place()
  }
  /** 놓인 자리를 적는다. 가장자리에 걸려 멈춘 자리로 바로잡는다 */
  const settle = (): void => {
    const c = center()
    at = { x: c.x / innerWidth, y: c.y / innerHeight }
    tune({ bar: at })
  }
  let held: { dx: number; dy: number; moved: boolean } | null = null
  bar.addEventListener('pointerdown', (e) => {
    const on = (e.target as Element).closest('button')
    if (e.button !== 0 || (on && on !== grip)) return
    closeMenu()
    const c = center()
    held = { dx: c.x - e.clientX, dy: c.y - e.clientY, moved: false }
    // 막대가 붙잡으면 두 번 누른 것이 손잡이에 오지 않는다
    ;(e.target as Element).setPointerCapture(e.pointerId)
  })
  bar.addEventListener('pointermove', (e) => {
    if (!held) return
    held.moved = true
    moveTo(e.clientX + held.dx, e.clientY + held.dy)
  })
  bar.addEventListener('pointerup', () => {
    if (held?.moved) settle()
    held = null
  })
  grip.addEventListener('dblclick', () => {
    at = null
    place()
    tune({ bar: null })
  })

  // ── 키 ──
  const stops = (): HTMLElement[] => [...bar.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')]
  const walk = (e: KeyboardEvent): boolean => {
    const on = document.activeElement as HTMLElement
    if (!bar.contains(on)) return false
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (on === grip && by) {
      const c = center()
      moveTo(c.x + by[0]! * 16, c.y + by[1]! * 16)
      settle()
      return true
    }
    const all = stops()
    if (e.key === 'ArrowUp' && on.getAttribute('aria-haspopup')) on.click()
    else if (by?.[0]) focus(all[(all.indexOf(on) + by[0] + all.length) % all.length]!)
    else return !!by
    return true
  }
  /** Tab은 막대에 한 번만 선다. 안에서는 화살표로 다닌다 */
  const focus = (to: HTMLElement): void => {
    for (const b of stops()) b.tabIndex = b === to ? 0 : -1
    to.focus()
  }
  const letters: Record<string, HTMLButtonElement> = { KeyR: last.el, KeyT: delay.el, KeyC: cursor.el, KeyN: app.el }

  return {
    el,
    place,
    update() {
      const p = st.palette
      for (const m of modes) set(m.el, { 'aria-checked': String(m.id === p.mode) })
      modeOf('region').text.textContent = nameOf(p.frame) ?? tr('영역')
      delay.text.textContent = tr('{seconds}초 뒤', { seconds: p.seconds })
      set(cursor.el, { 'aria-pressed': String(p.cursor) })
      set(app.el, { 'aria-pressed': String(p.app) })
      last.el.disabled = !p.canRepeat
      if (!bar.contains(document.activeElement)) for (const b of stops()) b.tabIndex = b === modeOf(p.mode).el ? 0 : -1
      if (!held) at = p.bar
      place()
    },
    key(e) {
      if (menuKey(e)) return true
      if (menuOpen() && e.key !== 'Tab') return false
      if (e.ctrlKey || e.metaKey || e.altKey) return false
      if (walk(e)) return true
      const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1]
      const to = n ? modes[Number(n) - 1]?.el : letters[e.code]
      if (!to) return false
      to.click()
      return true
    }
  }
}
export { closeMenu, menuOpen }
