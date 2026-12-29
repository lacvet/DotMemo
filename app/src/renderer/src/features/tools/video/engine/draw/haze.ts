/** 그래픽 카드가 없을 때 넓게 흐리는 법. 줄여서 흐리므로 빠르고, 가장자리의 점을 바깥까지 늘여 두어 테두리가 어두워지거나 비치지 않는다 */
import type { Rect } from '../scene'
import { type Pen, penOf } from './pad'

/** 쓸 때만 만들고 크기가 같으면 돌려 쓴다. 앞의 그림이 남아 있다 */
export class Scratch {
  private readonly pens: Pen[] = []
  get(i: number, w: number, h: number): Pen {
    const g = (this.pens[i] ??= penOf(new OffscreenCanvas(1, 1)))
    if (g.canvas.width !== w) g.canvas.width = w
    if (g.canvas.height !== h) g.canvas.height = h
    return g
  }
  drop(): void {
    this.pens.length = 0
  }
}
const wholeOf = (c: OffscreenCanvas): Rect => ({ x: 0, y: 0, w: c.width, h: c.height })
/** 줄이는 동안 쓰는 자리는 여기부터다 */
const STEPS = 5
/** at을 떼어 w×h로 줄인다. 한 번에 크게 줄이면 점을 듬성듬성 읽어 글자가 얼룩지므로, 두 배 안에서 크기를 맞춘 뒤 꼭 절반씩 줄인다 */
export function shrink(from: OffscreenCanvas, at: Rect, w: number, h: number, pads: Scratch): OffscreenCanvas {
  let halves = Math.max(0, Math.floor(Math.log2(Math.min(at.w / w, at.h / h))))
  let i = STEPS
  let to = pads.get(i, w << halves, h << halves)
  const draw = (c: OffscreenCanvas, r: Rect): void => {
    to.imageSmoothingQuality = 'low'
    to.globalCompositeOperation = 'copy'
    to.drawImage(c, r.x, r.y, r.w, r.h, 0, 0, to.canvas.width, to.canvas.height)
  }
  draw(from, at)
  while (halves--) {
    const c = to.canvas
    to = pads.get(++i, w << halves, h << halves)
    draw(c, wholeOf(c))
  }
  return to.canvas
}
/** from의 at을 흐려 g의 같은 자리에 그린다. 겹치는 법과 옅기는 g에 정해 둔 것을 따른다. more: 흐린 뒤에 더할 CSS 필터 */
export function haze(g: Pen, from: OffscreenCanvas, sigma: number, pads: Scratch, more = '', at = wholeOf(from)): void {
  const by = Math.max(1, Math.min(8, sigma / 1.6))
  const [w, h] = [Math.max(1, Math.round(at.w / by)), Math.max(1, Math.round(at.h / by))]
  const c = shrink(from, at, w, h, pads)
  const m = Math.ceil((sigma / by) * 3)
  const [small, soft] = [pads.get(2, w + m * 2, h + m * 2), pads.get(3, w + m * 2, h + m * 2)]
  // 가운데는 그대로, 둘레는 맨 끝의 한 줄을 바깥으로 늘인다: [읽을 자리, 길이, 놓을 자리, 길이]
  const parts = (n: number): [number, number, number, number][] => [[0, 1, 0, m], [0, n, m, n], [n - 1, 1, m + n, m]]
  for (const [y, sh, ty, th] of parts(h)) for (const [x, sw, tx, tw] of parts(w)) small.drawImage(c, x, y, sw, sh, tx, ty, tw, th)
  soft.globalCompositeOperation = 'copy'
  soft.filter = `blur(${sigma / by}px)${more}`
  soft.drawImage(small.canvas, 0, 0)
  g.imageSmoothingQuality = 'medium'
  g.drawImage(soft.canvas, m, m, w, h, at.x, at.y, at.w, at.h)
}
