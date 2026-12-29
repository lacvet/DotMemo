/** 편집 명령. 화면 부품과 단축키가 함께 쓴다. */
import { locale } from '../../../../shared/i18n'
import { closeHistory } from '@tiptap/pm/history'
import { Fragment, Slice, type Mark, type Node as PMNode, type NodeType, type ResolvedPos, type Schema } from '@tiptap/pm/model'
import { liftListItem, sinkListItem, splitListItem } from '@tiptap/pm/schema-list'
import { AllSelection, NodeSelection, Selection, TextSelection, type Command, type EditorState, type Transaction } from '@tiptap/pm/state'
import { findWrapping, liftTarget } from '@tiptap/pm/transform'
import { CellSelection } from '@tiptap/pm/tables'
import type { EditorView } from '@tiptap/pm/view'
import { type FilePlace, readFileLink } from '../../../../shared/file-link'
import { doneAt } from '../../../../shared/task-done'
import { nextDue } from '../../../../shared/task-repeat'
import { workDaysNow } from '../../lib/workdays'
import { parseMarkdown } from './engine'
import { doneIn, taskLine, withoutDone } from './engine/done'
import { isTask } from './task-words'
import { lossy, mixed, textBlocks, turnMany } from './turn-many'

export type BlockKind = 'text' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'bullet' | 'ordered' | 'task' | 'quote' | 'callout' | 'toggle' | 'code'
const node = (s: Schema, name: string): NodeType => s.nodes[name]!
const run = (view: EditorView, cmd: Command): boolean => cmd(view.state, view.dispatch, view)

/** 커서를 감싼 가장 안쪽 노드 */
export function closest($p: ResolvedPos, ...names: string[]): { node: PMNode; pos: number; depth: number } | null {
  for (let d = $p.depth; d > 0; d--) if (names.includes($p.node(d).type.name)) return { node: $p.node(d), pos: $p.before(d), depth: d }
  return null
}
/** 손잡이가 가리키는 단위: 목록 항목, 또는 문서·인용·콜아웃·토글의 바로 아래 블록 */
export function unitAt(doc: PMNode, pos: number): { node: PMNode; pos: number } | null {
  const $p = doc.resolve(Math.min(pos, doc.content.size))
  for (let d = $p.depth; d > 0; d--) {
    const n = $p.node(d)
    const parent = $p.node(d - 1).type.name
    if (n.type.name === 'listItem') return { node: n, pos: $p.before(d) }
    if (n.type.name === 'bulletList' || n.type.name === 'orderedList') continue
    if (['doc', 'blockquote', 'callout', 'detailsContent'].includes(parent)) return { node: n, pos: $p.before(d) }
  }
  const after = $p.nodeAfter
  return after?.isBlock ? { node: after, pos: $p.pos } : null
}

