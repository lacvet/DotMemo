/**
 * 원문 보존 문서. 불러온 Markdown을 편집 노드로 바꾸면서 노드마다 원문 조각을 기억하고,
 * 저장할 때 처음과 달라진 노드만 다시 쓴다. 최상위 블록뿐 아니라 목록 항목과 표 칸도 같은 방식이다.
 */
import type { Node as PMNode, Schema } from '@tiptap/pm/model'
import { parseBlocks, type Block, type Item } from './blocks'
import { parseInline, type InlineContext } from './inline'
import { isBlank, joinLines, rawOf, type Line } from './lines'
import { type Msg, trLater } from '../../../../../shared/i18n'

/** 불러온 노드 하나의 원문 */
export interface Source {
  node: PMNode | null
  /** 앞의 빈 줄 */
  lead: string
  raw: string
  eol: string
  /** 원문의 첫 줄 번호 */
  line: number
  block?: Block
  item?: Item
  /** 콜아웃 머리글 줄 */
  header?: string
  body?: Body
  /** 표 구분 행 */
  delim?: string
}
/** 블록을 담는 그릇의 원래 구성 */
export interface Body {
  ids: number[]
  tail: string
}
export type Sources = Map<number, Source>

export const CALLOUTS: Record<string, { emoji: string; label: Msg }> = {
  NOTE: { emoji: '📝', label: trLater('메모') },
  TIP: { emoji: '💡', label: trLater('팁') },
  INFO: { emoji: 'ℹ️', label: trLater('정보') },
  SUCCESS: { emoji: '✅', label: trLater('성공') },
  WARNING: { emoji: '⚠️', label: trLater('주의') },
  IMPORTANT: { emoji: '❗', label: trLater('중요') },
  CAUTION: { emoji: '🔴', label: trLater('경고') },
  DANGER: { emoji: '🚨', label: trLater('위험') }
}
const EMOJI_HEAD = /^(\S+) \*\*([A-Z]+)\*\*[ \t]*$/u
const BRACKET_HEAD = /^\[!([A-Za-z][\w-]*)\]([+-]?)[ \t]*(.*?)[ \t]*$/

export class Builder {
  private seq = 0
  constructor(
    readonly ctx: InlineContext,
    readonly sources: Sources | null
  ) {}
  private get n(): Schema['nodes'] {
    return this.ctx.schema.nodes
  }
  /** 원문 정보를 기록하고 sid를 돌려준다. 검증용 분석(sources 없음)에서는 0 */
  private add(s: Omit<Source, 'node'>): number {
    if (!this.sources) return 0
    this.sources.set(++this.seq, { node: null, ...s })
    return this.seq
  }
  private keep(node: PMNode): PMNode {
    const s = this.sources?.get(node.attrs['sid'] as number)
    if (s) s.node = node
    return node
  }

  /**
   * 줄 묶음을 블록 노드로 바꾼다. 블록 사이 빈 줄이 n개면 마지막 하나는 구분선이고 나머지는 빈 문단으로 보인다.
   * start: 그릇의 맨 앞이라 구분용 빈 줄이 필요 없다. from: 첫 줄의 원문 줄 번호.
   */
  body(lines: readonly Line[], o: { root?: boolean; start?: boolean; from?: number } = {}): { nodes: PMNode[]; body: Body } {
    const nodes: PMNode[] = []
    const ids: number[] = []
    const from = o.from ?? 0
    let at = 0
    const push = (node: PMNode): void => {
      nodes.push(this.keep(node))
      ids.push(node.attrs['sid'] as number)
    }
    for (const b of parseBlocks(lines, o.root)) {
      const lead = at === 0 && o.start ? b.s : Math.max(at, b.s - 1)
      for (let i = at; i < lead; i++) push(this.n['paragraph']!.create({ sid: this.add({ lead: '', raw: lines[i]!.t, eol: lines[i]!.e, line: from + i }) }))
      push(this.block(b, lines, joinLines(lines.slice(lead, b.s)), from))
      at = b.e
    }
    return { nodes, body: { ids, tail: joinLines(lines.slice(at)) } }
  }

