/** 겨눈 점의 둘레를 크게 보이는 확대경과 그 밑의 글 */
import type { Point } from '../../../../../../shared/tools/capture-modes'
import { beside, type Fit, toView } from '../model'
import s from './cover.module.css'
import { h } from './dom'

const SIZE = 132
const ZOOM = 6
export function lens(from: HTMLCanvasElement): { els: HTMLElement[]; show(on: boolean, at: Point, fit: Fit, text: string): void } {
  const glass = h('canvas', { class: s['lens']!, width: SIZE, height: SIZE })
  const label = h('div', { class: s['label']! })
  const c = glass.getContext('2d')!
  return {
    els: [glass, label],
    show(on, at, fit, text) {
      glass.hidden = label.hidden = !on
      if (!on) return
      label.textContent = text
      const q = beside(toView(at, fit), SIZE, { width: innerWidth, height: innerHeight - 30 })
      glass.style.translate = `${q.x}px ${q.y}px`
      label.style.translate = `${q.x}px ${q.y + SIZE + 6}px`
      const n = SIZE / ZOOM
      c.imageSmoothingEnabled = false
      c.fillStyle = '#000000'
      c.fillRect(0, 0, SIZE, SIZE)
      c.drawImage(from, at.x - n / 2, at.y - n / 2, n, n, 0, 0, SIZE, SIZE)
      c.strokeStyle = '#0090ff'
      c.lineWidth = 1
      c.strokeRect(SIZE / 2 - 0.5, 0, ZOOM, SIZE)
      c.strokeRect(0, SIZE / 2 - 0.5, SIZE, ZOOM)
    }
  }
}