// ── 종류 바꾸기 ──
const textOf = (state: EditorState): Selection => TextSelection.between(state.doc.resolve(0), state.doc.resolve(state.doc.content.size))
export function kindOf($from: ResolvedPos): BlockKind | null {
  const n = $from.parent
  if (n.type.name === 'heading') return `h${n.attrs['level'] as 1}`
  if (n.type.name === 'codeBlock') return 'code'
  if (n.type.name === 'detailsSummary') return 'toggle'
  const up = closest($from, 'listItem', 'blockquote', 'callout', 'detailsContent')
  if (up?.node.type.name === 'listItem') return up.node.attrs['checked'] !== null ? 'task' : $from.node(up.depth - 1).type.name === 'orderedList' ? 'ordered' : 'bullet'
  if (up && up.node.type.name !== 'detailsContent') return up.node.type.name === 'callout' ? 'callout' : 'quote'
  return n.type.name === 'paragraph' ? 'text' : null
}
/** 선택한 블록들의 종류를 바꾼다. 여러 번 고치지만 실행 취소는 한 번에 된다 */
export function turnInto(view: EditorView, kind: BlockKind): boolean {
  let { state } = view
  // 모두 고르면(Ctrl+A) 문서를 가리키는 선택이라 글을 고른 것으로 바꾼다
  if (state.selection instanceof AllSelection) state = state.apply(state.tr.setSelection(textOf(state)))
  const s = state.schema
  const from = kindOf(state.selection.$from)
  const blocks = textBlocks(state)
  // 인용 안의 목록처럼 겹쳐 있으면 바깥이 이미 그 종류인지 본다. 토글의 제목은 바뀌지 않으니 세지 않는다
  const wrap = kind === 'quote' ? 'blockquote' : kind
  if (blocks.length ? blocks.every(($p) => kindOf($p) === kind || (blocks.length > 1 && closest($p, wrap, 'detailsSummary'))) : from === kind) return false
  if (kind === 'code' && blocks.length && blocks.every(($p) => lossy($p.parent))) return false
  const tr = closeHistory(view.state.tr)
  if (view.state !== state) tr.setSelection(textOf(view.state))
  if (kind !== 'toggle' && blocks.length > 1 && mixed(blocks)) {
    if (!turnMany(tr, kind)) return false
    view.dispatch(tr.scrollIntoView())
    return true
  }
  const next = (): EditorState => view.state.apply(tr)
  const step = (cmd: Command): boolean => {
    // 명령이 만든 단계를 한 트랜잭션에 모은다
    const now = next()
    return cmd(now, (t) => {
      for (const st of t.steps) tr.step(st)
      tr.setSelection(Selection.fromJSON(tr.doc, t.selection.toJSON()))
    })
  }
  const list = kind === 'bullet' || kind === 'ordered' || kind === 'task'
  const { $from, $to } = state.selection
  const li = closest($from, 'listItem')
  if (li && list) {
    // 목록끼리는 구조를 그대로 두고 종류만 바꾼다
    const type = node(s, kind === 'ordered' ? 'orderedList' : 'bulletList')
    const lp = $from.before(li.depth - 1)
    const ln = $from.node(li.depth - 1)
    tr.doc.nodesBetween($from.pos, $to.pos, (n, pos, parent) => {
      if (n.type.name === 'listItem' && parent === ln) tr.setNodeMarkup(pos, null, { ...n.attrs, checked: kind === 'task' ? (n.attrs['checked'] ?? ' ') : null })
      return true
    })
    if (ln.type !== type) tr.setNodeMarkup(lp, type, {})
    view.dispatch(tr.scrollIntoView())
    return true
  }
  // 목록·인용·코드에서 먼저 꺼낸 다음 새 종류로 감싼다
  for (let i = 0; i < 12 && closest(next().selection.$from, 'listItem'); i++) if (!step(liftListItem(node(s, 'listItem')))) break
  if (from === 'quote' || from === 'callout') {
    const { $from: a, $to: b } = next().selection
    const range = a.blockRange(b, (n) => n.type.name === 'blockquote' || n.type.name === 'callout')
    const target = range && liftTarget(range)
    if (range && target !== null && target !== undefined) {
      // 콜아웃이 통째로 풀리면 제목이 갈 곳이 없으므로 글로 남긴다
      const title = range.endIndex - range.startIndex === range.parent.childCount && (range.parent.attrs['title'] as string | undefined)
      const at = a.before(range.depth)
      tr.lift(range, target)
      if (title) tr.insert(at, node(s, 'paragraph').create(null, s.text(title)))
    }
  }
  if (from === 'toggle') {
    // 토글을 풀어 제목과 내용을 나란한 블록으로 둔다
    const d = closest(tr.selection.$from, 'details')!
    const body: PMNode[] = []
    d.node.child(1).forEach((c) => void body.push(c))
    const keep = body.length > 1 || body[0]!.content.size ? body : []
    tr.replaceWith(d.pos, d.pos + d.node.nodeSize, [node(s, 'paragraph').create(null, d.node.child(0).content), ...keep])
    tr.setSelection(TextSelection.create(tr.doc, d.pos + 1 + d.node.child(0).content.size))
  }
  const sel = next().selection
  tr.doc.nodesBetween(sel.from, sel.to, (n, pos) => {
    if (!n.isTextblock || ['detailsSummary', 'rawBlock', 'footnoteDef'].includes(n.type.name)) return true
    const want = kind[0] === 'h' && kind.length === 2 ? node(s, 'heading') : kind === 'code' ? node(s, 'codeBlock') : node(s, 'paragraph')
    const at = tr.mapping.maps.length
    if ((n.type !== want || want.name === 'heading') && !(kind === 'code' && lossy(n))) tr.setBlockType(tr.mapping.slice(at).map(pos) + 1, undefined, want, want.name === 'heading' ? { level: Number(kind[1]) } : {})
    return false
  })
  const { $from: a, $to: b } = tr.selection
  const range = a.blockRange(b)
  if (range && (list || kind === 'quote' || kind === 'callout')) {
    if (list) {
      const items = Array.from({ length: range.endIndex - range.startIndex }, (_, i) => node(s, 'listItem').create({ checked: kind === 'task' ? ' ' : null }, range.parent.child(range.startIndex + i)))
      const wrap = node(s, kind === 'ordered' ? 'orderedList' : 'bulletList').create(null, items)
      const { from: f, to: t } = tr.selection
      const at = range.start
      if (!range.parent.canReplaceWith(range.startIndex, range.endIndex, wrap.type) || items.some((x) => x.firstChild!.type.name !== 'paragraph')) return false
      const inner = (p: number): number => p + 1 + 2 * tr.doc.resolve(p).index(range.depth) - 2 * range.startIndex + 1
      const [nf, nt] = [inner(f), inner(t)]
      tr.replaceWith(at, range.end, wrap)
      tr.setSelection(TextSelection.create(tr.doc, nf, nt))
    } else {
      const wrap = findWrapping(range, node(s, kind === 'quote' ? 'blockquote' : 'callout'))
      if (!wrap) return false
      tr.wrap(range, wrap)
    }
  }
  if (range && kind === 'toggle') {
    const first = range.parent.child(range.startIndex)
    const rest: PMNode[] = []
    for (let i = range.startIndex + 1; i < range.endIndex; i++) rest.push(range.parent.child(i))
    const d = node(s, 'details').create({ open: false }, [node(s, 'detailsSummary').create(null, first.isTextblock ? first.content : null), node(s, 'detailsContent').create(null, rest.length ? rest : node(s, 'paragraph').create())])
    if (!range.parent.canReplaceWith(range.startIndex, range.endIndex, d.type)) return false
    const at = range.start
    tr.replaceWith(at, range.end, d)
    tr.setSelection(TextSelection.near(tr.doc.resolve(at + 2 + d.child(0).content.size)))
  }
  view.dispatch(tr.scrollIntoView())
  return true
}

