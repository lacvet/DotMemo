/** 원문 편집기에 핀을 잇는다. 원문에서는 한 줄이 그대로 한 줄이다 */
import type { Text } from '@codemirror/state'
import type { ViewUpdate } from '@codemirror/view'
import { bare } from '../../../../shared/line-pairs'
import type { Spot } from '../../lib/line-track'
import type { Row } from './engine/where'
import type { Change, Page } from './pins'
import type { Source } from './source'
import { Track } from './track'

class SourcePage implements Page {
  constructor(private readonly doc: Text) {}
  private row(n: number): Row {
    const { from, to, text } = this.doc.line(n)
    return { from, to, text: bare(text) }
  }
  private at = (pos: number): number => this.doc.lineAt(Math.max(0, Math.min(this.doc.length, pos))).number
  rowAt = (pos: number): Row | null => (pos > this.doc.length ? null : this.row(this.at(pos)))
  rowsIn(from: number, to: number): Row[] {
    const first = this.at(from)
    return Array.from({ length: this.at(to) - first + 1 }, (_, i) => this.row(first + i))
  }
  count(text: string): number {
    let n = 0
    for (const line of this.doc.iterLines()) if (bare(line) === text && ++n > 1) break
    return n
  }
  block = (): null => null
  lineOf = (pos: number): number => this.at(pos) - 1
  posOf = (line: number): number | null => (line < this.doc.lines ? this.doc.line(line + 1).from : null)
}
export function changeOf({ changes, startState, state, transactions }: Pick<ViewUpdate, 'changes' | 'startState' | 'state' | 'transactions'>): Change {
  const gone: [number, number][] = []
  const came: { from: number; to: number; text: boolean }[] = []
  changes.iterChanges((fa, ta, from, to, put) => {
    if (ta > fa) gone.push([fa, ta])
    if (to > from) came.push({ from, to, text: put.toString().split('\n').some((l) => bare(l) !== '') })
  })
  return {
    before: new SourcePage(startState.doc), after: new SourcePage(state.doc), map: (pos, side) => changes.mapPos(pos, side), gone, came,
    back: transactions.some((t) => t.isUserEvent('undo') || t.isUserEvent('redo'))
  }
}
export class SourceTrack extends Track {
  constructor(private readonly source: Source, root: HTMLElement, saved: () => boolean) {
    super(root, saved)
  }
  protected page = (): Page => new SourcePage(this.source.view.state.doc)
  protected content = (): string => this.source.text()
  protected listen(f: (c: Change) => void): () => void {
    this.source.onEdit = (u) => f(changeOf(u))
    return () => { this.source.onEdit = null }
  }
  protected rect(r: Row): Omit<Spot, 'key' | 'last'> {
    const { view } = this.source
    const b = view.lineBlockAt(r.from)
    const top = view.documentTop + b.top
    return { top, bottom: top + view.defaultLineHeight, end: top + b.height }
  }
  protected near = (): null => null
}
