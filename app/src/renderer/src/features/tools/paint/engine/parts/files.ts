/** 그림 열기, 새로 만들기, 닫기, 되돌리기 */
import type { Box, Layer as Mark } from '../../../common/annotate/model'
import { fromDraft, unpack } from '../../file'
import { BASE_NAME, layerFrom } from '../../marks-file'
import { type Doc, docOf, insert, type Layer, layerOf, nameFor, nextId, pixels, tilesOf } from '../../model'
import { poseOf } from '../../pose'
import type { Desk } from '../desk'
import { Lift } from '../lift'
import { gridOf, make, render, Tile, tilesIn } from '../tiles'
import type { Page } from './page'
import { listed, tr } from '../../../../../../../shared/i18n'

type Bytes = Uint8Array<ArrayBuffer>
/** 넣을 그림이 더 크면 왼쪽 위에 맞춘다 */
const clamp = (v: number, min: number, max: number): number => Math.max(min, Math.min(Math.max(min, max), v))

/** name: 여러 파일을 함께 열 때 어느 것인지 알린다 */
export async function decode(bytes: Bytes, name?: string): Promise<ImageBitmap> {
  return createImageBitmap(new Blob([bytes])).catch(() => {
    throw new Error(name ? tr('‘{name}’을 열지 못했습니다. 파일이 깨졌거나 이 앱이 모르는 형식입니다.', { name }) : tr('그림을 열지 못했습니다. 파일이 깨졌거나 이 앱이 모르는 형식입니다.'))
  })
}
export class Files {
  /** 마지막으로 복사한 자리 */
  private copied: Box | null = null

  constructor(private desk: Desk, private page: Page) {}

