/** 연 그림 하나: 되돌리기 목록과 합친 타일 */
import { amend, begin, commit, current, type Doc, goTo, type History, type Tiles, tilesOf } from '../model'
import { Compositor, type Source } from './compose'
import type { DocState, SelState } from './state'
import { type Mask, outline } from '../vendor/selection-mask'
import { boxOf } from './mask'
import type { Tile } from './tiles'

const isAway = (s: { doc: Doc<Tile> }): boolean => tilesOf(s.doc).some((t) => !t.ready && !t.packed)
const lines = new WeakMap<Mask, SelState>()
export function selOf(m: Mask | null): SelState | null {
  if (!m) return null
  let s = lines.get(m)
  if (!s) lines.set(m, (s = { box: boxOf(m), lines: Int32Array.from(outline(m)) }))
  return s
}
export class Session {
  history: History<Tile>
  readonly comp: Compositor
  /** 마지막으로 저장한 때 */
  private saved: number
  /** 연 그림의 파일. 바탕이 그대로면 저장할 때 다시 줄이지 않는다 */
  origin: { tiles: Tiles<Tile>; bytes: Uint8Array<ArrayBuffer> } | null = null
  /** 되돌리는 중인 문서. 타일을 푸는 동안 버리지 않게 한다 */
  private coming: Doc<Tile> | null = null

  constructor(readonly id: number, public name: string, doc: Doc<Tile>, gpu: boolean, source: Source, label?: string, icon?: string) {
    this.history = begin(doc, label, icon)
    this.comp = new Compositor(doc, gpu, source)
    this.saved = this.step.id
  }
  get doc(): Doc<Tile> {
    return current(this.history)
  }
  get changed(): boolean {
    return this.step.id !== this.saved
  }
  private get step(): History<Tile>['steps'][number] {
    return this.history.steps[this.history.at]!
  }
  /** 저장한 때. 저장하는 사이에 더 고쳤으면 at은 그 앞의 것이다 */
  markSaved(at = this.step.id): void {
    this.saved = at
    this.dropAway()
  }
  /** 이어서 하는 그림은 아직 저장하지 않은 것이다 */
  markChanged(): void {
    this.saved = 0
  }
  get at(): number {
    return this.step.id
  }
  /** 되돌리기 목록에 파일에만 둔 타일이 있다 */
  get away(): boolean {
    return this.history.steps.some(isAway)
  }
  /** 이어 하기 파일을 지우면 읽지 못할 때로는 되돌아갈 수 없다 */
  private dropAway(): void {
    const { steps, at } = this.history
    const from = 1 + steps.slice(0, at).findLastIndex(isAway)
    const to = steps.findIndex((s, i) => i > at && isAway(s))
    this.history = { steps: steps.slice(from, to < 0 ? undefined : to), at: at - from }
  }
  /** 이 문서에서 새로 시작한다. 앞의 모습은 되돌리기 목록에도 남지 않는다 */
  restart(doc: Doc<Tile>, label: string, icon: string): void {
    this.history = commit({ steps: this.history.steps, at: this.history.at }, doc, label, icon, 1)
    this.saved = this.step.id
    this.comp.live = null
    this.comp.set(doc)
  }
  /** same에 적은 타일은 화면에 이미 새 모습으로 합쳐져 있다 */
  commit(doc: Doc<Tile>, label: string, icon: string, same: Iterable<number> = []): void {
    this.history = commit(this.history, doc, label, icon)
    this.comp.settle(doc, same)
  }
  amend(doc: Doc<Tile>): void {
    this.history = amend(this.history, doc)
    this.comp.set(doc)
  }
  async go(at: number): Promise<boolean> {
    const next = goTo(this.history, at)
    if (next === this.history) return false
    this.coming = current(next)
    try {
      await Promise.all(tilesOf(this.coming).map((t) => t.unpack()))
      this.history = next
      this.comp.live = null
      this.comp.set(this.doc)
    } finally {
      this.coming = null
    }
    return true
  }
  hot(): Tile[] {
    return [...tilesOf(this.doc), ...(this.coming ? tilesOf(this.coming) : [])]
  }
  cold(): Tile[] {
    return this.history.steps.flatMap((s) => tilesOf(s.doc))
  }
  close(): void {
    this.comp.clear()
  }
  state(): DocState {
    const { doc, history } = this
    return {
      file: this.id, w: doc.w, h: doc.h, active: doc.active, sel: selOf(doc.sel), at: history.at,
      layers: doc.layers.map((l) => ({
        id: l.id, name: l.name, kind: l.kind, hidden: l.hidden, locked: l.locked, opacity: l.opacity, blend: l.blend,
        ...(l.kind === 'mark' && { mark: l.mark, unit: l.unit, turn: l.turn })
      })),
      steps: history.steps.map(({ id, label, icon }) => ({ id, label, icon }))
    }
  }
}
