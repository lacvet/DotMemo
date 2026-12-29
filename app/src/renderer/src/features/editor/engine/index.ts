/** 원문 보존 엔진의 공개 표면 */
import type { Node as PMNode, Schema } from '@tiptap/pm/model'
import { Builder, type Body, type Sources } from './build'
import type { InlineContext } from './inline'
import { dominantEol, splitLines } from './lines'
import type { Layout, Parsed } from './where'
import { Writer } from './write'

export { CALLOUTS } from './build'

export class MarkdownDoc {
  readonly sources: Sources = new Map()
  readonly doc: PMNode
  readonly eol: string
  private readonly body: Body
  private readonly writer: Writer
  /** 줄을 세려고 다시 읽은 그릇 */
  private readonly parsed = new WeakMap<PMNode, Parsed>()

  constructor(private readonly schema: Schema, readonly source: string) {
    const lines = splitLines(source)
    const refs = new Map<string, string>()
    for (const l of lines) {
      const m = /^ {0,3}\[(?!\^)([^\]]+)\]:[ \t]*<?([^\s>]+)/.exec(l.t)
      if (m && !refs.has(m[1]!.trim().toLowerCase())) refs.set(m[1]!.trim().toLowerCase(), m[2]!)
    }
    const ctx: InlineContext = { schema, refs }
    this.eol = dominantEol(source)
    const { nodes, body } = new Builder(ctx, this.sources).body(lines, { root: true, start: true })
    this.body = body
    this.doc = schema.nodes['doc']!.create(null, nodes.length ? nodes : [schema.nodes['paragraph']!.create()])
    this.writer = new Writer(ctx, this.sources, this.eol)
  }
  serialize(doc: PMNode): string {
    return this.writer.document(doc, this.body)
  }
  /** 노드 하나 또는 조각을 Markdown으로 (복사용) */
  fragment(nodes: readonly PMNode[]): string {
    return this.writer.loose(nodes)
  }
  /** 최상위 블록의 현재 줄 번호 */
  lineOf(doc: PMNode, index: number): number {
    return this.writer.lineOf(doc, this.body, index)
  }
  /** 이 문서를 저장하면 어떤 모습인지. 자리와 줄 번호를 서로 바꿀 때 쓴다(where.ts) */
  layout(doc: PMNode): Layout {
    const parse = (n: PMNode, raw: string): Parsed => {
      const had = this.parsed.get(n)
      if (had) return had
      const { doc: tree, sources } = new MarkdownDoc(this.schema, raw)
      this.parsed.set(n, { doc: tree, sources })
      return { doc: tree, sources }
    }
    return { ...this.writer.layout(doc, this.body), sources: this.sources, parse }
  }
}
/** Markdown 조각 → 블록 노드 (붙여넣기, 삽입) */
export function parseMarkdown(schema: Schema, md: string): PMNode[] {
  const { nodes } = new Builder({ schema }, null).body(splitLines(md), { root: false, start: true })
  return nodes
}
