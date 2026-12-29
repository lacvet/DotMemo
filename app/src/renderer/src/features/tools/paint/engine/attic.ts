/**
 * 타일의 메모리. 어느 문서에도 없는 타일은 버리고, 되돌리기 목록에만 있는 타일은 뒤에서 줄여 둔다.
 * 지금 보이는 문서의 타일은 늘 날것이다
 */
import type { Tile } from './tiles'

const MB = 1024 * 1024
/** 줄이지 않고 두는 되돌리기 타일. 조금 전으로 돌아가는 것은 바로 된다 */
const WARM = 96
/** 줄인 것이 이보다 많으면 오래된 것부터 이어 하기 파일에만 둔다 */
const FULL = 256
/** 타일 하나가 1MB다. 컴퓨터 메모리의 1/4, 많아도 1GB */
export const roomFor = (deviceGb: number | undefined): number => Math.min(1024, ((deviceGb ?? 8) * 1024) / 4)

export interface Shelf {
  /** 지금 보이거나 곧 보일 타일 */
  hot(): Iterable<Tile>
  /** 되돌리기 목록에 있는 타일. 오래된 것부터 */
  cold(): Iterable<Tile>
  pack(c: OffscreenCanvas): Promise<Blob>
  /** 줄여 둔 타일을 파일로 내린다. 내리지 못했으면 false */
  shelve(t: Tile): Promise<boolean>
}
export class Attic {
  warm = WARM
  full = FULL
  private known = new Set<Tile>()
  private busy = false

  constructor(private shelf: Shelf) {}

  /** 고친 뒤마다 부른다 */
  sweep(): void {
    const now = new Set([...this.shelf.cold(), ...this.shelf.hot()])
    for (const t of this.known) if (!now.has(t)) t.drop()
    this.known = now
    void this.squeeze()
  }
  /** 줄여 둔 것의 크기 */
  get packedMb(): number {
    let n = 0
    for (const t of this.known) if (!t.ready) n += t.packed?.size ?? 0
    return n / MB
  }
  private async squeeze(): Promise<void> {
    if (this.busy) return
    this.busy = true
    try {
      for (;;) {
        const hot = new Set(this.shelf.hot())
        const spare = [...new Set(this.shelf.cold())].filter((t) => t.ready && !hot.has(t))
        const first = spare.length > this.warm ? spare[0] : undefined
        if (!first) break
        await first.pack(this.shelf.pack)
        // 줄이는 사이에 되돌려서 다시 보일 수 있다
        if (!new Set(this.shelf.hot()).has(first)) first.drop()
        await new Promise((r) => setTimeout(r))
      }
      while (this.packedMb > this.full) {
        const old = [...this.shelf.cold()].find((t) => !t.ready && t.packed)
        if (!old || !(await this.shelf.shelve(old))) return
      }
    } catch (e) {
      // 줄이지 못해도 날것이 그대로 있다
      console.warn('되돌리기 자료를 줄이지 못했습니다', e)
    } finally {
      this.busy = false
    }
  }
}
