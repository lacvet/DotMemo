/** 지금까지 이은 모습을 작게 그린다. 보고 있는 곳을 따라간다 */
import type { Look } from './port'

const WIDEST = 480
const FIRST = 2048
interface Now {
  /** 이 장의 위쪽 끝과 높이 */
  at: number
  h: number
  /** 이은 높이와 이어지지 않은 자리 */
  height: number
  seams: readonly number[]
}
/** 미리 보기에서 맨 위에 올 자리. 보고 있는 장의 아래쪽까지 보이게 한다 */
export function topOf(now: Pick<Now, 'at' | 'h' | 'height'>, k: number, room: number): number {
  return Math.max(0, Math.min(now.height * k - room, (now.at + now.h) * k - room))
}
export class Mini {
  private c: OffscreenCanvasRenderingContext2D
  private readonly k: number

  constructor(private readonly width: number) {
    const w = Math.min(width, WIDEST)
    this.k = w / width
    this.c = new OffscreenCanvas(w, FIRST).getContext('2d', { alpha: false })!
  }
  /** 장의 top 아래를 놓는다. 화면에 붙어 있는 머리글은 처음 한 번만 그린다 */
  put(cut: OffscreenCanvas, at: number, top: number): void {
    const { k } = this
    const h = cut.height - top
    const end = Math.ceil((at + cut.height) * k)
    if (end > this.c.canvas.height) this.grow(end)
    this.c.drawImage(cut, 0, top, this.width, h, 0, (at + top) * k, this.width * k, h * k)
  }
  private grow(to: number): void {
    const old = this.c.canvas
    const next = new OffscreenCanvas(old.width, Math.max(to, old.height * 2)).getContext('2d', { alpha: false })!
    next.drawImage(old, 0, 0)
    this.c = next
  }
  view(now: Now, { width, height, accent, warning }: Look): ImageBitmap {
    const c = new OffscreenCanvas(width, height).getContext('2d')!
    const w = this.c.canvas.width
    /** 그림의 한 점이 미리 보기에서 차지하는 만큼 */
    const k = width / this.width
    const top = topOf(now, k, height)
    const rows = Math.min(height, now.height * k - top)
    c.imageSmoothingQuality = 'high'
    c.drawImage(this.c.canvas, 0, (top / k) * this.k, w, (rows / k) * this.k, 0, 0, width, rows)
    c.fillStyle = warning
    for (const y of now.seams) c.fillRect(0, Math.round(y * k - top) - 1, width, 3)
    c.fillStyle = accent
    c.fillRect(width - 4, now.at * k - top, 4, now.h * k)
    return c.canvas.transferToImageBitmap()
  }
}
