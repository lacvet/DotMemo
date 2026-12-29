/**
 * 굳힌 줄을 담는다. 길게 이으면 점이 수천만 개라, 다 찬 장은 PNG로 줄여 메모리에 둔다.
 * 디스크에는 쓰지 않는다. 붙이거나 저장하기 전의 화면이 파일로 남지 않게 한다
 */
import type { Strip } from './stitch'

export const ROWS = 1024
/** 이어진 조각 하나. 장마다 높이가 ROWS이고, 마지막 장은 남는 줄이 비어 있다 */
export interface Piece {
  height: number
  sheets: Blob[]
}
/** y부터 rows줄을 장마다 나눈다. skip: 앞 장에 담은 줄의 수 */
export function split(y: number, rows: number, size = ROWS): { at: number; skip: number; rows: number }[] {
  const out: { at: number; skip: number; rows: number }[] = []
  for (let skip = 0; skip < rows;) {
    const at = (y + skip) % size
    const n = Math.min(size - at, rows - skip)
    out.push({ at, skip, rows: n })
    skip += n
  }
  return out
}
interface Part {
  height: number
  open: OffscreenCanvasRenderingContext2D | null
  done: Promise<Blob>[]
}
export class Sheet {
  private parts: Part[] = []
  constructor(private readonly width: number) {}

  add({ image, from, to }: Strip<ImageData>, part: number): void {
    const p = (this.parts[part] ??= { height: 0, open: null, done: [] })
    for (const { at, skip, rows } of split(p.height, to - from)) {
      p.open ??= new OffscreenCanvas(this.width, ROWS).getContext('2d', { alpha: false, willReadFrequently: true })!
      p.open.putImageData(image, 0, at - from - skip, 0, from + skip, this.width, rows)
      if (at + rows === ROWS) this.close(p)
    }
    p.height += to - from
  }
  private close(p: Part): void {
    if (p.open) p.done.push(p.open.canvas.convertToBlob({ type: 'image/png' }))
    p.open = null
  }
  /** 이 번호부터 버린다 */
  drop(part: number): void {
    this.parts.length = Math.min(this.parts.length, part)
  }
  async end(): Promise<Piece[]> {
    for (const p of this.parts) this.close(p)
    return Promise.all(this.parts.map(async ({ height, done }) => ({ height, sheets: await Promise.all(done) })))
  }
}
