/** 그래픽 카드가 없을 때 효과를 거는 법. glsl.ts의 FINISH와 같은 그림이 나온다 */
import { smooth } from '../scene'
import { haze, type Scratch } from './haze'
import type { Pen } from './pad'
import { EDGE_FROM, type Finish, GLOW, GLOW_CUT, GLOW_LIGHT } from './shade'

/** 어두워지는 곡선을 이만큼 나눠 적는다 */
const STOPS = 12
const CHANNELS = [['#f00', 1], ['#0f0', 0], ['#00f', -1]] as const

export function finish(g: Pen, f: Finish, scratch: Scratch): void {
  const { width: w, height: h } = g.canvas
  g.save()
  if (f.zoom !== 1) {
    const was = copy(g, scratch.get(0, w, h))
    const [zw, zh] = [w * f.zoom, h * f.zoom]
    const put = (to: Pen, from: OffscreenCanvas, dx: number): void => to.drawImage(from, (w - zw) / 2 + dx, (h - zh) / 2 + f.y, zw, zh)
    if (f.split) {
      // 빨강, 초록, 파랑만 남긴 것을 어긋나게 놓고 더한다
      g.fillStyle = '#000'
      g.fillRect(0, 0, w, h)
      g.globalCompositeOperation = 'lighter'
      const one = scratch.get(1, w, h)
      for (const [color, way] of CHANNELS) {
        one.globalCompositeOperation = 'copy'
        one.drawImage(was, 0, 0)
        one.globalCompositeOperation = 'multiply'
        one.fillStyle = color
        one.fillRect(0, 0, w, h)
        put(g, one.canvas, f.x + way * f.split)
      }
      g.globalCompositeOperation = 'source-over'
    } else put(g, was, f.x)
  }
  if (f.sharp) sharpen(g, f.sharp)
  if (f.glow) {
    g.globalCompositeOperation = 'screen'
    g.globalAlpha = f.glow
    haze(g, g.canvas, GLOW * (Math.min(w, h) / 1080), scratch, ` contrast(${GLOW_CUT}) brightness(${GLOW_LIGHT})`)
    g.globalAlpha = 1
    g.globalCompositeOperation = 'source-over'
  }
  if (f.edge) {
    const shade = g.createRadialGradient(0, 0, 0, 0, 0, 1)
    shade.addColorStop(0, 'rgb(0 0 0 / 0)')
    for (let i = 0; i <= STOPS; i++) shade.addColorStop(EDGE_FROM + ((1 - EDGE_FROM) * i) / STOPS, `rgb(0 0 0 / ${f.edge * smooth(i / STOPS)})`)
    g.translate(w / 2, h / 2)
    g.scale((w / 2) * Math.SQRT2, (h / 2) * Math.SQRT2)
    g.fillStyle = shade
    g.fillRect(-1, -1, 2, 2)
  }
  g.restore()
}
function copy(from: Pen, to: Pen): OffscreenCanvas {
  to.globalCompositeOperation = 'copy'
  to.drawImage(from.canvas, 0, 0)
  return to.canvas
}
/** 점마다 이웃 넷과의 차이를 키운다. 가장자리에서는 제 점을 이웃으로 본다 */
function sharpen(g: Pen, by: number): void {
  const { width: w, height: h } = g.canvas
  const image = g.getImageData(0, 0, w, h)
  const to = image.data
  const from = to.slice()
  const row = w * 4
  for (let y = 0; y < h; y++) {
    const [up, down] = [y ? -row : 0, y < h - 1 ? row : 0]
    for (let x = 0; x < w; x++) {
      const i = y * row + x * 4
      const [left, right] = [x ? -4 : 0, x < w - 1 ? 4 : 0]
      for (let k = i; k < i + 3; k++) {
        const c = from[k]!
        to[k] = c + by * (4 * c - from[k + up]! - from[k + down]! - from[k + left]! - from[k + right]!)
      }
    }
  }
  g.putImageData(image, 0, 0)
}
