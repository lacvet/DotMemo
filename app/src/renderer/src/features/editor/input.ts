/** Markdown 입력 규칙과 키 처리 */
import { InputRule, type InputRuleFinder } from '@tiptap/core'
import { exitCode } from '@tiptap/pm/commands'
import type { MarkType, Node as PMNode } from '@tiptap/pm/model'
import { NodeSelection, Plugin, Selection, TextSelection, type EditorState, type Transaction } from '@tiptap/pm/state'
import type { EditorView } from '@tiptap/pm/view'
import { redo, undo } from '@tiptap/pm/history'
import { eventToShortcut, normalizeShortcut } from '../../lib/shortcuts'
import { shortcutOf } from '../../../../shared/commands'
import { localDate, resolveTemplate } from '../../../../shared/text'
import { weekRule, workWeekNo } from '../../../../shared/week'
import { applyMark, cellBelow, closest, htmlMark, indentItem, insertMd, moveBlock, moveCell, outdentItem, splitItem, toggleCheck, unitAt } from './commands'
import { parseInline } from './engine/inline'

const p2 = (n: number): string => String(n).padStart(2, '0')
export const clock = (d = new Date()): string => `${p2(d.getHours())}:${p2(d.getMinutes())}`

// ── 입력 규칙 ──
/** 문단 앞의 기호를 지우고 목록 항목으로 감싼다 */
function toList(state: EditorState, range: { from: number; to: number }, list: string, attrs: Record<string, unknown>, checked: string | null): Transaction | null {
  const { tr, schema } = state
  const $from = state.doc.resolve(range.from)
  if ($from.parent.type.name !== 'paragraph') return null
  const li = schema.nodes['listItem']!
  const type = schema.nodes[list]!
  tr.delete(range.from, range.to)
  // 이미 목록 항목이면 체크 상자만 붙인다
  if ($from.depth > 1 && $from.node(-1).type === li && $from.index(-1) === 0) {
    if (checked === null) return null
    return tr.setNodeMarkup($from.before(-1), null, { ...$from.node(-1).attrs, checked })
  }
  const at = $from.before()
  const para = tr.doc.nodeAt(at)!
  const parent = $from.node(-1)
  const i = $from.index(-1)
  if (!parent.canReplaceWith(i, i + 1, type)) return null
  tr.replaceWith(at, at + para.nodeSize, type.create(attrs, li.create({ checked }, para)))
  return tr.setSelection(TextSelection.create(tr.doc, at + 3))
}
type Handler = (o: { state: EditorState; range: { from: number; to: number }; match: RegExpMatchArray }) => Transaction | null | undefined
const rule = (find: InputRuleFinder, handler: Handler): InputRule =>
  new InputRule({
    find,
    handler: ({ state, range, match }) => {
      const $p = state.selection.$from
      if ($p.parent.type.spec.code || $p.marks().some((m) => m.type.name === 'code')) return null
      // 위키링크 같은 조각이 끼어 있으면 글자 수와 위치가 맞지 않는다
      if (!match[0].startsWith(state.doc.textBetween(range.from, range.to, undefined, '\ufffc'))) return null
      return handler({ state, range, match }) ? undefined : null
    }
  })
const inParagraph = (s: EditorState): boolean => s.selection.$from.parent.type.name === 'paragraph' && !closest(s.selection.$from, 'tableCell', 'tableHeader')

/** **글** 처럼 짝이 맞으면 표시를 지우고 서식을 입힌다 */
const pair = (find: RegExp, name: string): InputRule =>
  rule(find, ({ state, range, match }) => {
    const type: MarkType = state.schema.marks[name]!
    const text = match[2]!
    const start = range.from + match[0].indexOf(match[1]!)
    const open = match[1]!.length
    if (!text.trim() || /^\s|\s$/.test(text)) return null
    const { tr } = state
    // 닫는 표시의 마지막 글자는 아직 문서에 없다
    const end = range.to
    const inner = start + open
    const textEnd = inner + text.length
    tr.delete(textEnd, end).delete(start, inner)
    tr.addMark(start, start + text.length, type.create(name === 'bold' || name === 'italic' ? { d: match[1]! } : null))
    return tr.removeStoredMark(type)
  })

