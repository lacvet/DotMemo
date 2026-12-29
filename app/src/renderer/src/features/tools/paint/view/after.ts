/** 한 일을 움직여 보인다. 그림은 이미 바뀌어 있고, 앞 모습을 그 위에 잠깐 얹었다가 치운다 */
import { byHand, motion, play, TIME } from '../../../../lib/motion'
import { cssOf, type Quad, rectQuad, solve } from '../quad'
import { paint, usePaint } from '../store'
import s from './stage.module.css'
import type { Viewport } from './viewport'

const { getState: now } = usePaint
/** 비뚤어진 그림이 펴지는 시간. 어디가 어디로 갔는지 눈이 따라갈 만큼 길다 */
const UNFOLD = 420
const FRAMES = 24
const GLOW = 420
/** 얹을 그림의 긴 변 */
const SHARP = 1600

function lay(image: ImageBitmap): HTMLCanvasElement {
  const c = document.createElement('canvas')
  ;[c.width, c.height] = [image.width, image.height]
  c.getContext('bitmaprenderer')!.transferFromImageBitmap(image)
  c.setAttribute('aria-hidden', 'true')
  return c
}
/** 화면을 옮기거나 다른 것을 고치면 곧바로 치운다 */
function until(el: HTMLElement, a: Animation | null, view: Viewport): void {
  const off = usePaint.subscribe((x) => { if (x.view !== view) gone() })
  function gone(): void {
    off()
    el.remove()
  }
  if (!a) {
    gone()
    return
  }
  a.onfinish = gone
  a.oncancel = gone
}
const stage = (): Element => document.querySelector('[data-ring]')!

/** 없어지는 것이 옅어지며 사라진다 */
export async function fading(work: () => Promise<unknown>): Promise<void> {
  if (!byHand() || motion() === 'off') {
    await work()
    return
  }
  const c = lay(await paint.read.shot())
  c.className = s.after!
  stage().querySelector('canvas')!.after(c)
  try {
    await work()
    await paint.read.frame()
  } catch (e) {
    c.remove()
    throw e
  }
  until(c, play(c, [{ opacity: 1 }, { opacity: 0 }], { time: TIME.long }), now().view)
}
/** 네 점 안의 그림이 바로 서며 펴진다 */
export async function unfolding(quad: Quad, work: () => Promise<unknown>): Promise<void> {
  if (!byHand() || motion() !== 'normal') return fading(work)
  const { doc: before, view: was } = now()
  const file = before!.file
  const c = lay(await paint.read.small(SHARP))
  await work()
  await paint.read.frame()
  const { doc, view } = now()
  if (doc?.file !== file) return
  const k = c.width / before!.w
  const own = quad.map((p) => ({ x: p.x * k, y: p.y * k })) as unknown as Quad
  const from = quad.map((p) => ({ x: p.x * was.z + was.x, y: p.y * was.z + was.y }))
  const to = rectQuad(view.x, view.y, doc.w * view.z, doc.h * view.z)
  // 점마다 곧게 가게 한다. matrix3d 둘 사이를 브라우저가 이으면 휘어서 간다
  const frames = Array.from({ length: FRAMES + 1 }, (_, i) => {
    const t = 1 - (1 - i / FRAMES) ** 3
    const m = solve(own, from.map((p, j) => ({ x: p.x + (to[j]!.x - p.x) * t, y: p.y + (to[j]!.y - p.y) * t })) as unknown as Quad)
    return { transform: m ? cssOf(m) : 'none' }
  })
  const mat = document.createElement('div')
  mat.className = s.unfold!
  mat.style.setProperty('--at', `${view.x}px ${view.y}px`)
  c.style.clipPath = `polygon(${own.map((p) => `${p.x}px ${p.y}px`).join()})`
  mat.append(c)
  stage().querySelector('canvas')!.after(mat)
  until(mat, play(c, frames, { time: UNFOLD, ease: 'linear' }), view)
}
/** 저장이 끝나면 그림의 둘레가 한 번 빛나며 퍼진다. 그림에 초점이 가 있어 단추를 보지 않아도 알 수 있다 */
export function glowing(): void {
  const { doc, view } = now()
  if (!doc || !byHand() || motion() === 'off') return
  const el = document.createElement('div')
  el.className = s.glow!
  el.style.cssText = `left: ${view.x}px; top: ${view.y}px; width: ${doc.w * view.z}px; height: ${doc.h * view.z}px`
  stage().querySelector('canvas')!.after(el)
  until(el, play(el, [{ opacity: 1, scale: '1' }, { opacity: 0, scale: '1.02' }], { time: GLOW }), view)
}
