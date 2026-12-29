/** 편집기에 핀을 잇는다. 부르기 전에는 아무 일도 하지 않으므로 핀을 쓰지 않는 기록은 느려지지 않는다 */
import type { Node as PMNode } from '@tiptap/pm/model'
import { ReplaceStep } from '@tiptap/pm/transform'
import type { Transaction } from '@tiptap/pm/state'
import type { Laid, Lines, LineTrack, Pin, Spot, TrackEvents } from '../../lib/line-track'
import { type Row, rowAt, rowsIn, Where } from './engine/where'
import { type Change, type Page, Pins } from './pins'
import type { Rich } from './rich'

export abstract class Track implements LineTrack {
  protected pins: Pins | null = null
  constructor(readonly root: HTMLElement, private readonly saved: () => boolean) {}

  protected abstract page(): Page
  protected abstract content(): string
  /** 글이 바뀔 때마다 알린다 */
  protected abstract listen(f: (c: Change) => void): () => void
  /** 줄의 화면 높이. 보이지 않으면 null */
  protected abstract rect(r: Row): Omit<Spot, 'key' | 'last'> | null
  /** 접혀서 보이지 않는 줄이면 보이는 머리의 높이 */
  protected abstract near(pos: number): number | null

  start(on: TrackEvents): () => void {
    const pins = new Pins(this.page(), this.content(), this.saved(), on)
    this.pins = pins
    const off = this.listen((c) => pins.changed(c))
    return () => {
      off()
      if (this.pins === pins) this.pins = null
    }
  }
  // ── 저장하는 쪽이 부른다 ──
  /** 본문을 통째로 바꿨다 */
  loaded = (text: string): void => this.pins?.load(this.page(), text)
  /** 저장하려고 본문을 읽었다 */
  taken = (text: string): void => this.pins?.take(text)
  /** 그 본문을 저장했다 */
  stored = (text: string): void => this.pins?.store(text)

  // ── 붙이는 쪽이 부른다 ──
  lay = (body: number, pins: readonly Laid[]): boolean => this.pins?.lay(body, pins) ?? false
  pin = (p: Pin): boolean => this.pins?.pin(p) ?? false
  now = (): Lines | null => this.pins?.now() ?? null
  text = (key: string): string | null => this.pins?.rowOf(key)?.text ?? null
  top(key: string): number | null {
    const row = this.pins?.rowOf(key)
    return row ? (this.rect(row)?.top ?? this.near(row.from)) : null
  }
  spots(top: number, bottom: number): Spot[] {
    const { pins } = this
    if (!pins) return []
    const all = pins.sorted()
    // 줄은 위에서 아래로 놓이므로 보이는 첫 핀을 반씩 좁혀 찾는다. 모두 재면 시각이 많은 기록에서 느리다
    const high = (i: number, edge: 'top' | 'end'): number => {
      const row = pins.rowAt(all[i]!.pos!)
      return (row && this.rect(row)?.[edge]) ?? this.near(all[i]!.pos!) ?? 0
    }
    let [lo, hi] = [0, all.length]
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (high(mid, 'end') < top) lo = mid + 1
      else hi = mid
    }
    let to = lo
    while (to < all.length && high(to, 'top') <= bottom) to++
    // 이른 핀이 먼저 자리를 갖는다
    const here = new Map(pins.shown(all.slice(lo, to).sort((a, b) => a.at - b.at)))
    const last = pins.lastRow
    const out: Spot[] = []
    for (const { key } of all.slice(lo, to)) {
      const row = here.get(key) === null ? null : pins.rowAt(here.get(key)!)
      const r = row && this.rect(row)
      if (r) out.push({ key, ...r, last: row.from === last })
    }
    return out
  }
}

class RichPage implements Page {
  private spot: Where | null = null
  constructor(private readonly doc: PMNode, private readonly where: (doc: PMNode) => Where) {}
  rowAt = (pos: number): Row | null => rowAt(this.doc, pos)
  rowsIn = (from: number, to: number): Row[] => rowsIn(this.doc, from, to)
  count(text: string): number {
    let n = 0
    this.doc.descendants((block, pos) => {
      if (n > 1) return false
      if (!block.isTextblock) return true
      // 줄을 나누기 전에 글이 들어 있는지부터 본다
      if (block.content.size >= text.length) n += rowsIn(this.doc, pos + 1, pos + 1 + block.content.size).filter((r) => r.text === text).length
      return false
    })
    return n
  }
  block(pos: number): { id: object; at: number } | null {
    const $p = this.doc.resolve(pos)
    return $p.parent.isTextblock ? { id: $p.parent, at: $p.start() } : null
  }
  lineOf = (pos: number): number | null => (this.spot ??= this.where(this.doc)).lineOf(pos)
  posOf = (line: number): number | null => (this.spot ??= this.where(this.doc)).posOf(line)
}
const hasText = (n: PMNode): boolean => n.textContent.trim() !== ''
/** 거래 하나를 바뀐 것으로 옮긴다 */
export function changeOf(tr: Transaction, where: (doc: PMNode) => Where): Change {
  const gone: [number, number][] = []
  const came: { from: number; to: number; text: boolean }[] = []
  tr.mapping.maps.forEach((m, i) => {
    const step = tr.steps[i]
    let text = false
    if (step instanceof ReplaceStep) step.slice.content.forEach((n) => { text ||= hasText(n) })
    const [back, on] = [tr.mapping.slice(0, i).invert(), tr.mapping.slice(i + 1)]
    m.forEach((from, to, start, end) => {
      if (to > from) gone.push([back.map(from, 1), back.map(to, -1)])
      if (end > start) came.push({ from: on.map(start, -1), to: on.map(end, 1), text })
    })
  })
  return { before: new RichPage(tr.before, where), after: new RichPage(tr.doc, where), map: (pos, side) => tr.mapping.map(pos, side), gone, came, back: !!tr.getMeta('history$') }
}
export class RichTrack extends Track {
  private readonly where = (doc: PMNode): Where => new Where(doc, this.rich.layout(doc))
  constructor(private readonly rich: Rich, root: HTMLElement, saved: () => boolean) {
    super(root, saved)
  }
  protected page = (): Page => new RichPage(this.rich.view.state.doc, this.where)
  protected content = (): string => this.rich.markdown()
  protected listen(f: (c: Change) => void): () => void {
    const on = ({ transaction, appendedTransactions }: { transaction: Transaction; appendedTransactions?: Transaction[] }): void => {
      for (const tr of [transaction, ...(appendedTransactions ?? [])]) if (tr.docChanged) f(changeOf(tr, this.where))
    }
    this.rich.editor.on('transaction', on)
    return () => void this.rich.editor.off('transaction', on)
  }
  protected rect(r: Row): Omit<Spot, 'key' | 'last'> | null {
    const { view } = this.rich
    const a = view.coordsAtPos(r.from, 1)
    if (a.bottom <= a.top) return null
    return { top: a.top, bottom: a.bottom, end: Math.max(a.bottom, view.coordsAtPos(r.to, -1).bottom) }
  }
  protected near(pos: number): number | null {
    const { view } = this.rich
    const $p = view.state.doc.resolve(pos)
    for (let d = $p.depth; d > 0; d--) {
      const el = view.nodeDOM($p.before(d))
      const r = el instanceof HTMLElement ? el.getBoundingClientRect() : null
      if (r?.height) return r.top
    }
    return null
  }
}
