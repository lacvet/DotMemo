/** 화면이 보이는 자리: 되살린 앱 화면 위에 커서, 누르는 테두리, 누른 키를 얹는다 */
import type { Rect, Reel, Track } from '../format'
import { el } from './dom'
import { keyNames } from './keys'
import { Screen } from './screen'
import type { Look } from './timeline'

const CURSOR = `<svg viewBox="0 0 24 24" aria-hidden="true">
<path d="M5 2.5v17.2l4.5-4.3 2.8 6.4 3-1.3-2.8-6.3h6.2z" fill="#111827" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>`
const px = (n: number): string => `${n}px`
const place = (e: HTMLElement, [x, y, w, h]: Rect): void => { Object.assign(e.style, { left: px(x), top: px(y), width: px(w), height: px(h) }) }

export class Stage {
  readonly root: HTMLElement
  /** 앱 창의 px로 놓고 통째로 늘린다. 글자와 선이라 늘려도 또렷하다 */
  private readonly glass: HTMLElement
  private readonly caret = el('div', { class: 'caret', hidden: '' })
  private readonly carry = el('img', { class: 'carry', alt: '', hidden: '' })
  private readonly ring = el('div', { class: 'ring', hidden: '' })
  private readonly cursor = el('div', { class: 'cursor' })
  private readonly keys = el('div', { class: 'keys', hidden: '' })
  private readonly name = el('div', { class: 'pc', hidden: '' })
  private screen: Screen | null = null
  private size: readonly [number, number] = [0, 0]

  constructor(cover: HTMLElement, resized: () => void) {
    this.cursor.innerHTML = CURSOR
    this.glass = el('div', { class: 'glass' }, this.caret, this.carry)
    this.root = el('div', { class: 'stage', role: 'img' }, this.glass, this.ring, this.cursor, this.keys, this.name, cover)
    new ResizeObserver(([e]) => {
      const { width, height } = e!.contentRect
      this.size = [width, height]
      resized()
    }).observe(this.root)
  }

  /** 다른 장의 화면으로 바꾼다 */
  open(reel: Reel, windows?: Track['windows']): void {
    this.screen?.close()
    this.screen = new Screen(this.glass, reel, windows)
  }
  show(look: Look, moving: boolean): void {
    const [w, h] = this.size
    if (!w) return
    this.screen?.show(look.at, look.name, moving)
    const [vx, vy, vw, vh] = look.view
    const zoom = w / vw
    this.glass.style.transform = `scale(${zoom}) translate(${-vx}px, ${-vy}px)`
    const at = (x: number, y: number): [number, number] => [((x - vx) / vw) * w, ((y - vy) / vh) * h]
    const [cx, cy] = at(...look.cursor)
    this.cursor.style.transform = `translate(${cx}px, ${cy}px)`
    this.cursor.style.opacity = String(look.shown)
    this.outline(look.ring, at, zoom)
    this.cursor.dataset['down'] = this.ring.dataset['down'] = String(look.down)
    this.inside(look)
    this.press(look.key)
    this.name.hidden = !look.name
    if (look.name && this.name.textContent !== look.name) this.name.textContent = look.name
  }
  describe(text: string): void {
    this.root.setAttribute('aria-label', text)
  }

  /** 앱 창 안에 함께 있는 것: 글자 넣는 막대와 끌고 가는 그림 */
  private inside({ caret, carry, cursor }: Look): void {
    this.caret.hidden = !caret
    if (caret) place(this.caret, caret)
    this.carry.hidden = !carry
    if (!carry) return
    if (this.carry.src !== carry.image) this.carry.src = carry.image
    place(this.carry, [cursor[0] + carry.dx, cursor[1] + carry.dy, carry.w, carry.h])
  }
  private outline(rect: Rect | null, at: (x: number, y: number) => [number, number], zoom: number): void {
    this.ring.hidden = !rect
    if (!rect) return
    const [x, y] = at(rect[0], rect[1])
    const pad = 4
    place(this.ring, [x - pad, y - pad, rect[2] * zoom + pad * 2, rect[3] * zoom + pad * 2])
  }
  private press(key: string | null): void {
    this.keys.hidden = !key
    if (!key || this.keys.dataset['key'] === key) return
    this.keys.dataset['key'] = key
    this.keys.replaceChildren(...keyNames(key).map((k) => el('kbd', {}, k)))
  }
}