  /** aside면 보던 그림을 바꾸지 않고 옆에 열어 둔다 */
  async open(name: string, bytes: Bytes, aside = false): Promise<number> {
    const { doc } = await this.based(bytes, name)
    return this.put(name, doc, bytes, aside)
  }
  private async based(bytes: Bytes, name?: string): Promise<{ doc: Doc<Tile> }> {
    const image = await decode(bytes, name)
    const { width, height } = image
    try {
      this.desk.check(width, height)
      return { doc: docOf(width, height, pixels(1, BASE_NAME, render(gridOf(width, height), (g) => g.drawImage(image, 0, 0)))) }
    } finally {
      image.close()
    }
  }
  private put(name: string, doc: Doc<Tile>, bytes: Bytes, aside = false): number {
    const s = this.desk.add(name, doc, undefined, undefined, aside)
    const [base] = doc.layers
    if (base?.kind === 'pixels') s.origin = { tiles: base.tiles, bytes }
    return s.id
  }
  /** 주석을 단 그림. 얹은 그림은 점으로 바꾼다 */
  async marked(name: string, bytes: Bytes, marks: readonly Mark[], unit: number): Promise<number> {
    const { doc: base } = await this.based(bytes)
    const { marks: pen } = this.desk
    await pen.ready()
    const over = marks.map((m, i): Layer<Tile> => {
      const l = layerFrom(m, i + 2, unit)
      if (m.kind !== 'picture') return l
      const { id, hidden, locked, opacity, blend } = l
      return { ...pixels<Tile>(id, l.name, render(gridOf(base.w, base.h), (g) => pen.draw(g, l))), hidden, locked, opacity, blend }
    })
    return this.put(name, { ...base, layers: [...base.layers, ...over], active: over.at(-1)?.id ?? 1 }, bytes)
  }
  /** 그림 편집에서 저장한 그림. 레이어를 읽지 못하면 null */
  async layered(name: string, layers: Bytes): Promise<number | null> {
    const doc = unpack(layers, (part) => new Tile(null, new Blob([part])))
    if (!doc) return null
    try {
      await this.ready(doc)
    } catch (e) {
      console.warn('레이어의 그림을 풀지 못했습니다', e)
      return null
    }
    return this.desk.add(name, doc).id
  }
  /** 꺼지기 전에 적어 둔 그림. 아직 저장하지 않은 것이다 */
  async resume(name: string, json: string, tiles: ReadonlyMap<number, Bytes>): Promise<number> {
    const made = new Map([...tiles].map(([n, part]) => [n, new Tile(null, new Blob([part]))]))
    const doc = fromDraft(json, (n) => made.get(n))
    await this.ready(doc)
    const s = this.desk.add(name, doc, tr('이어서 하기'), 'image')
    s.markChanged()
    this.desk.report()
    return s.id
  }
  private async ready(doc: Doc<Tile>): Promise<void> {
    this.desk.check(doc.w, doc.h, doc.layers.length)
    const work = this.desk.long(tr('여는 중'))
    try {
      const all = [...new Set(tilesOf(doc))]
      for (let i = 0; i < all.length; i += 16) {
        await Promise.all(all.slice(i, i + 16).map((t) => t.unpack()))
        await work.step(i / all.length)
      }
      if (doc.layers.some((l) => l.kind === 'mark')) await this.desk.marks.ready()
    } finally {
      work.end()
    }
  }
  /** fill이 null이면 비치는 그림 */
  create(name: string, w: number, h: number, fill: string | null): number {
    this.desk.check(w, h)
    const tiles = fill ? render(gridOf(w, h), (g) => {
      g.fillStyle = fill
      g.fillRect(0, 0, w, h)
    }) : new Map<number, Tile>()
    return this.desk.add(name, docOf(w, h, pixels(1, BASE_NAME, tiles)), tr('새 그림'), 'file-plus').id
  }
  /**
   * 연 그림에 새 레이어로 넣는다. at이 가운데다. 그림보다 크고 grow를 정하지 않았으면 넣지 않고 크기를 알린다
   */
  async layer(name: string, bytes: Bytes, at: { x: number; y: number }, grow?: boolean): Promise<{ w: number; h: number } | null> {
    const { desk } = this
    const image = await decode(bytes)
    const { width: w, height: h } = image
    try {
      const { doc } = desk
      const over = w > doc.w || h > doc.h
      if (over && grow === undefined) return { w, h }
      desk.halt()
      const [dw, dh] = grow ? [Math.max(doc.w, w), Math.max(doc.h, h)] : [doc.w, doc.h]
      desk.check(dw, dh, grow ? doc.layers.length + 1 : 1)
      const base = dw === doc.w && dh === doc.h ? doc : this.page.widened(dw, dh)
      // 여기서 복사한 것이면 있던 자리에 놓는다
      const spot = this.copied?.w === w && this.copied.h === h && this.copied.x + w <= dw && this.copied.y + h <= dh ? this.copied : null
      const x = spot?.x ?? clamp(Math.round(at.x - w / 2), 0, dw - w)
      const y = spot?.y ?? clamp(Math.round(at.y - h / 2), 0, dh - h)
      const grid = gridOf(dw, dh)
      const tiles = render(grid, (g) => g.drawImage(image, x, y), tilesIn(grid, { x, y, w, h }))
      desk.commit({ ...insert(base, pixels(nextId(base), nameFor(base, name), tiles)), sel: null }, tr('레이어로 넣기'), 'image')
      return null
    } finally {
      image.close()
    }
  }
  /** 고른 곳(없으면 레이어)만 PNG로. 가리기 아래의 레이어를 골랐어도 가린 자리는 비운다 */
  async piece(): Promise<Bytes> {
    const { desk } = this
    const doc = this.page.burnt(desk.doc)
    const l = doc.layers.find((x) => x.id === desk.doc.active)
    const lift = l && Lift.of(doc, this.page.dots(doc, l), false)
    if (!lift) throw new Error(tr('빈 레이어라 복사할 것이 없습니다.'))
    const { box } = lift
    const g = make(box.w, box.h)
    g.translate(-box.x, -box.y)
    lift.draw(g, poseOf(box), false, 'high')
    lift.free()
    this.copied = box
    return new Uint8Array(await (await g.canvas.convertToBlob({ type: 'image/png' })).arrayBuffer())
  }
  show(id: number): void {
    this.desk.show(id)
  }
  /** 이어 하기에 적던 것을 마친 뒤에 닫는다. 파일은 창이 지운다 */
  async close(id: number): Promise<void> {
    const s = this.desk.sessions.get(id)
    await this.hold(id)
    this.desk.close(id)
    // 닫은 그림을 끝낼 때 적지 못했다고 알리지 않게 한다
    if (s) this.desk.keeper.forget(s)
  }
  async hold(id: number): Promise<void> {
    const s = this.desk.sessions.get(id)
    if (s) await this.desk.keeper.hold(s)
  }
  release(id: number): void {
    const s = this.desk.sessions.get(id)
    if (s) this.desk.keeper.release(s)
  }
  /** 아직 저장하지 않은 그림으로 친다. 바로 이어 하기에 적는다 */
  touch(id: number): void {
    this.desk.sessions.get(id)?.markChanged()
    this.desk.report()
    this.desk.keeper.rest()
  }
  rename(id: number, name: string): void {
    const s = this.desk.sessions.get(id)
    if (s) s.name = name
    this.desk.report()
  }
  /** 파일로 내보냈다. 이어 하기 파일은 창이 지웠다 */
  saved(id: number): void {
    const s = this.desk.sessions.get(id)
    if (!s) return
    this.desk.keeper.forget(s)
    s.markSaved()
    this.desk.report()
  }
  async undo(): Promise<void> {
    await this.desk.go(this.desk.session.history.at - 1)
  }
  async redo(): Promise<void> {
    await this.desk.go(this.desk.session.history.at + 1)
  }
  async go(at: number): Promise<void> {
    await this.desk.go(at)
  }
  halt(): void {
    this.desk.halt()
  }
  /** 앱을 끄기 전에 이어 하기를 마저 적는다. 적지 못한 것이 있으면 까닭 */
  async finish(): Promise<string | null> {
    const lost = await this.desk.keeper.finish()
    return lost.length ? tr('그림 편집에서 고친 그림을 이어 하기 파일에 적지 못했습니다: {lost}', { lost: listed(lost) }) : null
  }
}
