/**
 * 종류가 섞인 여러 블록을 한 번에 바꾼다. 목록과 인용은 풀어 늘어놓고, 고르지 않은 것은 있던 모양으로 남긴다. 표와 그림은 건드리지 않는다.
 * 콜아웃과 토글은 제 제목이 있어 풀지 않고 안의 글만 바꾼다
 */
import { Fragment, type Node as PMNode, type NodeType, type ResolvedPos } from '@tiptap/pm/model'
import { TextSelection, type EditorState, type Transaction } from '@tiptap/pm/state'
import type { BlockKind } from './commands'

/** 바꿀 수 있는 글 블록 */
const TEXT = ['paragraph', 'heading', 'codeBlock']
const LISTS = ['bulletList', 'orderedList']
const is = (n: PMNode, names: readonly string[]): boolean => names.includes(n.type.name)

/** 고른 곳의 글 블록마다 그 안의 자리 하나. 표 안은 빼고, 토글의 제목은 넣는다 */
export function textBlocks(state: EditorState): ResolvedPos[] {
  const { from, to } = state.selection
  const out: ResolvedPos[] = []
  state.doc.nodesBetween(from, to, (n, pos) => {
    if (is(n, TEXT) || n.type.name === 'detailsSummary') out.push(state.doc.resolve(pos + 1))
    return n.type.name !== 'table'
  })
  return out
}
/** 한 곳에 나란히 있거나 한 목록의 항목들이면 거짓. 이런 것은 구조를 그대로 두고 바꿀 수 있다 */
export function mixed(blocks: readonly ResolvedPos[]): boolean {
  const home = ($p: ResolvedPos): number => {
    const item = $p.node(-1).type.name === 'listItem'
    // 항목의 둘째 문단부터는 따로 센다
    return item && $p.index(-1) ? -$p.start() : $p.start(item ? -2 : -1)
  }
  return blocks.some(($p) => home($p) !== home(blocks[0]!))
}

/** hit: 고른 것. pos는 고른 것이 처음 있던 자리다 */
interface Put { node: PMNode; pos: number; hit: boolean }
interface Job { from: number; to: number; kind: BlockKind; list: NodeType | null; item: NodeType; quote: NodeType | null }

const kids = (n: PMNode, start: number, { from, to }: Job): Put[] => {
  const out: Put[] = []
  n.forEach((node, off) => void out.push({ node, pos: start + off, hit: start + off + node.nodeSize > from && start + off < to }))
  return out
}
/** 고르지 않은 것끼리 이어서 다시 감싼다 */
function regroup(list: readonly Put[], wrap: (nodes: PMNode[]) => PMNode): Put[] {
  const out: Put[] = []
  let rest: PMNode[] = []
  const flush = (): void => {
    if (rest.length) out.push({ node: wrap(rest), pos: 0, hit: false })
    rest = []
  }
  for (const x of list) {
    if (x.hit) {
      flush()
      out.push(x)
    } else rest.push(x.node)
  }
  flush()
  return out
}
function spread(list: readonly Put[], job: Job): Put[] {
  return list.flatMap((x) => {
    if (!x.hit) return [x]
    if (x.node.type.name === 'blockquote') return regroup(spread(kids(x.node, x.pos + 1, job), job), (nodes) => x.node.copy(Fragment.from(nodes)))
    if (is(x.node, LISTS) && !job.list && !job.quote) return unlist(x, job)
    return [x]
  })
}
/** 고른 항목의 글을 목록에서 꺼낸다 */
function unlist({ node: list, pos }: Put, job: Job): Put[] {
  const out: Put[] = []
  let items: PMNode[] = []
  const flush = (): void => {
    if (items.length) out.push({ node: list.copy(Fragment.from(items)), pos: 0, hit: false })
    items = []
  }
  for (const li of kids(list, pos + 1, job)) {
    if (!li.hit) {
      items.push(li.node)
      continue
    }
    // 겹친 항목만 골랐으면 제 줄은 항목으로 남는다
    const own: PMNode[] = []
    let broken = false
    for (const x of spread(kids(li.node, li.pos + 1, job), job)) {
      if (!x.hit && !broken) {
        own.push(x.node)
        continue
      }
      if (own.length) items.push(li.node.copy(Fragment.from(own.splice(0))))
      flush()
      broken = true
      out.push(x)
    }
    if (own.length) items.push(li.node.copy(Fragment.from(own)))
  }
  flush()
  return out
}
/** 목록의 고른 항목을 다른 종류로 바꾼다. 목록의 종류가 다르면 고른 것만 떼어 낸다 */
function relist({ node: list, pos }: Put, job: Job): PMNode[] {
  const groups: { type: NodeType; items: PMNode[] }[] = []
  for (const li of kids(list, pos + 1, job)) {
    const inner = kids(li.node, li.pos + 1, job)
    const own = inner[0]!.hit
    const nodes = Fragment.from(inner.flatMap((x) => (x.hit && is(x.node, LISTS) ? relist(x, job) : [x.node])))
    const checked = job.kind === 'task' ? ((li.node.attrs['checked'] as string | null) ?? ' ') : null
    const type = own ? job.list! : list.type
    const last = groups.at(-1)
    const item = !li.hit ? li.node : own ? li.node.type.create({ ...li.node.attrs, checked }, nodes) : li.node.copy(nodes)
    if (last?.type === type) last.items.push(item)
    else groups.push({ type, items: [item] })
  }
  return groups.map((g) => (g.type === list.type ? list.copy(Fragment.from(g.items)) : g.type.create(null, g.items)))
}
/** 고른 것을 목록 하나나 인용 하나로 묶는다 */
function gather(list: readonly Put[], job: Job): PMNode[] {
  const out: PMNode[] = []
  let open: PMNode[] | null = null
  let joined: NodeType | null = null
  for (const { node, pos, hit } of list) {
    // 콜아웃으로 묶을 때 이미 콜아웃인 것은 제 종류와 제목을 지닌 채로 둔다
    if (hit && job.quote && node.type !== job.quote) {
      if (open) open.push(node)
      else out.push(job.quote.create(null, (open = [node])))
      out[out.length - 1] = job.quote.create(null, open)
      continue
    }
    open = null
    const made = hit && job.list ? (is(node, LISTS) ? relist({ node, pos, hit }, job) : node.type.name === 'paragraph' ? [job.list.create(null, job.item.create({ checked: job.kind === 'task' ? ' ' : null }, node))] : null) : null
    for (const n of made ?? [node]) {
      const last = out.at(-1)
      if (made && joined && last?.type === n.type && joined === n.type) out[out.length - 1] = last.copy(last.content.append(n.content))
      else out.push(n)
      joined = made ? n.type : null
    }
  }
  return out
}
/** 콜아웃과 토글은 감싼 채로 두고 고른 내용만 바꾼다. 인용이나 콜아웃으로 묶을 때는 통째로 넣는다 */
function build(list: readonly Put[], job: Job): PMNode[] {
  const inside = spread(list, job).map((x) => {
    if (!x.hit || job.quote) return x
    if (x.node.type.name === 'callout') return { ...x, node: x.node.copy(Fragment.from(build(kids(x.node, x.pos + 1, job), job))) }
    if (x.node.type.name !== 'details') return x
    const [head, body] = kids(x.node, x.pos + 1, job) as [Put, Put]
    return body.hit ? { ...x, node: x.node.copy(Fragment.from([head.node, body.node.copy(Fragment.from(build(kids(body.node, body.pos + 1, job), job)))])) } : x
  })
  return gather(inside, job)
}