// ── 넣기 ──
/** 커서 자리에 블록을 넣는다. 빈 문단이면 그 자리를 바꾸고, 아니면 다음에 넣는다 */
export function insertBlocks(tr: Transaction, nodes: readonly PMNode[]): number {
  const { $from } = tr.selection
  const cell = closest($from, 'tableCell', 'tableHeader')
  const depth = cell ? closest($from, 'table')!.depth : $from.parent.type.name === 'detailsSummary' ? $from.depth - 1 : $from.depth
  if (!depth) {
    const at = $from.pos
    tr.insert(at, nodes)
    return at
  }
  const empty = !cell && $from.parent.type.name === 'paragraph' && !$from.parent.content.size
  const parent = $from.node(depth - 1)
  const i = $from.index(depth - 1)
  const frag = Fragment.from(nodes)
  if (empty && parent.canReplace(i, i + 1, frag)) {
    const at = $from.before(depth)
    tr.replaceWith(at, $from.after(depth), frag)
    return at
  }
  const at = $from.after(depth)
  tr.insert(at, frag)
  return at
}
export function insertNodes(view: EditorView, nodes: readonly PMNode[], cursor?: (start: number) => number): void {
  const { state } = view
  const tr = closeHistory(state.tr)
  if (nodes.length === 1 && nodes[0]!.type.name === 'paragraph' && state.selection.$from.parent.inlineContent && !state.selection.$from.parent.type.spec.code) tr.replaceSelection(new Slice(nodes[0]!.content, 0, 0))
  else {
    if (!tr.selection.empty) tr.deleteSelection()
    const at = insertBlocks(tr, nodes)
    const end = at + nodes.reduce((n, x) => n + x.nodeSize, 0)
    tr.setSelection(Selection.near(tr.doc.resolve(Math.min(cursor ? cursor(at) : end - 1, tr.doc.content.size)), cursor ? 1 : -1))
  }
  view.dispatch(tr.scrollIntoView())
}
export const insertMd = (view: EditorView, md: string): void => insertNodes(view, parseMarkdown(view.state.schema, md))

