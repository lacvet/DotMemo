/** 저장할 것을 만든다: 합친 그림과, 다시 고칠 레이어. 가린 자리의 내용은 어느 쪽에도 남기지 않는다 */
import type { Layer as Mark } from '../../../common/annotate/model'
import { pack } from '../../file'
import { marksOf } from '../../marks-file'
import { type Doc, tilesOf } from '../../model'
import type { Desk } from '../desk'
import { hiddenBox, hides, unseen } from '../hiding'
import { flat } from '../merge'
import type { Session } from '../session'
import { type Ctx, drawTiles, gridOf, make, type Tile, TILE } from '../tiles'
import type { Page } from './page'
import { tr } from '../../../../../../../shared/i18n'

export type Format = 'image/png' | 'image/jpeg' | 'image/webp'
type Bytes = Uint8Array<ArrayBuffer>
/** 저장하면 어떻게 되는지. 저장하기 전에 알린다 */
export interface Outlook {
  /** 가렸거나 잘라 냈다. 원래 그림을 남기지 않는 것이 기본이다 */
  gone: boolean
  /** 모자이크가 있다. 글자는 맞혀 볼 수 있다 */
  blurs: boolean
  /** 비치는 곳이 있다. JPEG로는 흰색이 된다 */
  clear: boolean
  /** 가린 것이 있을 때, 숨겨서 보이지 않지만 레이어 파일에는 남는 레이어의 수. 가린 내용이 다른 자리에 들어 있을 수 있다 */
  hidden: number
}
export interface Made {
  width: number
  height: number
  picture: Bytes
  /** 레이어 파일(v2)이거나, 주석 창에서도 고칠 수 있게 바탕과 주석 */
  layers: Bytes | { base: Bytes; marks: Mark[]; unit: number } | null
}
/** 합친 그림 한 장 */
export function merged(desk: Desk, doc: Doc<Tile>, back: string | null = null): Ctx {
  const g = make(doc.w, doc.h)
  if (back) {
    g.fillStyle = back
    g.fillRect(0, 0, doc.w, doc.h)
  }
  const l = flat(doc, desk.source).layers[0]!
  if (l.kind === 'pixels') drawTiles(g, gridOf(doc.w, doc.h), l.tiles)
  return g
}
export async function encoded(g: Ctx, format: Format, quality = 0.92): Promise<Bytes> {
  const blob = await g.canvas.convertToBlob({ type: format, quality })
  g.canvas.width = 0
  // 만들지 못하는 형식이면 브라우저가 말없이 PNG를 준다
  if (blob.type !== format) throw new Error(tr('그림을 만들지 못했습니다.'))
  return new Uint8Array(await blob.arrayBuffer())
}

export class Save {
  private pending: { s: Session; at: number; doc: Doc<Tile> } | null = null

  constructor(private desk: Desk, private page: Page) {}

  /** 묻는 사이에 다른 그림이 열려도 그 그림을 본다 */
  private of(file: number): Session {
    const s = this.desk.sessions.get(file)
    if (!s) throw new Error(tr('저장할 그림이 닫혔습니다.'))
    return s
  }
  outlook(file: number): Outlook {
    const { doc } = this.of(file)
    const on = doc.layers.filter(hides).filter((l) => !l.hidden && hiddenBox(l, doc))
    const gone = !!doc.gone || on.length > 0
    const kept = gone ? doc.layers.filter((l) => unseen(l) && (l.kind === 'pixels' ? l.tiles.size > 0 : !hides(l))) : []
    return { gone, blurs: on.some((l) => l.mark.kind === 'mosaic'), clear: this.clear(doc), hidden: kept.length }
  }
  private clear(doc: Doc<Tile>): boolean {
    const l = flat(doc, this.desk.source).layers[0]!
    if (l.kind !== 'pixels') return false
    const { cols, rows, w, h } = gridOf(doc.w, doc.h)
    if (l.tiles.size < cols * rows) return true
    return [...l.tiles].some(([k, t]) => {
      const [x, y] = [(k % cols) * TILE, Math.floor(k / cols) * TILE]
      const { data } = t.canvas.getContext('2d')!.getImageData(0, 0, Math.min(TILE, w - x), Math.min(TILE, h - y))
      for (let i = 3; i < data.length; i += 4) if (data[i] !== 255) return true
      return false
    })
  }
  /** 저장할 것. 다 쓴 뒤에 done을 부를 때까지 이어 하기를 적지 않는다 */
  async make(file: number, format: Format): Promise<Made> {
    const { desk } = this
    desk.halt()
    const s = this.of(file)
    await desk.keeper.hold(s)
    const work = desk.long(tr('저장할 그림을 만드는 중'))
    try {
      const doc = this.page.burnt(s.doc)
      const at = s.at
      const picture = await encoded(merged(desk, doc, format === 'image/jpeg' ? '#ffffff' : null), format)
      await work.step(0.2)
      const layers = await this.layersOf(doc, s, (done) => work.step(0.2 + done * 0.8))
      this.pending = { s, at, doc }
      return { width: doc.w, height: doc.h, picture, layers }
    } catch (e) {
      desk.keeper.release(s)
      throw e
    } finally {
      work.end()
    }
  }
  private async layersOf(doc: Doc<Tile>, s: Session, step: (done: number) => Promise<void>): Promise<Made['layers']> {
    // 한 장뿐이면 합친 그림과 같다
    if (doc.layers.length === 1 && doc.layers[0]!.kind === 'pixels') return null
    const old = marksOf(doc)
    if (old) {
      const known = s.origin?.tiles === old.base.tiles ? s.origin.bytes : null
      const base = known?.slice() ?? (await encoded(merged(this.desk, { ...doc, layers: [old.base] }), 'image/png'))
      return { base, marks: old.marks, unit: old.unit }
    }
    const tiles = [...new Set(tilesOf(doc))]
    const parts: Bytes[] = []
    let done = 0
    let next = 0
    const run = async (): Promise<void> => {
      for (let i = next++; i < tiles.length; i = next++) {
        parts[i] = new Uint8Array(await (await tiles[i]!.pack((c) => this.desk.pool.pack(c))).arrayBuffer())
        await step(++done / tiles.length)
      }
    }
    await Promise.all(Array.from({ length: 5 }, run))
    return pack(doc, tiles, parts)
  }
  /** 저장이 끝났다. 가린 것이 있었으면 되돌리기 목록을 비운다. 저장하지 못했으면 그대로 둔다 */
  done(ok: boolean): void {
    const { desk, pending } = this
    this.pending = null
    if (!pending) return
    const { s, at, doc } = pending
    if (!ok) {
      desk.keeper.release(s)
      return
    }
    desk.keeper.forget(s)
    if (doc.gone) {
      const { gone: _, ...rest } = doc
      s.restart(rest, tr('저장'), 'image')
    } else s.markSaved(at)
    desk.attic.sweep()
    desk.redraw()
    desk.report()
  }
}
