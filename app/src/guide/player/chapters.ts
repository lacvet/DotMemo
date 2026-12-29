/** 장 목록 */
import type { Track } from '../format'
import { el } from './dom'
import { clock } from './timeline'

export class Chapters {
  readonly root: HTMLElement
  private readonly buttons: HTMLButtonElement[]

  constructor(tracks: readonly Track[], foot: HTMLElement, open: (i: number) => void) {
    this.buttons = tracks.map((t, i) => {
      const no = el('span', { class: 'no' }, String(i + 1))
      const b = el('button', { type: 'button' }, no, el('span', { class: 'name' }, t.title), el('time', {}, clock(t.length)))
      b.addEventListener('click', () => open(i))
      return b
    })
    const list = el('ol', {}, ...this.buttons.map((b) => el('li', {}, b)))
    this.root = el('div', { class: 'chapters' }, el('nav', { 'aria-label': '장 목록' }, list), foot)
  }
  mark(at: number): void {
    this.buttons.forEach((b, i) => {
      if (i !== at) return b.removeAttribute('aria-current')
      if (b.hasAttribute('aria-current')) return
      b.setAttribute('aria-current', 'true')
      b.scrollIntoView({ block: 'nearest' })
    })
  }
}