// ── 서식 ──
/** 색이 있는 글자·배경은 HTML로 저장한다 */
export const htmlMark = (s: Schema, tag: string, style?: string): Mark => s.marks['html']!.create({ tag, open: style ? `<${tag} style="${style}">` : `<${tag}>`, close: `</${tag}>` })
/** 고른 글자마다. 칸을 골랐으면 고른 칸만 본다. 서식을 둘 수 없는 글(코드)은 뺀다 */
function eachText(state: EditorState, f: (n: PMNode, from: number, to: number) => void): void {
  const any = state.schema.marks['html']!
  for (const { $from, $to } of state.selection.ranges)
    state.doc.nodesBetween($from.pos, $to.pos, (n, pos, parent) => {
      if (n.isText && parent!.type.allowsMarkType(any)) f(n, Math.max($from.pos, pos), Math.min($to.pos, pos + n.nodeSize))
    })
}
/** 고른 글자가 모두 그런지. 빈칸은 보지 않는다. 글자가 없으면 null */
export function allText(state: EditorState, test: (n: PMNode) => boolean): boolean | null {
  let all: boolean | null = null
  eachText(state, (n) => { if (n.text!.trim()) all = all !== false && test(n) })
  return all
}
/** 모두 있으면 빼고, 하나라도 없으면 모두 넣는다. mark를 주면 그것만 본다 */
export function applyMark(view: EditorView, name: string, mark?: Mark): boolean {
  const { state } = view
  const type = state.schema.marks[name]!
  const { empty, $from } = state.selection
  const tr = state.tr
  if (empty) {
    if ($from.parent.type.spec.code) return false
    const has = (mark ?? type).isInSet(state.storedMarks ?? $from.marks())
    view.dispatch(has ? tr.removeStoredMark(mark ?? type) : tr.addStoredMark(mark ?? type.create()))
    return true
  }
  const all = allText(state, (n) => !!(mark ?? type).isInSet(n.marks))
  if (all === null) return false
  eachText(state, (_, from, to) => {
    if (all) tr.removeMark(from, to, mark ?? type)
    else tr.addMark(from, to, mark ?? type.create())
    // 코드의 원문 표시는 글자가 같아도 서식이 바뀌면 다시 쓴다
    if (name === 'code') tr.removeMark(from, to, state.schema.marks['src']!)
  })
  view.dispatch(tr.scrollIntoView())
  return true
}
export type StyleName = 'color' | 'background-color' | 'font-size'
const STYLE = /\sstyle\s*=\s*("([^"]*)"|'([^']*)')/i
const styleOf = (m: Mark): string[] => {
  const hit = STYLE.exec(m.attrs['open'] as string)
  return (hit?.[2] ?? hit?.[3] ?? '').split(';').map((d) => d.trim()).filter(Boolean)
}
const named = (d: string, prop: StyleName): boolean => d.split(':')[0]!.trim().toLowerCase().replace(/^background$/, 'background-color') === prop
/** 태그에서 그 모양만 뺀다. 남는 것이 없으면 null, 뺄 것이 없으면 그대로 */
function without(m: Mark, prop: StyleName): Mark | null {
  const tag = m.attrs['tag'] as string
  if ((prop === 'color' && tag === 'font') || (prop === 'background-color' && tag === 'mark')) return null
  const all = styleOf(m)
  const rest = all.filter((d) => !named(d, prop))
  if (rest.length === all.length) return m
  const open = (m.attrs['open'] as string).replace(STYLE, (_, quoted: string) => (rest.length ? ` style=${quoted[0]}${rest.join(';')}${quoted[0]}` : ''))
  return open === '<span>' ? null : m.type.create({ ...m.attrs, open })
}
/** 고른 글자의 크기. 여러 가지면 null, 정하지 않았으면 빈 글 */
export function sizeOf(state: EditorState): string | null {
  const seen = new Set<string>()
  eachText(state, (n) => {
    const set = n.marks.filter((m) => m.type.name === 'html').flatMap(styleOf).filter((d) => named(d, 'font-size')).at(-1)
    seen.add(set ? set.slice(set.indexOf(':') + 1).trim() : '')
  })
  return seen.size === 1 ? [...seen][0]! : null
}
/** 색과 크기. value가 null이면 지운다 */
export function applyStyle(view: EditorView, prop: StyleName, value: string | null): void {
  const { state } = view
  const tr = state.tr
  const { marks } = state.schema
  eachText(state, (n, from, to) => {
    for (const m of n.marks) {
      const left = m.type.name === 'html' ? without(m, prop) : m
      if (left === m) continue
      tr.removeMark(from, to, m)
      if (left) tr.addMark(from, to, left)
    }
    if (prop === 'background-color') tr.removeMark(from, to, marks['highlight']!)
    if (value) tr.addMark(from, to, htmlMark(state.schema, prop === 'background-color' ? 'mark' : 'span', `${prop}:${value}`))
  })
  view.dispatch(tr)
}
export function clearMarks(view: EditorView): void {
  const { tr } = view.state
  for (const { $from, $to } of view.state.selection.ranges) tr.removeMark($from.pos, $to.pos)
  view.dispatch(tr)
}
export function linkAt(state: EditorState): { from: number; to: number; href: string; form: string } | null {
  const { $from } = state.selection
  const type = state.schema.marks['link']!
  const m = type.isInSet($from.marks()) ?? type.isInSet($from.nodeAfter?.marks ?? [])
  if (!m) return null
  const p = $from.parent
  const start = $from.start()
  let from = -1
  let to = -1
  p.forEach((c, at) => {
    const own = type.isInSet(c.marks)
    if (own?.eq(m)) {
      if (from < 0 || to !== start + at) from = to >= $from.pos && from >= 0 ? from : start + at
      if (from <= $from.pos || to < 0) to = start + at + c.nodeSize
    }
  })
  return from < 0 ? null : { from, to, href: m.attrs['href'] as string, form: m.attrs['form'] as string }
}
/** 경로로 적은 파일의 링크를 넣는다. 글은 파일 이름이다 */
export function insertFileLinks(view: EditorView, places: readonly FilePlace[], from = view.state.selection.from, to = view.state.selection.to): void {
  const { schema, tr } = view.state
  if (view.state.doc.resolve(from).parent.type.spec.code) tr.insertText(places.map((p) => p.path).join('\n'), from, to)
  else {
    const nodes = places.flatMap((p, i) => [...(i ? [schema.nodes['hardBreak']!.create()] : []), schema.text(p.name, [schema.marks['link']!.create({ href: p.href })])])
    tr.replaceWith(from, to, nodes).removeStoredMark(schema.marks['link']!)
  }
  view.dispatch(tr.scrollIntoView())
}
export function setLink(view: EditorView, from: number, to: number, href: string): void {
  const { schema, tr } = view.state
  const type = schema.marks['link']!
  const file = readFileLink(href)
  if (file && from === to) {
    insertFileLinks(view, [file], from, to)
    return
  }
  tr.removeMark(from, to, type)
  const url = href.trim()
  if (url) {
    const full = file?.href ?? (/^(?:[a-z][a-z0-9+.-]*:|[#/.])/i.test(url) ? url : /^[\w.+-]+@[\w-]+\.[\w.]+$/.test(url) ? `mailto:${url}` : /^[^\s/]+\.[^\s]{2,}/.test(url) ? `https://${url}` : url)
    if (from === to) tr.insert(from, schema.text(url, [type.create({ href: full, form: 'bare' })]))
    else tr.addMark(from, to, type.create({ href: full }))
  }
  view.dispatch(tr)
}

// ── 블록 ──
export function moveBlock(view: EditorView, dir: -1 | 1): boolean {
  const { state } = view
  const u = unitAt(state.doc, state.selection.from)
  if (!u) return false
  const $p = state.doc.resolve(u.pos)
  const i = $p.index()
  const other = $p.parent.maybeChild(i + dir)
  if (!other || (u.node.type.name !== 'listItem' && $p.depth === 0 && dir > 0 && i + dir === $p.parent.childCount - 1 && !other.content.size)) return true
  const tr = closeHistory(state.tr)
  const start = dir < 0 ? u.pos - other.nodeSize : u.pos
  tr.replaceWith(start, start + u.node.nodeSize + other.nodeSize, dir < 0 ? [u.node, other] : [other, u.node])
  const shift = dir < 0 ? -other.nodeSize : other.nodeSize
  const { anchor, head } = state.selection
  const end = u.pos + u.node.nodeSize
  const at = (p: number): number => Math.max(u.pos, Math.min(end, p)) + shift
  tr.setSelection(state.selection instanceof NodeSelection ? NodeSelection.create(tr.doc, at(state.selection.from)) : TextSelection.between(tr.doc.resolve(at(anchor)), tr.doc.resolve(at(head))))
  view.dispatch(tr.scrollIntoView())
  return true
}
export function duplicateBlock(view: EditorView, pos: number): void {
  const n = view.state.doc.nodeAt(pos)
  if (!n) return
  const tr = closeHistory(view.state.tr).insert(pos + n.nodeSize, n)
  view.dispatch(tr.setSelection(Selection.near(tr.doc.resolve(pos + n.nodeSize + 1))).scrollIntoView())
}
export function deleteBlock(view: EditorView, pos: number): void {
  const n = view.state.doc.nodeAt(pos)
  if (!n) return
  const tr = closeHistory(view.state.tr)
  const $p = tr.doc.resolve(pos)
  // 마지막 항목이면 목록째 지운다
  if ($p.parent.childCount === 1 && $p.depth) {
    if ($p.parent.type.name.endsWith('List')) tr.delete($p.before(), $p.after())
    else tr.replaceWith(pos, pos + n.nodeSize, view.state.schema.nodes['paragraph']!.create())
  } else if (tr.doc.childCount === 1 && !$p.depth) tr.replaceWith(pos, pos + n.nodeSize, view.state.schema.nodes['paragraph']!.create())
  else tr.delete(pos, pos + n.nodeSize)
  view.dispatch(tr.setSelection(Selection.near(tr.doc.resolve(Math.min(pos, tr.doc.content.size)))))
}
/** 블록을 고른 뒤 종류를 바꾼다 */
export function turnBlock(view: EditorView, pos: number, kind: BlockKind): void {
  const $p = view.state.doc.resolve(pos + 1)
  view.dispatch(view.state.tr.setSelection($p.parent.inlineContent ? TextSelection.create(view.state.doc, pos + 1, pos + $p.parent.nodeSize - 1) : Selection.near($p)))
  turnInto(view, kind)
  // 글을 고른 채로 두면 서식 막대가 떠서 옆 줄을 가린다
  view.dispatch(view.state.tr.setSelection(Selection.near(view.state.selection.$to, -1)))
  view.focus()
}

// ── 표 ──
type Grid = PMNode[][]
/** 병합 칸이 없는 표만 다루므로 칸 격자를 통째로 고쳐 쓴다 */
export function editTable(view: EditorView, f: (g: Grid, r: number, c: number, s: Schema) => { g: Grid; r: number; c: number } | null): boolean {
  const { state } = view
  const { selection, schema } = state
  const $p = selection instanceof CellSelection ? selection.$headCell : selection.$from
  const t = closest(state.doc.resolve($p.pos), 'table')
  if (!t) return false
  const $c = state.doc.resolve($p.pos)
  const r = $c.index(t.depth)
  const c = $c.depth > t.depth ? $c.index(t.depth + 1) : 0
  const g: Grid = []
  t.node.forEach((row) => {
    const cells: PMNode[] = []
    row.forEach((x) => void cells.push(x))
    g.push(cells)
  })
  const out = f(g, r, c, schema)
  const tr = closeHistory(state.tr)
  if (!out || !out.g.length || !out.g[0]!.length) {
    tr.delete(t.pos, t.pos + t.node.nodeSize)
    if (!tr.doc.childCount) tr.insert(0, schema.nodes['paragraph']!.create())
    view.dispatch(tr.setSelection(Selection.near(tr.doc.resolve(Math.min(t.pos, tr.doc.content.size)))))
    return true
  }
  const rows = out.g.map((cells, i) => {
    const want = schema.nodes[i ? 'tableCell' : 'tableHeader']!
    const same = i < t.node.childCount && t.node.child(i).childCount === cells.length && cells.every((x, j) => x === t.node.child(i).child(j))
    // 그대로인 행은 같은 노드를 써서 원문을 지킨다
    if (same) return t.node.child(i)
    const from = g.findIndex((row) => row === cells || (row.length === cells.length && row.every((x, j) => x === cells[j])))
    const attrs = from >= 0 ? t.node.child(from).attrs : cells.map((x) => t.node.content.content.find((row) => row.content.content.includes(x))).find((x) => x)?.attrs
    return schema.nodes['tableRow']!.create(attrs ?? null, cells.map((x) => (x.type === want ? x : want.create(x.attrs, x.content))))
  })
  tr.replaceWith(t.pos, t.pos + t.node.nodeSize, t.node.type.create(t.node.attrs, rows))
  let at = t.pos + 1
  const [nr, nc] = [Math.min(out.r, rows.length - 1), Math.min(out.c, rows[0]!.childCount - 1)]
  for (let i = 0; i < nr; i++) at += rows[i]!.nodeSize
  at += 1
  for (let j = 0; j < nc; j++) at += rows[nr]!.child(j).nodeSize
  view.dispatch(tr.setSelection(TextSelection.near(tr.doc.resolve(at + 2))).scrollIntoView())
  return true
}
const blank = (s: Schema, align: unknown): PMNode => s.nodes['tableCell']!.create({ align }, s.nodes['paragraph']!.create())
export const tableOps = {
  rowBefore: (v: EditorView) => editTable(v, (g, r, c, s) => (r === 0 ? { g: [g[0]!, g[0]!.map((x) => blank(s, x.attrs['align'])), ...g.slice(1)], r: 1, c } : { g: g.toSpliced(r, 0, g[0]!.map((x) => blank(s, x.attrs['align']))), r, c })),
  rowAfter: (v: EditorView) => editTable(v, (g, r, c, s) => ({ g: g.toSpliced(r + 1, 0, g[0]!.map((x) => blank(s, x.attrs['align']))), r: r + 1, c })),
  colBefore: (v: EditorView) => editTable(v, (g, r, c, s) => ({ g: g.map((row) => row.toSpliced(c, 0, blank(s, null))), r, c })),
  colAfter: (v: EditorView) => editTable(v, (g, r, c, s) => ({ g: g.map((row) => row.toSpliced(c + 1, 0, blank(s, null))), r, c: c + 1 })),
  rowDelete: (v: EditorView) => editTable(v, (g, r, c) => ({ g: g.toSpliced(r, 1), r, c })),
  colDelete: (v: EditorView) => editTable(v, (g, r, c) => ({ g: g.map((row) => row.toSpliced(c, 1)), r, c })),
  align: (v: EditorView, align: string | null) => editTable(v, (g, r, c) => ({ g: g.map((row) => row.with(c, row[c]!.type.create({ ...row[c]!.attrs, align }, row[c]!.content))), r, c })),
  sort: (v: EditorView, dir: 1 | -1) =>
    editTable(v, (g, r, c) => {
      const key = (row: PMNode[]): string => row[c]!.textContent.trim()
      const num = (t: string): number => (/^[-+]?[\d,]*\.?\d+%?$/.test(t) ? Number(t.replace(/[,%]/g, '')) : Number.NaN)
      const body = g.slice(1).sort((a, b) => {
        const [x, y] = [num(key(a)), num(key(b))]
        return dir * (Number.isNaN(x) || Number.isNaN(y) ? key(a).localeCompare(key(b), locale()) : x - y)
      })
      return { g: [g[0]!, ...body], r, c }
    }),
  remove: (v: EditorView) => editTable(v, () => null)
}
/** 다음/이전 칸으로. 마지막 칸에서 Tab을 누르면 행을 더한다 */
export function moveCell(view: EditorView, dir: -1 | 1): boolean {
  const { $from } = view.state.selection
  const t = closest($from, 'table')
  if (!t) return false
  const cols = t.node.child(0).childCount
  const at = $from.index(t.depth) * cols + $from.index(t.depth + 1) + dir
  if (at < 0) return true
  if (at >= t.node.childCount * cols) {
    tableOps.rowAfter(view)
    const { $from: p } = view.state.selection
    const c = closest(p, 'tableRow')!
    view.dispatch(view.state.tr.setSelection(Selection.near(view.state.doc.resolve(c.pos + 1))))
    return true
  }
  selectCell(view, t, Math.floor(at / cols), at % cols)
  return true
}
function selectCell(view: EditorView, t: { node: PMNode; pos: number }, r: number, c: number): void {
  let pos = t.pos + 1
  for (let i = 0; i < r; i++) pos += t.node.child(i).nodeSize
  pos += 1
  for (let j = 0; j < c; j++) pos += t.node.child(r).child(j).nodeSize
  const p = t.node.child(r).child(c).firstChild!
  view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, pos + 2, pos + 2 + p.content.size)).scrollIntoView())
}
/** 표에서 Enter: 아래 칸으로, 마지막 행이면 새 행 */
export function cellBelow(view: EditorView): boolean {
  const { $from } = view.state.selection
  const t = closest($from, 'table')
  if (!t) return false
  const r = $from.index(t.depth)
  if (r + 1 >= t.node.childCount) return tableOps.rowAfter(view)
  selectCell(view, t, r + 1, $from.index(t.depth + 1))
  return true
}

