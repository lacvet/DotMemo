/** 그림 위에 겹쳐 보이는 선: 고른 곳의 테두리, 끄는 중인 모양. 그림에는 찍히지 않는다 */
import { motion } from '../../../../lib/motion'
import type { Viewport } from './viewport'

type Draw = (g: CanvasRenderingContext2D, v: Viewport) => void
interface Item {
  draw: Draw
  /** 점선이 흐른다 */
  flow: boolean
}
const DASH = 5
const PACE = 80

export class Overlay {
  private items = new Map<string, Item>()
  private canvas: HTMLCanvasElement | null = null
  private view: Viewport = { z: 1, x: 0, y: 0 }
  private phase = 0
  private frame = 0
  private timer: ReturnType<typeof setTimeout> | undefined

  attach(c: HTMLCanvasElement | null): void {
    this.canvas = c
    this.redraw()
  }
  look(v: Viewport): void {
    this.view = v
    this.redraw()
  }
  /** 같은 이름은 바꿔 그린다. draw가 null이면 치운다 */
  show(name: string, draw: Draw | null, flow = false): void {
    if (draw) this.items.set(name, { draw, flow })
    else if (!this.items.delete(name)) return
    this.redraw()
  }
  redraw(): void {
    this.frame ||= requestAnimationFrame(() => {
      this.frame = 0
      this.paint()
    })
  }
  private paint(): void {
    const c = this.canvas
    if (!c) return
    const k = devicePixelRatio
    const [w, h] = [Math.round(c.clientWidth * k), Math.round(c.clientHeight * k)]
    if (c.width !== w || c.height !== h) [c.width, c.height] = [w, h]
    const g = c.getContext('2d')!
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.clearRect(0, 0, w, h)
    g.setTransform(k, 0, 0, k, 0, 0)
    for (const { draw } of this.items.values()) {
      g.save()
      draw(g, this.view)
      g.restore()
    }
    clearTimeout(this.timer)
    // 되풀이하는 움직임은 여기 하나뿐이다. 그림의 선과 구별하려면 흘러야 한다. 줄이기와 뒤에 있는 창에서는 멈춘다
    if ([...this.items.values()].some((i) => i.flow) && motion() === 'normal' && document.hasFocus()) {
      this.timer = setTimeout(() => {
        this.phase = (this.phase + 1) % (DASH * 2)
        this.redraw()
      }, PACE)
    }
  }
  /** 어떤 색 위에서도 보이게 흰 선 위에 검은 점선을 긋는다. path는 그림 좌표로 만든다 */
  dashed(g: CanvasRenderingContext2D, v: Viewport, path: Path2D): void {
    const z = v.z
    g.translate(v.x, v.y)
    g.scale(z, z)
    g.lineWidth = 1.4 / z
    g.strokeStyle = '#ffffff'
    g.stroke(path)
    g.setLineDash([DASH / z, DASH / z])
    g.lineDashOffset = -this.phase / z
    g.strokeStyle = '#111111'
    g.stroke(path)
  }
}
export const overlay = new Overlay()
/** 선분 x1, y1, x2, y2, …를 길로 */
export function pathOf(lines: ArrayLike<number>): Path2D {
  const p = new Path2D()
  for (let i = 0; i < lines.length; i += 4) {
    p.moveTo(lines[i]!, lines[i + 1]!)
    p.lineTo(lines[i + 2]!, lines[i + 3]!)
  }
  return p
}