export const inputRules = (): InputRule[] => [
  rule(/^(#{1,6})\s$/, ({ state, range, match }) => {
    if (!inParagraph(state) && state.selection.$from.parent.type.name !== 'heading') return null
    const $p = state.selection.$from
    if ($p.depth > 1 && $p.node(-1).type.name === 'listItem' && $p.index(-1) === 0) return null
    return state.tr.delete(range.from, range.to).setBlockType(range.from, range.from, state.schema.nodes['heading']!, { level: match[1]!.length })
  }),
  rule(/^\[([ xX]?)\]\s$/, ({ state, range, match }) => (inParagraph(state) ? toList(state, range, 'bulletList', {}, /x/i.test(match[1]!) ? 'x' : ' ') : null)),
  rule(/^([-*+])\s$/, ({ state, range, match }) => (inParagraph(state) ? toList(state, range, 'bulletList', { marker: match[1] }, null) : null)),
  rule(/^(\d{1,9})([.)])\s$/, ({ state, range, match }) => (inParagraph(state) ? toList(state, range, 'orderedList', { marker: match[2], start: Number(match[1]) }, null) : null)),
  rule(/^>\s$/, ({ state, range }) => {
    const $p = state.selection.$from
    if (!inParagraph(state) || ($p.depth > 1 && $p.node(-1).type.name === 'listItem')) return null
    const { tr, schema } = state
    tr.delete(range.from, range.to)
    const at = $p.before()
    const para = tr.doc.nodeAt(at)!
    return tr.replaceWith(at, at + para.nodeSize, schema.nodes['blockquote']!.create(null, para)).setSelection(TextSelection.create(tr.doc, at + 2))
  }),
  pair(/(?:^|[^*])(\*\*)([^*]+)\*\*$/, 'bold'),
  pair(/(?:^|[^_\p{L}\p{N}])(__)([^_]+)__$/u, 'bold'),
  pair(/(?:^|[^*])(\*)([^*]+)\*$/, 'italic'),
  pair(/(?:^|[^_\p{L}\p{N}])(_)([^_]+)_$/u, 'italic'),
  pair(/(?:^|[^~])(~~)([^~]+)~~$/, 'strike'),
  pair(/(?:^|[^=])(==)([^=]+)==$/, 'highlight'),
  pair(/(?:^|[^`])(`)([^`]+)`$/, 'code'),
  // 수식 · 위키링크 · 블록 참조 · 링크 · 이미지는 분석기를 그대로 쓴다
  rule(/(?:\$\$[^$\n]+\$\$|(?<![$\\])\$(?![\s$])[^$\n]*[^\s$\\]\$|!?\[\[[^[\]\n]+\]\]|\(\([a-f0-9]{6}\)\)|\[\^[^\]\s]+\]|!?\[[^[\]\n]*\]\((?:[^()\s]|\([^()\s]*\))+\))$/, ({ state, range, match }) => {
    const text = match[0].startsWith('![[') ? match[0].slice(1) : match[0]
    const from = range.from + match[0].length - text.length
    const nodes = parseInline(text, { schema: state.schema })
    if (nodes.length !== 1 || (nodes[0]!.isText && !nodes[0]!.marks.length)) return null
    return state.tr.replaceWith(from, range.to, nodes).removeStoredMark(state.schema.marks['link']!)
  })
]

// ── 키 ──
/** 지금 끝낸 할 일에 적을 날. 설정에서 껐으면 null */
export const doneToday = (ctx: Pick<KeyContext, 'settings'>): string | null => (ctx.settings()['v5_done_date'] === 'false' ? null : localDate())
export interface KeyContext {
  settings: () => Record<string, string>
  /** 편집기 명령 실행. 처리했으면 true */
  command: (id: string) => boolean
  snippets: () => Record<string, string>
}
const EDITOR_COMMANDS = ['find', 'replace', 'bold', 'italic', 'strikethrough', 'code', 'link', 'undo', 'redo']

/** 본문 단위 단축키. 사용자가 바꾼 단축키를 따른다 */
export function commandOf(e: KeyboardEvent, settings: Record<string, string>): string | null {
  const pressed = eventToShortcut(e)
  if (!pressed) return null
  const norm = normalizeShortcut(pressed)
  const hit = EDITOR_COMMANDS.find((id) => normalizeShortcut(shortcutOf(id, settings)) === norm)
  // macOS 표준인 ⌘⇧Z도 다시 실행이다
  return hit ?? (norm === normalizeShortcut('Ctrl+Shift+Z') ? 'redo' : null)
}
function expandSnippet(view: EditorView, { snippets, settings }: KeyContext): boolean {
  const all = snippets()
  const { $from, empty } = view.state.selection
  if (!empty || $from.parent.type.spec.code) return false
  const word = /(?:^|[\s\ufffc])([^\s\ufffc]{1,40})$/.exec($from.parent.textBetween(0, $from.parentOffset, undefined, '\ufffc'))?.[1]
  const body = word && Object.hasOwn(all, word) ? all[word] : undefined
  if (!word || body === undefined) return false
  const now = new Date()
  const date = `${now.getFullYear()}-${p2(now.getMonth() + 1)}-${p2(now.getDate())}`
  const text = resolveTemplate(body.replace(/\{(date|time|datetime)\}/g, (_, k: string) => (k === 'date' ? date : k === 'time' ? clock(now) : `${date} ${clock(now)}`)), { now, week: workWeekNo(date, weekRule(settings())) })
  view.dispatch(view.state.tr.delete($from.pos - word.length, $from.pos))
  insertMd(view, text.replace(/\r\n?/g, '\n').replace(/^\n+|\n+$/g, ''))
  return true
}
const isEmptyPara = (n: PMNode): boolean => n.type.name === 'paragraph' && !n.content.size

export function onKeyDown(view: EditorView, e: KeyboardEvent, ctx: KeyContext): boolean {
  if (e.isComposing || e.keyCode === 229) return false
  const { state } = view
  const { $from, empty } = state.selection
  const cmd = commandOf(e, ctx.settings())
  if (cmd) return ctx.command(cmd)
  const mod = e.metaKey || e.ctrlKey
  const inTable = !!closest($from, 'tableCell', 'tableHeader')
  const li = closest($from, 'listItem')
  const code = !!$from.parent.type.spec.code

  if (e.key === 'Tab' && !mod && !e.altKey) {
    if (!e.shiftKey && expandSnippet(view, ctx)) return true
    if (inTable) return moveCell(view, e.shiftKey ? -1 : 1)
    if (code) return indentCode(view, e.shiftKey, Number(ctx.settings()['editor_tab_size']) || 4)
    if (li) {
      if (e.shiftKey) outdentItem(view)
      else indentItem(view)
    }
    // 초점이 편집기 밖으로 나가지 않게 한다
    return true
  }
  if (e.altKey && !mod && !e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) return moveBlock(view, e.key === 'ArrowUp' ? -1 : 1)
  if (mod && e.key === 'Enter') {
    if (li?.node.attrs['checked'] !== undefined && li?.node.attrs['checked'] !== null) return toggleCheck(view, doneToday(ctx))
    if (code) return exitCode(state, view.dispatch)
    // 아래에 새 문단
    const u = unitAt(state.doc, $from.pos)
    if (!u) return false
    const at = u.pos + u.node.nodeSize
    if (u.node.type.name === 'listItem') return splitItem(view)
    const tr = state.tr.insert(at, state.schema.nodes['paragraph']!.create())
    view.dispatch(tr.setSelection(TextSelection.create(tr.doc, at + 1)).scrollIntoView())
    return true
  }
  if (mod && !e.altKey && !e.shiftKey && e.code === 'KeyL') return toggleCheck(view, doneToday(ctx))
  if (mod && !e.altKey && !e.shiftKey && e.code === 'KeyU') return applyUnderline(view)
  if (e.key === 'Enter' && !mod && !e.altKey) {
    if (inTable) return e.shiftKey ? hardBreak(view) : cellBelow(view)
    if ($from.parent.type.name === 'detailsSummary') {
      const d = closest($from, 'details')!
      const at = d.pos + 1 + d.node.child(0).nodeSize + 2
      view.dispatch(state.tr.setSelection(TextSelection.near(state.doc.resolve(at))).scrollIntoView())
      ;(view.nodeDOM(d.pos) as HTMLElement | null)?.setAttribute('data-open', '')
      return true
    }
    if (e.shiftKey && !code) return hardBreak(view)
    if (code) return enterInCode(view)
    const block = blockOnEnter(view)
    if (block) return true
    if (li && $from.parent.type.name === 'paragraph' && $from.index(li.depth) === 0) return splitItem(view)
    // 항목 안 두 번째 문단이 비어 있으면 항목 밖으로 나간다
    if (li && isEmptyPara($from.parent) && $from.index(li.depth) === li.node.childCount - 1) return splitItem(view)
    // 제목 끝에서 Enter는 문단으로 이어진다 (기본 동작)
    return false
  }
  if (e.key === 'Backspace' && !mod && !e.altKey && empty) return onBackspace(view)
  if (e.key === 'ArrowUp' && !mod && !e.altKey) return toEmptyTop(view, e.shiftKey)
  return false
}
/** 본문의 첫 줄이 비어 있으면 Chromium은 둘째 줄에서 ↑를 눌러도 올라가지 않는다. 그때만 직접 옮긴다 */
function toEmptyTop(view: EditorView, extend: boolean): boolean {
  const { doc, tr, selection } = view.state
  if (!(selection instanceof TextSelection) || !(selection.empty || extend)) return false
  const { $anchor, $head } = selection
  const top = Selection.atStart(doc)
  if (!(top instanceof TextSelection) || top.$head.parent.content.size || $head.sameParent(top.$head)) return false
  if (!Selection.findFrom(doc.resolve($head.before()), -1)?.eq(top) || !view.endOfTextblock('up')) return false
  view.dispatch(tr.setSelection(extend ? TextSelection.between($anchor, top.$head) : top).scrollIntoView())
  return true
}
function applyUnderline(view: EditorView): boolean {
  if (!view.state.selection.empty) applyMark(view, 'html', htmlMark(view.state.schema, 'u'))
  return true
}
function hardBreak(view: EditorView): boolean {
  const { state } = view
  view.dispatch(state.tr.replaceSelectionWith(state.schema.nodes['hardBreak']!.create(), true).scrollIntoView())
  return true
}
/** ``` · $$ · --- 만 있는 문단에서 Enter를 누르면 블록이 된다 */
function blockOnEnter(view: EditorView): boolean {
  const { state } = view
  const { $from, empty } = state.selection
  const n = $from.parent
  if (!empty || n.type.name !== 'paragraph' || $from.parentOffset !== n.content.size) return false
  const li = $from.node(-1).type.name === 'listItem' && $from.index(-1) === 0
  const text = n.textBetween(0, n.content.size, undefined, '\ufffc')
  const { nodes } = state.schema
  const fence = /^(?:`{3,}|~{3,})\s*([\w+#.-]*)$/.exec(text)
  const made = fence ? nodes['codeBlock']!.create({ info: fence[1]! }) : text === '$$' ? nodes['mathBlock']!.create() : /^(?:-{3,}|\*{3,}|_{3,})$/.test(text) ? nodes['horizontalRule']!.create() : null
  if (!made || li) return false
  const at = $from.before()
  const tr = state.tr.replaceWith(at, $from.after(), made)
  if (made.type.name === 'codeBlock') tr.setSelection(TextSelection.create(tr.doc, at + 1))
  else {
    if (!tr.doc.resolve(at + made.nodeSize).nodeAfter?.isTextblock) tr.insert(at + made.nodeSize, nodes['paragraph']!.create())
    tr.setSelection(Selection.near(tr.doc.resolve(at + made.nodeSize + 1)))
  }
  view.dispatch(tr.scrollIntoView())
  if (made.type.name === 'mathBlock') (view.nodeDOM(at) as HTMLElement | null)?.click()
  return true
}
/** 앞줄의 들여쓰기를 이어받는다. 빈 줄 두 개를 만들면 코드 블록을 빠져나간다 */
function enterInCode(view: EditorView): boolean {
  const { state } = view
  const { $from, empty } = state.selection
  const text = $from.parent.textContent
  if (empty && $from.parentOffset === text.length && /\n\n$/.test(text) && $from.parent.type.name === 'codeBlock') {
    const tr = state.tr.delete($from.pos - 2, $from.pos)
    view.dispatch(tr)
    return exitCode(view.state, view.dispatch)
  }
  const line = text.slice(0, $from.parentOffset).split('\n').at(-1)!
  view.dispatch(state.tr.insertText(`\n${/^[ \t]*/.exec(line)![0]}`).scrollIntoView())
  return true
}
function indentCode(view: EditorView, out: boolean, size: number): boolean {
  const { state } = view
  const { $from, $to, from, to, empty } = state.selection
  const text = $from.parent.textContent
  const base = $from.start()
  const tr = state.tr
  if (empty && !out) {
    view.dispatch(tr.insertText(' '.repeat(size)))
    return true
  }
  if (!$from.sameParent($to)) return true
  const first = text.lastIndexOf('\n', from - base - 1) + 1
  const starts = [first]
  for (let i = text.indexOf('\n', first); i >= 0 && i < to - base; i = text.indexOf('\n', i + 1)) starts.push(i + 1)
  for (const s of starts.reverse()) {
    if (!out) tr.insertText(' '.repeat(size), base + s)
    else {
      const n = new RegExp(`^(?:\\t| {1,${size}})`).exec(text.slice(s))?.[0].length ?? 0
      if (n) tr.delete(base + s, base + s + n)
    }
  }
  view.dispatch(tr)
  return true
}
function onBackspace(view: EditorView): boolean {
  const { state } = view
  const { $from } = state.selection
  const before = $from.nodeBefore
  if (before?.type.name === 'wikiLink') {
    // 링크를 글자로 풀어 이어서 고칠 수 있게 한다
    view.dispatch(state.tr.replaceWith($from.pos - 1, $from.pos, state.schema.text(`[[${before.attrs['title']}`)))
    return true
  }
  if ($from.parentOffset > 0) return false
  const n = $from.parent
  if (n.type.name === 'heading') {
    view.dispatch(state.tr.setNodeMarkup($from.before(), state.schema.nodes['paragraph']!, {}))
    return true
  }
  if (n.type.name === 'codeBlock' && !n.content.size) {
    view.dispatch(state.tr.setNodeMarkup($from.before(), state.schema.nodes['paragraph']!, {}))
    return true
  }
  const li = closest($from, 'listItem')
  if (li && $from.index(li.depth) === 0) {
    // 체크 상자부터 떼고, 그다음 목록에서 나온다
    if (li.node.attrs['checked'] !== null) {
      view.dispatch(state.tr.setNodeMarkup(li.pos, null, { ...li.node.attrs, checked: null }))
      return true
    }
    return outdentItem(view)
  }
  if (['blockquote', 'callout'].includes($from.node(-1)?.type.name ?? '') && $from.index(-1) === 0) {
    // 첫 문단만 밖으로 꺼낸다
    const q = $from.node(-1)
    const at = $from.before(-1)
    const rest: PMNode[] = []
    q.forEach((c, _o, i) => void (i && rest.push(c)))
    const tr = state.tr.replaceWith(at, at + q.nodeSize, [n, ...(rest.length ? [q.type.create(q.attrs, rest)] : [])])
    view.dispatch(tr.setSelection(TextSelection.create(tr.doc, at + 1)).scrollIntoView())
    return true
  }
  if (n.type.name === 'detailsSummary' && !n.content.size) {
    const d = closest($from, 'details')!
    const body = d.node.child(1)
    const tr = state.tr.replaceWith(d.pos, d.pos + d.node.nodeSize, body.content)
    view.dispatch(tr.setSelection(Selection.near(tr.doc.resolve(d.pos + 1))))
    return true
  }
  return false
}

export const keys = (ctx: KeyContext): Plugin => {
  // Esc를 누른 바로 다음의 Tab은 받지 않는다. Tab을 들여쓰기에 쓰므로 키보드만으로 글에서 나갈 길을 둔다
  let leaving = false
  return new Plugin({
    props: {
      handleDOMEvents: {
        keydown(_view, e) {
          if (e.key === 'Shift') return false
          const leave = leaving && e.key === 'Tab' && !e.metaKey && !e.ctrlKey && !e.altKey
          leaving = false
          return leave
        },
        mousedown() {
          leaving = false
          return false
        }
      },
      handleKeyDown(view, e) {
        const done = onKeyDown(view, e, ctx)
        if (e.key === 'Escape' && !done && !e.isComposing) leaving = true
        return done
      },
      handleClickOn(view, _pos, n, at, e) {
        // 이미지와 수식 블록은 한 번 눌러 고른다
        if (n.type.name !== 'image' || !view.editable) return false
        view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, at)))
        e.preventDefault()
        return true
      }
    }
  })
}
export const runEditorCommand = (view: EditorView, id: string): boolean => {
  switch (id) {
    case 'bold': return applyMark(view, 'bold')
    case 'italic': return applyMark(view, 'italic')
    case 'strikethrough': return applyMark(view, 'strike')
    case 'code': return applyMark(view, 'code')
    case 'undo': undo(view.state, view.dispatch); return true
    case 'redo': redo(view.state, view.dispatch); return true
    default: return false
  }
}
