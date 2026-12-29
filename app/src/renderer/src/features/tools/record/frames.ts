/** 받은 장에서 고른 곳만 잘라 내고 커서 둘레를 칠한다. 한 장을 한 번만 그린다 */
import type { VideoSample } from 'mediabunny'
import { cutOf, type Shape } from './geometry'

export interface Dot {
  x: number
  y: number
}
/** 커서 둘레의 원. 1080p 화면에서 28점. 좁은 영역만 찍어도 커서에 견준 크기는 같다 */
const RADIUS = 28 / 1080
/** 어느 화면에서나 잘 보이는 노랑. 영상에 찍히는 색이라 테마를 따르지 않는다 */
const GLOW = 'rgba(255, 196, 0, 0.35)'

/** cursor: 지금 커서의 자리. 칠하지 않으면 null */
export function painter(shape: Shape, cursor: (() => Dot | null) | null): (sample: VideoSample) => OffscreenCanvas {
  const { width, height, from, frame } = shape
  const radius = Math.max(14, RADIUS * Math.min(frame.width, frame.height) * (height / from.h))
  const canvas = new OffscreenCanvas(width, height)
  const ctx = canvas.getContext('2d', { alpha: false, desynchronized: true })!
  ctx.imageSmoothingQuality = 'high'
  return (sample) => {
    const w = sample.displayWidth
    const h = sample.displayHeight
    const { from: a, to: b } = cutOf(shape, w, h)
    if (b.w < width || b.h < height) {
      ctx.fillStyle = '#000'
      ctx.fillRect(0, 0, width, height)
    }
    sample.draw(ctx, a.x, a.y, a.w, a.h, b.x, b.y, b.w, b.h)
    const at = cursor?.()
    if (at) {
      ctx.fillStyle = GLOW
      ctx.beginPath()
      ctx.arc(at.x * width, at.y * height, radius, 0, Math.PI * 2)
      ctx.fill()
    }
    return canvas
  }
}
