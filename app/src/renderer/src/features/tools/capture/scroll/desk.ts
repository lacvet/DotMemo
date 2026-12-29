/** 작업자 안에서 한 장을 받아 자르고, 견주고, 담는다 */
import type { Roll } from '../../../../../../shared/tools/capture'
import { darkness } from '../../common/raw'
import { type Face, faceOf, isSame } from './face'
import { Mini } from './mini'
import type { Look, Progress } from './port'
import { type Piece, Sheet } from './sheet'
import { type Seen, Stitcher } from './stitch'

/** 이은 그림의 가장 긴 길이와 가장 많은 점. 주석과 붙이기가 견디는 만큼이다(common/picture.ts) */
export const LONGEST = 30_000
const MAX_PIXELS = 48_000_000

/** 받은 장의 크기에 맞춘 자리. 화면이 실제 점보다 작게 올 수 있다 */
export function cutOf({ area, ...of }: Omit<Roll, 'scale'>, frame: { width: number; height: number }): { x: number; y: number; w: number; h: number } {
  const kx = frame.width / of.width
  const ky = frame.height / of.height
  const x = Math.round(area.x * kx)
  const y = Math.round(area.y * ky)
  return { x, y, w: Math.max(1, Math.min(frame.width - x, Math.round(area.w * kx))), h: Math.max(1, Math.min(frame.height - y, Math.round(area.h * ky))) }
}
export class Desk {
  private readonly cut: OffscreenCanvasRenderingContext2D
  private readonly at: ReturnType<typeof cutOf>
  private readonly sheet: Sheet
  private readonly mini: Mini
  private readonly stitcher: Stitcher<ImageData>
  private last: Face | null = null
  private seen: Seen | null = null
  private moved = false
  private stop: Progress['stop'] = null

  constructor(roll: Roll, private readonly size: { width: number; height: number }) {
    this.at = cutOf(roll, size)
    const { w, h } = this.at
    this.cut = new OffscreenCanvas(w, h).getContext('2d', { alpha: false, willReadFrequently: true })!
    this.sheet = new Sheet(w)
    this.mini = new Mini(w)
    this.stitcher = new Stitcher({ onStrip: (s, part) => this.sheet.add(s, part), onDrop: (part) => this.sheet.drop(part) })
  }
  /** 받은 장을 놓는다. 달라진 것이 없으면 false */
  add(frame: VideoFrame): boolean {
    if (this.stop) return false
    if (frame.displayWidth !== this.size.width || frame.displayHeight !== this.size.height) {
      this.stop = 'size'
      return true
    }
    const { x, y, w, h } = this.at
    this.cut.drawImage(frame, x, y, w, h, 0, 0, w, h)
    const image = this.cut.getImageData(0, 0, w, h)
    if (darkness(image) === 'blocked') {
      this.stop = 'black'
      return true
    }
    const face = faceOf(image.data, w, h)
    if (this.last && isSame(this.last, face)) {
      this.seen = { ...this.stitcher.still(), spot: this.seen?.spot ?? null }
      return false
    }
    this.last = face
    const seen = this.stitcher.add({ face, image })
    this.seen = seen
    if (seen.spot) this.mini.put(this.cut.canvas, seen.spot.at, seen.spot.top)
    this.moved ||= seen.height > h
    if (seen.height + h > Math.min(LONGEST, MAX_PIXELS / w)) this.stop = 'long'
    return true
  }
  progress(): Progress {
    const { height = 0, state = 'ok', breaks = 0, repeated = false } = this.seen ?? {}
    return { width: this.at.w, height, state, breaks, repeated, moved: this.moved, stop: this.stop }
  }
  view(look: Look): ImageBitmap | null {
    const { seen } = this
    if (!seen || look.width < 1 || look.height < 1) return null
    let end = 0
    const seams = this.stitcher.heights.slice(0, -1).map((n) => (end += n))
    return this.mini.view({ at: seen.spot?.at ?? Math.max(0, seen.height - this.at.h), h: this.at.h, height: seen.height, seams }, look)
  }
  end(): Promise<Piece[]> {
    this.seen = this.stitcher.end()
    return this.sheet.end()
  }
}