  private block(b: Block, lines: readonly Line[], lead: string, from: number): PMNode {
    const own = lines.slice(b.s, b.e)
    const meta = { lead, raw: rawOf(own), eol: own.at(-1)!.e, line: from + b.s, block: b }
    const n = this.n
    const inline = (t: string): PMNode[] => parseInline(t, this.ctx)
    const code = (inner: readonly Line[]): PMNode[] => {
      const t = inner.map((l) => l.t).join('\n')
      return t ? [this.ctx.schema.text(t)] : []
    }
    switch (b.k) {
      case 'para': return n['paragraph']!.create({ sid: this.add(meta) }, inline(meta.raw))
      case 'heading': return n['heading']!.create({ sid: this.add(meta), level: b.level }, inline(b.text))
      case 'hr': return n['horizontalRule']!.create({ sid: this.add(meta) })
      case 'code': return n['codeBlock']!.create({ sid: this.add(meta), info: b.info }, code(b.inner))
      case 'math': return n['mathBlock']!.create({ sid: this.add(meta), tex: b.tex, oneline: b.oneline })
      case 'raw': return n['rawBlock']!.create({ sid: this.add(meta), kind: b.kind }, code(own))
      case 'footnote': {
        const inner = parseBlocks(b.inner)
        if (inner.length > 1 || (inner.length === 1 && inner[0]!.k !== 'para')) return n['rawBlock']!.create({ sid: this.add(meta), kind: 'footnote' }, code(own))
        return n['footnoteDef']!.create({ sid: this.add(meta), label: b.label }, inline(rawOf(b.inner)))
      }
      case 'quote': return this.quote(b, meta)
      case 'details': {
        const { nodes, body } = this.body(b.inner, { from: meta.line + 2 })
        const sid = this.add({ ...meta, body })
        return n['details']!.create({ sid, open: b.open }, [n['detailsSummary']!.create(null, inline(b.summary)), n['detailsContent']!.create(null, this.fill(nodes))])
      }
      case 'list': {
        const items = b.items.map((it, i) => this.item(it, lines, i ? joinLines(lines.slice(b.items[i - 1]!.e, it.s)) : '', from))
        const sid = this.add({ ...meta, body: { ids: items.map((x) => x.attrs['sid'] as number), tail: '' } })
        return n[b.ordered ? 'orderedList' : 'bulletList']!.create({ sid, marker: b.marker, ...(b.ordered ? { start: b.start } : {}) }, items)
      }
      case 'table': {
        const cols = Math.max(b.aligns.length, ...b.rows.map((r) => r.cells.length))
        const rows = b.rows.map((r, ri) => {
          const line = lines[r.line]!
          const type = n[ri ? 'tableCell' : 'tableHeader']!
          const cells = Array.from({ length: cols }, (_, ci) => {
            const raw = r.cells[ci]
            const sid = raw === undefined ? 0 : this.add({ lead: '', raw, eol: '', line: 0 })
            return this.keep(type.create({ sid, align: b.aligns[ci] ?? null }, n['paragraph']!.create(null, parseInline((raw ?? '').trim().replace(/\\\|/g, '|'), { ...this.ctx, cell: true }))))
          })
          return this.keep(n['tableRow']!.create({ sid: this.add({ lead: r.head, raw: line.t, eol: line.e, line: from + r.line, delim: r.tail, body: { ids: cells.map((c) => c.attrs['sid'] as number), tail: '' } }) }, cells))
        })
        const d = lines[b.s + 1]!
        return n['table']!.create({ sid: this.add({ ...meta, delim: d.t + d.e, body: { ids: rows.map((r) => r.attrs['sid'] as number), tail: '' } }) }, rows)
      }
    }
  }
  private fill(nodes: PMNode[]): PMNode[] {
    return nodes.length ? nodes : [this.n['paragraph']!.create()]
  }
  private quote(b: Block & { k: 'quote' }, meta: Omit<Source, 'node'>): PMNode {
    const first = b.inner[0]!.t
    const e = EMOJI_HEAD.exec(first)
    const c = e && CALLOUTS[e[2]!] ? { kind: e[2]!, syntax: 'emoji', title: '', fold: '' } : null
    const m = c ? null : BRACKET_HEAD.exec(first)
    const attrs = c ?? (m ? { kind: m[1]!.toUpperCase(), syntax: 'bracket', title: m[3]!, fold: m[2]! } : null)
    if (!attrs) {
      const { nodes, body } = this.body(b.inner, { start: true, from: meta.line })
      return this.n['blockquote']!.create({ sid: this.add({ ...meta, body }) }, this.fill(nodes))
    }
    const { nodes, body } = this.body(b.inner.slice(1), { from: meta.line + 1 })
    return this.n['callout']!.create({ sid: this.add({ ...meta, body, header: first }), ...attrs }, this.fill(nodes))
  }
  private item(it: Item, lines: readonly Line[], lead: string, from: number): PMNode {
    // 표식만 있는 첫 줄은 내용이 아니다
    const skip = +isBlank(it.inner[0]!.t)
    const { nodes, body } = this.body(it.inner.slice(skip), { start: true, from: from + it.s + skip })
    if (nodes[0]?.type.name !== 'paragraph') nodes.unshift(this.n['paragraph']!.create())
    const own = lines.slice(it.s, it.e)
    return this.keep(this.n['listItem']!.create({ sid: this.add({ lead, raw: rawOf(own), eol: own.at(-1)!.e, line: from + it.s, item: it, body }), checked: it.box }, nodes))
  }
}