/** n번째 글 블록과 그 안의 자리. 구조를 바꾸어도 글 블록의 차례는 같다 */
function spotOf(doc: PMNode, pos: number): [number, number] {
  let n = -1
  let start = 0
  doc.nodesBetween(0, pos, (x, p) => {
    if (x.isTextblock) {
      n++
      start = p + 1
    }
    return true
  })
  return [n, pos - start]
}
function posOf(doc: PMNode, [n, off]: [number, number]): number {
  let i = -1
  let at = 0
  doc.descendants((x, p) => {
    if (x.isTextblock && ++i === n) at = p + 1 + Math.min(off, x.content.size)
    return i < n
  })
  return at
}

/** 코드 블록은 글자만 담는다. 그림, 기록 링크, 수식, 링크 주소가 든 줄은 바꾸면 그것이 사라진다 */
export function lossy(n: PMNode): boolean {
  let found = false
  n.descendants((x) => void (found ||= x.isText ? x.marks.some((m) => m.type.name === 'link') : x.type.name !== 'hardBreak'))
  return found
}

/** 바꾼 것을 tr에 담는다. 바꿀 수 없으면 거짓 */
export function turnMany(tr: Transaction, kind: BlockKind): boolean {
  const { nodes } = tr.doc.type.schema
  const list = kind === 'ordered' ? nodes['orderedList']! : kind === 'bullet' || kind === 'task' ? nodes['bulletList']! : null
  const quote = kind === 'quote' ? nodes['blockquote']! : kind === 'callout' ? nodes['callout']! : null
  const retype = (type: NodeType, attrs: Record<string, unknown>, outside: boolean): void => {
    const { from, to } = tr.selection
    const at = tr.mapping.maps.length
    tr.doc.nodesBetween(from, to, (n, pos) => {
      if (is(n, TEXT) && (n.type !== type || type.name === 'heading') && !(kind === 'code' && lossy(n))) tr.setBlockType(tr.mapping.slice(at).map(pos) + 1, undefined, type, attrs)
      return n.type.name !== 'table' && !(outside && is(n, LISTS)) && !(kind === 'callout' && n.type === quote)
    })
  }
  if (list || quote) retype(nodes['paragraph']!, {}, true)
  const { $from, $to, from, to } = tr.selection
  // 인용으로 바꿀 때는 지금 든 인용까지 풀고 다시 묶는다. 겹겹이 싸이지 않게 한다
  const range = $from.blockRange($to, (n) => is(n, ['doc', 'detailsContent', 'callout']) || (!quote && n.type.name === 'blockquote'))
  if (!range) return false
  const job: Job = { from, to, kind, list, item: nodes['listItem']!, quote }
  const made = build(kids(range.parent, $from.start(range.depth), job).slice(range.startIndex, range.endIndex), job)
  if (!range.parent.canReplace(range.startIndex, range.endIndex, Fragment.from(made))) return false
  const ends = [spotOf(tr.doc, from), spotOf(tr.doc, to)] as const
  tr.replaceWith(range.start, range.end, made)
  tr.setSelection(TextSelection.between(tr.doc.resolve(posOf(tr.doc, ends[0])), tr.doc.resolve(posOf(tr.doc, ends[1]))))
  if (!list && !quote) retype(nodes[kind === 'code' ? 'codeBlock' : kind === 'text' ? 'paragraph' : 'heading']!, kind[0] === 'h' ? { level: Number(kind[1]) } : {}, false)
  return true
}
