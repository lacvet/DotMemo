/**
 * 화면의 자리와 저장한 본문의 줄 번호를 서로 바꾼다. 저장할 때 블록마다 쓴 글을 알고 있으므로 본문 전체를 다시 읽지 않는다.
 * 고친 그릇(목록, 인용, 표) 하나만 다시 읽어 안쪽 줄을 센다. 확실하지 않으면 null을 준다.
 */
import type { Node as PMNode } from '@tiptap/pm/model'
import type { Source, Sources } from './build'

/** 한 줄로 보이는 글. 문단 안에서 줄을 바꾸면 여러 줄이다 */
export interface Row {
  from: number
  to: number
  text: string
}
const NEWLINE = /\r\n|\n|\r/g
const newlines = (t: string): number => t.match(NEWLINE)?.length ?? 0
/** 줄바꿈을 글자로 적는 곳. 본문에서는 한 줄이다 */
const ONE_LINE = new Set(['heading', 'detailsSummary'])
const CELLS = new Set(['tableCell', 'tableHeader'])

/** 글 블록 안의 줄들. at: 블록 안쪽의 첫 자리 */
export function rowsOf(block: PMNode, at: number, inCell = false): Row[] {
  const rows: Row[] = []
  let [from, text] = [at, '']
  const cut = (to: number, next: number): void => {
    rows.push({ from, to, text })
    ;[from, text] = [next, '']
  }
  const flat = inCell || ONE_LINE.has(block.type.name)
  block.forEach((n, offset) => {
    const pos = at + offset
    if (n.type.name === 'hardBreak') {
      const raw = n.attrs['raw'] as string | null
      if (flat || (raw !== null && !/[\r\n]/.test(raw))) text += ' '
      else cut(pos, pos + 1)
    } else if (!n.isText) text += '\ufffc'
    else {
      const parts = n.text!.split('\n')
      let p = pos
      parts.forEach((t, i) => {
        if (i) cut(p - 1, p)
        text += t
        p += t.length + 1
      })
    }
  })
  cut(at + block.content.size, 0)
  return rows
}
/** 이 자리가 든 줄. 글이 없는 곳이면 null */
export function rowAt(doc: PMNode, pos: number): Row | null {
  if (pos < 0 || pos > doc.content.size) return null
  const $p = doc.resolve(pos)
  if (!$p.parent.isTextblock) return null
  const rows = rowsOf($p.parent, $p.start(), inCell($p.depth > 0 ? $p.node(-1) : null))
  return rows.findLast((r) => r.from <= pos) ?? null
}
const inCell = (parent: PMNode | null): boolean => !!parent && CELLS.has(parent.type.name)
/** from에서 to까지에 걸친 줄들 */
export function rowsIn(doc: PMNode, from: number, to: number): Row[] {
  const out: Row[] = []
  doc.nodesBetween(Math.max(0, from), Math.min(doc.content.size, to), (n, pos, parent) => {
    if (!n.isTextblock) return true
    for (const r of rowsOf(n, pos + 1, inCell(parent))) if (r.to >= from && r.from <= to) out.push(r)
    return false
  })
  return out
}

/** 다시 읽은 그릇 하나 */
export interface Parsed {
  doc: PMNode
  sources: Sources
}
/** 문서를 저장한 모습 */
export interface Layout {
  text: string
  /** 최상위 블록마다 text의 몇째 글자에서 시작하는지 */
  starts: readonly number[]
  sources: Sources
  /** 그릇 하나의 글을 다시 읽는다 */
  parse(n: PMNode, text: string): Parsed
}
export class Where {
  /** 최상위 블록의 첫 줄. 저장하지 않은 블록이면 -1 */
  private readonly heads: number[] = []
  private readonly text: string
  private readonly starts: readonly number[]
  private readonly sources: Sources
  private readonly parse: Layout['parse']

