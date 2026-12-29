/** 그림을 고치지 않고 읽는 것 */
import type { Doc } from '../../model'
import type { Desk } from '../desk'
import { flat } from '../merge'
import { gridOf, joined, make, originOf, TILE, Tile, tilesIn } from '../tiles'
import type { Page } from './page'
import { encoded, type Format, merged } from './save'
import { tr } from '../../../../../../../shared/i18n'

export class Read {
  constructor(private desk: Desk, private page: Page) {}

  /** 화면이 부른 사이에 닫혔을 수 있다 */
  private docOf(file: number | undefined): Doc<Tile> {
    const s = file === undefined ? this.desk.session : this.desk.sessions.get(file)
    if (!s) throw new Error(tr('닫은 그림입니다.'))
    return s.doc
  }

  /** 합친 그림을 파일의 바이트로. file이 없으면 보고 있는 그림. 가린 자리에 옅게 비치는 것도 없앤다 */
  picture(format: Format, file?: number, quality?: number): Promise<Uint8Array<ArrayBuffer>> {
    const doc = this.page.burnt(this.docOf(file))
    return encoded(merged(this.desk, doc, format === 'image/jpeg' ? '#ffffff' : null), format, quality)
  }
  /** 보이는 그림에서 점 하나의 색 [빨강, 초록, 파랑, 불투명도] */
  dot(x: number, y: number): number[] | null {
    const { comp, doc } = this.desk.session
    if (x < 0 || y < 0 || x >= doc.w || y >= doc.h) return null
    const g = make(1, 1)
    g.drawImage(comp.tile(Math.floor(y / TILE) * comp.grid.cols + Math.floor(x / TILE)), -Math.floor(x % TILE), -Math.floor(y % TILE))
    return [...g.getImageData(0, 0, 1, 1).data]
  }
  /** 화면에 지금 보이는 점. 미리 보기를 시험할 때 쓴다 */
  async seen(x: number, y: number): Promise<number[]> {
    await this.frame()
    const { g, view: v } = this.desk.stage
    return [...g.getImageData(Math.floor(v.x + (x + 0.5) * v.z), Math.floor(v.y + (y + 0.5) * v.z), 1, 1).data]
  }
  /** 지금 화면에 보이는 그대로 */
  shot(): Promise<ImageBitmap> {
    return createImageBitmap(this.desk.stage.canvas)
  }
  /** 합친 그림을 most 점보다 길지 않게 줄인 것 */
  small(most: number, file?: number): ImageBitmap {
    const doc = this.docOf(file)
    const grid = gridOf(doc.w, doc.h)
    const l = flat(doc, this.desk.source).layers[0]!
    const k = Math.min(1, most / Math.max(doc.w, doc.h))
    const g = make(Math.round(doc.w * k), Math.round(doc.h * k))
    const full = joined(grid, l.kind === 'pixels' ? l.tiles : new Map())
    g.imageSmoothingQuality = 'high'
    g.drawImage(full.canvas, 0, 0, g.canvas.width, g.canvas.height)
    full.canvas.width = 0
    return g.canvas.transferToImageBitmap()
  }
  /** (x, y) 둘레의 점을 그대로. 돋보기에 쓴다. 그림 밖은 비어 있다 */
  around(x: number, y: number, size: number): ImageBitmap {
    const { comp } = this.desk.session
    const [left, top] = [Math.floor(x) - (size >> 1), Math.floor(y) - (size >> 1)]
    const g = make(size, size)
    for (const k of tilesIn(comp.grid, { x: left, y: top, w: size, h: size })) {
      const o = originOf(comp.grid, k)
      g.drawImage(comp.tile(k), o.x - left, o.y - top)
    }
    return g.canvas.transferToImageBitmap()
  }
  /** 메모리에 있는 것. 시험과 속도 재기에 쓴다 */
  weight(): { tiles: number; packedMb: number; gpu: boolean; away: number } {
    const { attic, gpu, sessions } = this.desk
    const cold = new Set([...sessions.values()].flatMap((s) => s.cold()))
    return { tiles: Tile.count, packedMb: attic.packedMb, gpu, away: [...cold].filter((t) => !t.ready && !t.packed).length }
  }
  /** 시험: 메모리가 아주 적은 것처럼 군다. 값은 MB다 */
  tight(warm: number, full: number, slack: number): void {
    Object.assign(this.desk.attic, { warm, full })
    this.desk.keeper.slack = slack * 1024 * 1024
  }
  /** 다음 화면을 그린 때. 매끄러운지 잴 때 쓴다 */
  frame(): Promise<number> {
    return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
  }
  /** 레이어의 모든 점을 짧게 줄인 값. 되돌린 뒤 처음과 점 하나까지 같은지 견준다 */
  async digest(): Promise<string> {
    const out: string[] = []
    for (const l of this.desk.doc.layers) {
      if (l.kind !== 'pixels') {
        out.push(JSON.stringify([l.id, Object.entries(l.mark).sort(), l.unit, l.turn]))
        continue
      }
      for (const [k, t] of [...l.tiles].sort((a, b) => a[0] - b[0])) {
        const g = make(TILE, TILE)
        g.drawImage(t.canvas, 0, 0)
        const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', g.getImageData(0, 0, TILE, TILE).data))
        out.push(`${l.id}/${k}/${Array.from(hash.subarray(0, 8), (b) => b.toString(16).padStart(2, '0')).join('')}`)
      }
    }
    return out.join(' ')
  }
}
