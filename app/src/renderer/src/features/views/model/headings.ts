/** 마인드맵용 제목 구조 */
import { plainInline } from '../../../../../shared/text'

export interface HeadingNode {
  id: string
  level: number
  text: string
  children: HeadingNode[]
}
export function parseHeadings(markdown: string): { level: number; text: string }[] {
  const out: { level: number; text: string }[] = []
  let fence = ''
  for (const raw of markdown.split(/\r?\n/)) {
    const f = /^ {0,3}(`{3,}|~{3,})/.exec(raw)?.[1]
    if (f) {
      if (!fence) fence = f
      else if (f[0] === fence[0] && f.length >= fence.length) fence = ''
      continue
    }
    const m = fence ? null : /^ {0,3}(#{1,6})[ \t]+(.+?)[ \t]*#*[ \t]*$/.exec(raw)
    if (m) out.push({ level: m[1]!.length, text: plainInline(m[2]!) || m[2]! })
  }
  return out
}
/** 단계가 건너뛰어도(# 다음 ###) 바로 위 제목의 자식으로 둔다 */
export function headingTree(items: readonly { id?: string; level: number; text: string }[]): HeadingNode[] {
  const roots: HeadingNode[] = []
  const stack: HeadingNode[] = []
  items.forEach((h, i) => {
    const n: HeadingNode = { id: h.id ?? `h${i}`, level: h.level, text: h.text, children: [] }
    while (stack.length && stack.at(-1)!.level >= n.level) stack.pop()
    ;(stack.at(-1)?.children ?? roots).push(n)
    stack.push(n)
  })
  return roots
}

export interface PlacedNode {
  node: HeadingNode
  depth: number
  /** 세로 위치(행 단위) */
  row: number
  parent: string | null
  hiddenCount: number
}
/** 왼쪽에서 오른쪽으로 펼치는 트리 배치. 부모는 자식들의 가운데에 온다 */
export function layoutTree(root: HeadingNode, collapsed: ReadonlySet<string>): { nodes: PlacedNode[]; rows: number } {
  const nodes: PlacedNode[] = []
  let next = 0
  const count = (n: HeadingNode): number => n.children.reduce((s, c) => s + 1 + count(c), 0)
  const visit = (n: HeadingNode, depth: number, parent: string | null): number => {
    const placed: PlacedNode = { node: n, depth, row: 0, parent, hiddenCount: 0 }
    nodes.push(placed)
    if (!n.children.length || collapsed.has(n.id)) {
      placed.hiddenCount = count(n)
      return (placed.row = next++)
    }
    const rows = n.children.map((c) => visit(c, depth + 1, n.id))
    return (placed.row = (rows[0]! + rows.at(-1)!) / 2)
  }
  visit(root, 0, null)
  return { nodes, rows: next }
}