// ── 목록 ──
export const indentItem = (view: EditorView): boolean => run(view, sinkListItem(view.state.schema.nodes['listItem']!))
export const outdentItem = (view: EditorView): boolean => run(view, liftListItem(view.state.schema.nodes['listItem']!))
/** 새 항목은 체크하지 않은 상태로 시작한다 */
export const splitItem = (view: EditorView): boolean => {
  const li = closest(view.state.selection.$from, 'listItem')
  if (!li) return false
  return run(view, splitListItem(view.state.schema.nodes['listItem']!, { checked: li.node.attrs['checked'] === null ? null : ' ' }))
}
/** on은 끝낸 할 일에 적을 날. 적지 않으면 null */
export function toggleCheck(view: EditorView, on: string | null = null): boolean {
  const li = closest(view.state.selection.$from, 'listItem')
  if (!li) return turnInto(view, 'task')
  const c = li.node.attrs['checked'] as string | null
  setChecked(view, li.pos, c === null ? ' ' : c === ' ' ? 'x' : ' ', on)
  return true
}
/** 끝에 반복 규칙이 있는 할 일의 다음 할 일. 한 줄짜리 문단만 본다 */
function nextItem(li: PMNode): PMNode | null {
  const p = li.firstChild?.type.name === 'paragraph' ? withoutDone(li.firstChild) : null
  const last = p?.lastChild
  if (!p || !last?.isText || last.marks.some((m) => m.type.name === 'code')) return null
  let flat = true
  p.forEach((c) => { if (c.type.name === 'hardBreak') flat = false })
  const [, body, , due] = /^(.*?)(\s+>(\d{4}-\d{2}-\d{2}))?\s*$/.exec(last.text!) ?? []
  const next = flat && body ? nextDue(p.textBetween(0, p.content.size - last.nodeSize, undefined, '\ufffc') + body, due ?? null, workDaysNow()) : null
  if (!next) return null
  const s = li.type.schema
  return li.type.create({ checked: ' ' }, s.nodes['paragraph']!.create(null, p.content.replaceChild(p.childCount - 1, s.text(`${body} >${next}`, last.marks))))
}
/** 할 일의 첫 줄에 끝낸 날을 적거나(on) 뺀다(null). 상자 안의 체크리스트는 할 일로 모으지 않으므로 그대로 둔다 */
function setDone(tr: Transaction, pos: number, on: string | null): void {
  let p = tr.doc.nodeAt(pos + 1)
  if (p?.type.name !== 'paragraph' || !isTask(tr.doc, pos + 1)) return
  for (let s = doneIn(p); s; s = doneIn(p)) p = tr.delete(pos + 2 + s.from, pos + 2 + s.to).doc.nodeAt(pos + 1)!
  const line = taskLine(p)
  if (on && line.trim()) tr.insert(pos + 2 + doneAt(line), p.type.schema.text(` ✅ ${on}`))
}
/** 체크 표시를 바꾼다. on은 끝낸 할 일에 적을 날. 반복 할 일을 끝내면 바로 위에 다음 할 일을 두고, 완료를 취소하면 뺀다 */
export function setChecked(view: EditorView, pos: number, checked: string, on: string | null = null): void {
  const { tr, doc } = view.state
  const li = doc.nodeAt(pos)
  if (!li) return
  tr.setNodeMarkup(pos, null, { ...li.attrs, checked })
  if (li.attrs['checked'] !== null) setDone(tr, pos, checked === ' ' ? null : on)
  const made = li.attrs['checked'] !== null && (checked === ' ') !== (li.attrs['checked'] === ' ') ? nextItem(li) : null
  const $pos = doc.resolve(pos)
  if (made && ($pos.parent.type.name === 'bulletList' || $pos.parent.type.name === 'orderedList')) {
    const before = $pos.nodeBefore
    const same = (n: PMNode): boolean => n.attrs['checked'] === ' ' && n.childCount === 1 && n.textContent === made.textContent
    if (checked === ' ') { if (before && same(before)) tr.delete(pos - before.nodeSize, pos) }
    else if (!$pos.parent.children.some(same)) tr.insert(pos, made)
  }
  view.dispatch(tr)
}
