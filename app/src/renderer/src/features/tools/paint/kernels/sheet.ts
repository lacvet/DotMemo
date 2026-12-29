/** 계산할 그림 한 장. 문서의 한 조각을 제 크기나 줄인 크기로 담는다 */
import { type Ctx, make } from '../engine/tiles'

export type Dots = Uint8ClampedArray<ArrayBuffer>
export interface Place {
  /** 이 장의 왼쪽 위가 있는 문서의 자리 */
  x: number
  y: number
  /** 문서의 점 하나가 이 장에서 차지하는 크기 */
  scale: number
  doc: { w: number; h: number }
}
export class Sheet {
  readonly w: number
  readonly h: number
  private known: Dots | null = null
  private full: boolean | null = null
  /** 메모리에 있는 것과 GPU에 있는 것 */
  private spare: readonly [Ctx[], Ctx[]] = [[], []]
  private used = [0, 0]
  private out: ImageData | null = null

  /** gpu면 board가 GPU의 캔버스를 준다 */
  constructor(readonly g: Ctx, readonly at: Place, private gpu = false) {
    this.w = g.canvas.width
    this.h = g.canvas.height
  }
  /** 점마다 빨강, 초록, 파랑, 불투명도. 읽기만 한다 */
  get dots(): Dots {
    this.known ??= this.g.getImageData(0, 0, this.w, this.h).data
    return this.known
  }
  /** 비치는 점이 하나도 없는지 */
  get solid(): boolean {
    if (this.full === null) {
      const { dots } = this
      let i = 3
      while (i < dots.length && dots[i] === 255) i += 4
      this.full = i >= dots.length
    }
    return this.full
  }
  /** 문서의 점으로 잰 길이를 이 장의 길이로 */
  len(v: number): number {
    return v * this.at.scale
  }
  /** 다시 계산하기 전에 부른다. 앞에서 빌려준 캔버스를 되쓴다 */
  begin(): this {
    this.used = [0, 0]
    return this
  }
  /** 비운 캔버스. 다음 begin까지 쓸 수 있다 */
  blank(): Ctx {
    return this.lend(0)
  }
  /** 겹쳐 그리기만 하고 점을 읽지 않을 캔버스. 미리 보기에서는 GPU에 있어 빠르다 */
  board(): Ctx {
    return this.lend(this.gpu ? 1 : 0)
  }
  private lend(at: 0 | 1): Ctx {
    let g = this.spare[at][this.used[at]!++]
    if (!g) this.spare[at].push((g = make(this.w, this.h, !at)))
    g.reset()
    return g
  }
  /** CSS 필터를 거친 그림 */
  filtered(filter: string): Ctx {
    const g = this.blank()
    g.filter = filter
    g.drawImage(this.g.canvas, 0, 0)
    g.filter = 'none'
    return g
  }
  /** 점을 하나씩 계산한다. to의 불투명도는 미리 옮겨 둔다 */
  each(fn: (from: Dots, to: Dots) => void): OffscreenCanvas {
    const image = (this.out ??= new ImageData(this.w, this.h))
    const from = this.dots
    image.data.set(from)
    fn(from, image.data)
    const g = this.blank()
    g.putImageData(image, 0, 0)
    return g.canvas
  }
  free(): void {
    for (const g of [this.g, ...this.spare.flat()]) g.canvas.width = 0
  }
}
/** 색마다 값을 바꾸는 표를 모든 점에 적용한다 */
export const byTable = (table: ArrayLike<number>) => (from: Dots, to: Dots): void => {
  for (let i = 0; i < from.length; i += 4) {
    to[i] = table[from[i]!]!
    to[i + 1] = table[from[i + 1]!]!
    to[i + 2] = table[from[i + 2]!]!
  }
}
export const tableOf = (f: (v: number) => number): Uint8ClampedArray => Uint8ClampedArray.from({ length: 256 }, (_, i) => f(i))