  constructor(private readonly doc: PMNode, { text, starts, sources, parse }: Layout) {
    ;[this.text, this.starts, this.sources, this.parse] = [text, starts, sources, parse]
    let line = 0
    let last = 0
    /** 글 뒤의 빈 문단은 앞 블록의 개행 앞에서 센 자리로 온다 */
    let slip = 0
    let blank = false
    starts.forEach((start, i) => {
      const n = doc.child(i)
      const empty = n.type.name === 'paragraph' && !n.content.size
      if (!empty) slip = 0
      else if (!blank) slip = start && !/[\r\n]/.test(text[start - 1]!) ? (/^(?:\r\n|\n|\r)/.exec(text.slice(start, start + 2))?.[0].length ?? 0) : 0
      blank = empty
      const at = start + slip
      // 편집기가 끝에 붙인 빈 문단은 저장하지 않는다
      if (i && at <= last) return void this.heads.push(-1)
      line += newlines(text.slice(last, at))
      last = at
      this.heads.push(line)
    })
  }
  private raw(i: number): string {
    const next = this.starts.find((at, k) => k > i && at > this.starts[i]!)
    return this.text.slice(this.starts[i], next)
  }
  /** 이 블록의 원문을 아는 나무와 첫 줄의 번호 */
  private tree(i: number): { node: PMNode; sources: Sources; base: number } | null {
    const n = this.doc.child(i)
    const own = this.sources.get(n.attrs['sid'] as number)
    if (own?.node === n) return { node: n, sources: this.sources, base: own.line }
    if (n.isTextblock) return { node: n, sources: this.sources, base: 0 }
    const { doc, sources } = this.parse(n, this.raw(i))
    const node = doc.firstChild
    return node?.type === n.type ? { node, sources, base: 0 } : null
  }
  /** 그릇의 자식이 시작하는 줄(그릇의 나무에서 센 것) */
  private static lineOf(child: PMNode, parent: number, sources: Sources): number {
    if (child.type.name === 'detailsSummary') return parent + 1
    const s = CELLS.has(child.type.name) ? undefined : sources.get(child.attrs['sid'] as number)
    if (s) return s.line
    return child.isTextblock || !child.firstChild || child.type.name === 'tableRow' || CELLS.has(child.type.name) ? parent : Where.lineOf(child.firstChild, parent, sources)
  }
  /** 글 블록의 첫 줄이 몇 줄 아래에서 시작하는지. 코드 블록은 앞에 울타리가 있다 */
  private static skip(n: PMNode, text: string, src: Source | undefined): number {
    if (n.type.name !== 'codeBlock') return 0
    return src?.block?.k === 'code' ? +(src.block.fence !== null) : +/^ {0,3}(?:`{3}|~{3})/.test(text)
  }
  /** 이 자리의 줄 번호 */
  lineOf(pos: number): number | null {
    const $p = this.doc.resolve(pos)
    if (!$p.parent.isTextblock) return null
    const i = $p.index(0)
    const head = this.heads[i]!
    const tree = head < 0 ? null : this.tree(i)
    if (!tree) return null
    let { node } = tree
    let line = tree.base
    for (let d = 1; d < $p.depth; d++) {
      const child = $p.index(d) < node.childCount ? node.child($p.index(d)) : null
      if (child?.type !== $p.node(d + 1).type) return null
      line = Where.lineOf(child, line, tree.sources)
      node = child
    }
    const cell = inCell($p.depth > 1 ? $p.node(-1) : null)
    const rows = rowsOf($p.parent, $p.start(), cell)
    if (!same(node, $p.parent, rows, cell)) return null
    const own = tree.sources.get(node.attrs['sid'] as number)
    return head + line - tree.base + Where.skip(node, $p.depth === 1 ? this.raw(i) : '', own) + rows.findLastIndex((r) => r.from <= pos)
  }
  /** 이 줄이 시작하는 자리 */
  posOf(line: number): number | null {
    const i = this.heads.findLastIndex((at) => at >= 0 && at <= line)
    const tree = i < 0 ? null : this.tree(i)
    if (!tree) return null
    const rel = line - this.heads[i]! + tree.base
    let [node, to] = [tree.node, this.doc.child(i)]
    let at = tree.base
    let pos = 1
    for (let k = 0; k < i; k++) pos += this.doc.child(k).nodeSize
    let cell = false
    while (!to.isTextblock) {
      let [pick, start, offset] = [-1, at, 0]
      let into = 0
      for (let k = 0; k < Math.min(to.childCount, node.childCount); k++) {
        const own = Where.lineOf(node.child(k), at, tree.sources)
        // 표의 칸이나 '- [ ] > 인용'처럼 한 줄에 여럿이면 글이 있는 첫 블록에 둔다
        if (own <= rel && (pick < 0 || own > start || (own === start && !to.child(pick).textContent.trim()))) [pick, start, into] = [k, own, offset]
        offset += to.child(k).nodeSize
      }
      if (pick < 0 || node.child(pick).type !== to.child(pick).type) return null
      ;[node, to] = [node.child(pick), to.child(pick)]
      cell = CELLS.has(to.type.name)
      at = start
      pos += into + 1
    }
    const rows = rowsOf(to, pos, cell)
    if (!same(node, to, rows, cell)) return null
    const row = rel - at - Where.skip(node, to === this.doc.child(i) ? this.raw(i) : '', tree.sources.get(node.attrs['sid'] as number))
    // 블록 사이의 빈 줄이거나 코드의 울타리다
    return rows[row]?.from ?? null
  }
}
/** 다시 읽은 블록이 화면의 블록과 같은지. 줄바꿈으로 시작하는 항목처럼 본문에 그대로 적을 수 없는 글이면 줄의 수가 다르다 */
const same = (read: PMNode, now: PMNode, rows: readonly Row[], cell: boolean): boolean => read === now || (read.textContent === now.textContent && rowsOf(read, 0, cell).length === rows.length)
