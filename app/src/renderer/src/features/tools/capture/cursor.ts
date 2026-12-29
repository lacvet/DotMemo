/** 찍을 때 커서가 있던 자리에 화살표를 그린다. 운영체제가 커서의 그림을 주지 않아 늘 기본 화살표다 */
import type { CursorMark } from '../../../../../shared/tools/capture'
import type { Pixels } from '../common/picture'

const SHAPE = 'M0 0V16.2L3.7 12.7L6.1 18.4L8.9 17.2L6.6 11.6H11.6Z'
export function drawCursor(c: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, { x, y, scale }: CursorMark): void {
  const p = new Path2D(SHAPE)
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  c.lineJoin = 'round'
  c.lineWidth = 2
  c.strokeStyle = '#ffffff'
  c.stroke(p)
  c.fillStyle = '#000000'
  c.fill(p)
  c.restore()
}
/** 찍은 그림의 점에 바로 그려 넣는다. 커서가 있는 둘레만 다시 그린다 */
export function stampCursor(p: Pixels, m: CursorMark): void {
  const side = Math.ceil(24 * m.scale)
  const x = Math.max(0, Math.floor(m.x - 3 * m.scale))
  const y = Math.max(0, Math.floor(m.y - 3 * m.scale))
  const w = Math.min(side, p.width - x)
  const h = Math.min(side, p.height - y)
  if (w < 1 || h < 1) return
  const c = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true })!
  c.putImageData(new ImageData(p.data, p.width, p.height), -x, -y)
  drawCursor(c, { x: m.x - x, y: m.y - y, scale: m.scale })
  const { data } = c.getImageData(0, 0, w, h)
  for (let i = 0; i < h; i++) p.data.set(data.subarray(i * w * 4, (i + 1) * w * 4), ((y + i) * p.width + x) * 4)
}
