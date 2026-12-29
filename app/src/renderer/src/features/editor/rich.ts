/** TipTap 편집기 한 개. React 밖에서 만들고 문서를 통째로 바꿔 끼울 수 있다. */
import { tr } from '../../../../shared/i18n'
import { Editor, Extension, type EditorOptions } from '@tiptap/core'
import { gapCursor } from '@tiptap/pm/gapcursor'
import { dropCursor } from '@tiptap/pm/dropcursor'
import { history } from '@tiptap/pm/history'
import type { Node as PMNode } from '@tiptap/pm/model'
import { EditorState, type NodeSelection, Plugin, Selection, TextSelection } from '@tiptap/pm/state'
import type { EditorView } from '@tiptap/pm/view'
import { api } from '../../lib/api'
import { isFileLink } from '../../../../shared/file-link'
import { isBlankWho } from '../../../../shared/meeting'
import { hashLine, lineOfPlace, type Place } from '../../../../shared/places'
import { openFileLink } from '../../lib/file-link'
import { toastError } from '../../lib/toast'
import { useUi } from '../../lib/store'
import { clipboard, positions } from './clipboard'
import { unitAt } from './commands'
import { MarkdownDoc } from './engine'
import { canon } from './engine/canon'
import type { Layout } from './engine/where'
import { doneToday, inputRules, keys, type KeyContext } from './input'
import { find, hints, inlineDecorations, readSuggest, suggest, tidy } from './plugins'
import { schemaExtensions } from './schema'
import type { TocItem } from './index'
import { nodeViews, openWiki, reveal, wikiTarget, type Ctx } from './views'
import type { UiStore } from './ui'

export interface RichOptions {
  element: HTMLElement
  ui: UiStore
  entryId?: string
  /** 기록 링크가 모두 있는 기록을 가리킨다 */
  knownLinks?: boolean
  editable: boolean
  canToggle: () => boolean
  paragraphFocus: () => boolean
  keys: KeyContext
  onChange?: () => void
  onBlur?: () => void
}

export class Rich {
  readonly editor: Editor
  private md!: MarkdownDoc
  private readonly ctx: Ctx
  private readonly off: () => void

  constructor(private readonly o: RichOptions, markdown: string) {
    this.ctx = { entryId: o.entryId, ui: o.ui, canToggle: o.canToggle, doneToday: () => doneToday(o.keys), loading: true, knownLinks: o.knownLinks }
    const ctx = this.ctx
    const { ui } = o
    const behavior = Extension.create({
      name: 'behavior',
      priority: 2000,
      addInputRules: inputRules,
      addProseMirrorPlugins: () => [
        suggest(ui),
        keys(o.keys),
        positions(),
        clipboard({ entryId: o.entryId, toMarkdown: (n) => this.md.fragment(n) }),
        inlineDecorations(),
        hints({ paragraphFocus: o.paragraphFocus, editable: () => this.editor?.isEditable ?? o.editable }),
        find(),
        tidy(),
        history({ newGroupDelay: 600 }),
        gapCursor(),
        dropCursor({ width: 3, color: 'var(--accent-2)' }) as Plugin,
        new Plugin({ props: { nodeViews: nodeViews(ctx), handleDOMEvents: { mousedown: () => void ui.setState({ selecting: true }), click: (v, e) => onClick(v, e, o.entryId, ui) } } })
      ]
    })
    const options: Partial<EditorOptions> = {
      element: o.element,
      extensions: [...schemaExtensions, behavior],
      editable: o.editable,
      injectCSS: false,
      enableCoreExtensions: { clipboardTextSerializer: false },
      editorProps: { attributes: { class: 'prose', role: 'textbox', 'aria-multiline': 'true', 'aria-label': tr('본문') }, scrollThreshold: 64, scrollMargin: 72 },
      onTransaction: ({ transaction, editor }) => {
        ui.setState((s) => ({ tick: s.tick + 1 }))
        if (transaction.docChanged && editor.view) o.onChange?.()
      },
      onFocus: () => ui.setState({ focused: true }),
      onBlur: () => {
        ui.setState({ focused: false })
        o.onBlur?.()
      }
    }
    this.editor = new Editor(options)
    this.load(markdown)
    dropByHeight(this.view)
    const up = (): void => {
      if (ui.getState().selecting) ui.setState((s) => ({ selecting: false, tick: s.tick + 1 }))
    }
    window.addEventListener('mouseup', up)
    // 다른 기록이 생기거나 이름이 바뀌면 끊어진 링크 표시를 고친다
    let timer = 0
    const links = api.on('data:changed', ({ scope }) => {
      if (o.knownLinks || (scope !== 'entries' && scope !== 'all')) return
      clearTimeout(timer)
      timer = window.setTimeout(() => {
        for (const el of this.view.dom.querySelectorAll<HTMLElement>('.wiki'))
          wikiTarget(el.dataset['title']!).then((t) => el.toggleAttribute('data-missing', !t), () => {})
      }, 800)
    })
    this.off = () => {
      window.removeEventListener('mouseup', up)
      clearTimeout(timer)
      links()
    }
  }
  get view(): EditorView {
    return this.editor.view
  }
  /** 문서를 바꿔 끼운다. 실행 취소 기록은 비우고, 앞뒤로 같은 블록이 있으면 커서를 지킨다 */
  load(markdown: string): void {
    const { state } = this.editor
    const md = new MarkdownDoc(this.editor.schema, markdown)
    let doc = md.doc
    if (doc.lastChild?.type.name !== 'paragraph') doc = doc.copy(doc.content.addToEnd(this.editor.schema.nodes['paragraph']!.create()))
    const had = this.md !== undefined
    const at = had ? carry(state.doc, doc, state.selection.head) : 0
    this.md = md
    this.ctx.loading = true
    const next = EditorState.create({ doc, plugins: state.plugins })
    this.view.updateState(had ? next.apply(next.tr.setSelection(Selection.near(next.doc.resolve(Math.min(at, doc.content.size))))) : next)
    this.ctx.loading = false
    this.o.ui.setState((s) => ({ tick: s.tick + 1, suggest: null, popup: null }))
  }
  markdown(): string {
    return this.md.serialize(this.editor.state.doc)
  }
  /** 블록 몇 개를 Markdown으로 */
  fragment(nodes: Parameters<MarkdownDoc['fragment']>[0]): string {
    return this.md.fragment(nodes)
  }
  get source(): string {
    return this.md.source
  }
  layout(doc: PMNode): Layout {
    return this.md.layout(doc)
  }
  headings(): (TocItem & { pos: number })[] {
    const out: (TocItem & { pos: number })[] = []
    this.editor.state.doc.descendants((n, pos) => {
      if (n.type.name === 'heading') out.push({ id: `h${out.length}`, level: n.attrs['level'] as number, text: plain(n), pos })
      return !n.isTextblock && n.type.name !== 'table'
    })
    return out
  }
  jump(pos: number, focus = true): void {
    reveal(this.view, pos + 1)
    if (this.editor.isEditable && focus) {
      this.view.dispatch(this.view.state.tr.setSelection(TextSelection.near(this.view.state.doc.resolve(pos + 1))))
      this.view.focus()
    }
    const el = this.view.nodeDOM(pos)
    if (el instanceof HTMLElement) el.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }
  /** 제목에서 넘어온다. 새 회의처럼 첫 줄이 '참석자:'뿐이면 그 뒤에 이어 적게 한다 */
  enter(): void {
    const { doc, selection } = this.editor.state
    const first = doc.firstChild
    if (selection.to <= 1 && first?.isTextblock && isBlankWho(first.textContent)) this.view.dispatch(this.view.state.tr.setSelection(TextSelection.create(doc, 1 + first.content.size)))
    this.view.focus()
  }
  /** 글 끝에서 이어 쓴다. 화면의 선택만 옮기면 바쁜 컴퓨터에서는 초점을 받은 편집기가 커서를 맨 앞으로 되돌린다 */
  writeOn(): void {
    const { doc, tr } = this.editor.state
    const end = Selection.findFrom(doc.resolve(doc.content.size), -1, true)
    if (end) this.view.dispatch(tr.setSelection(end))
    this.view.focus()
  }
  /** 커서가 있는 블록의 원문 줄 번호 */
  line(): number {
    return this.lineAt(this.editor.state.selection.$from.index(0))
  }
  /** 최상위 블록의 원문 줄 번호 */
  lineAt(index: number): number {
    return this.md.lineOf(this.editor.state.doc, index)
  }
  toLine(line: number): void {
    const { doc } = this.editor.state
    let pos = 0
    for (let i = 0; i < doc.childCount; i++) {
      const next = pos + doc.child(i).nodeSize
      const src = this.md.sources.get(doc.child(i).attrs['sid'] as number)
      const after = i + 1 < doc.childCount ? this.md.sources.get(doc.child(i + 1).attrs['sid'] as number) : undefined
      if (src && src.line <= line && (!after || after.line > line)) {
        this.view.dispatch(this.view.state.tr.setSelection(Selection.near(doc.resolve(pos + 1))).scrollIntoView())
        return
      }
      pos = next
    }
  }
  /** 원문 줄에 해당하는 가장 안쪽 블록의 자리. 목록에서는 항목까지 내려간다 */
  posOf(line: number): number | null {
    return this.descend((from, _to, _start, lineOf) => {
      let at = -1
      from.forEach((c, _pos, i) => { if ((lineOf(c) ?? Number.POSITIVE_INFINITY) <= line) at = i })
      return at
    })?.pos ?? null
  }
  /** 문서를 위에서부터 한 칸씩 내려간다. pick이 고를 자식의 순서를 정하고, -1이면 멈춘다 */
  private descend(pick: (from: PMNode, to: PMNode, start: number, lineOf: (n: PMNode) => number | undefined) => number): { pos: number; line: number | undefined } | null {
    const text = this.markdown()
    const md = text === this.md.source ? this.md : new MarkdownDoc(this.editor.schema, text)
    const lineOf = (n: PMNode): number | undefined => md.sources.get(n.attrs['sid'] as number)?.line ?? (n.isTextblock || !n.firstChild ? undefined : lineOf(n.firstChild))
    // 고친 뒤라면 md는 새로 읽은 문서다. 구조가 같으므로 화면의 문서를 같은 순서로 따라 내려간다
    let [from, to] = [md.doc, this.editor.state.doc]
    let pos = -1
    let line: number | undefined
    let start = 0
    while (!to.isTextblock && to.type.name !== 'tableRow') {
      const at = pick(from, to, start, lineOf)
      if (at < 0 || at >= to.childCount || at >= from.childCount || to.child(at).type !== from.child(at).type) break
      for (let i = 0; i < at; i++) start += to.child(i).nodeSize
      ;[from, to] = [from.child(at), to.child(at)]
      pos = start++
      line = lineOf(from) ?? line
    }
    return pos < 0 ? null : { pos, line }
  }
  private rectOf(pos: number): DOMRect | null {
    const el = this.view.nodeDOM(pos)
    return el instanceof HTMLElement ? el.getBoundingClientRect() : null
  }
  /** 화면의 높이 y에 걸친 줄. 본문의 첫 줄이 y 아래에 있으면 null */
  placeAt(y: number): Place | null {
    if ((this.rectOf(0)?.top ?? y) >= y) return null
    const lines = this.markdown().split('\n')
    const hit = this.descend((from, to, start, lineOf) => {
      const at: number[] = []
      to.forEach((_c, offset) => at.push(start + offset))
      // 편집기가 끝에 붙인 빈 문단은 원문에 없다
      at.length = Math.min(at.length, from.childCount)
      // 접혀서 보이지 않는 칸으로는 내려가지 않는다
      if (!at.length || !this.rectOf(at[0]!)?.height) return -1
      let [lo, hi] = [0, at.length - 1]
      while (lo < hi) {
        const mid = (lo + hi) >> 1
        if ((this.rectOf(at[mid]!)?.bottom ?? 0) > y + 1) hi = mid
        else lo = mid + 1
      }
      // 빈 줄은 나중에 알아볼 수 없으므로 그 아래의 글을, 없으면 그 위의 글을 쓴다
      const blank = (i: number): boolean => { const n = lineOf(from.child(i)); return n !== undefined && !lines[n]?.trim() }
      let i = lo
      while (i < at.length && blank(i)) i++
      if (i === at.length) for (i = lo; i > 0 && blank(i); ) i--
      return i
    })
    if (hit?.line === undefined || !lines[hit.line]?.trim()) return null
    return { line: hit.line, part: partOf(y, this.rectOf(this.posOf(hit.line) ?? hit.pos)), hash: hashLine(lines[hit.line]!) }
  }
  /** 적어 둔 자리가 지금 화면의 어느 높이에 있는지 알려 주는 함수. 줄이 없어졌으면 null */
  seek(p: Place): (() => number | null) | null {
    const line = lineOfPlace(this.markdown(), p)
    if (line === null) return null
    let doc: PMNode | null = null
    let pos: number | null = null
    return () => {
      const { doc: now } = this.editor.state
      if (doc !== now) [doc, pos] = [now, this.posOf(line)]
      if (pos === null) return null
      let at = pos
      let r = this.rectOf(at)
      // 접힌 칸 안이면 접힌 칸의 머리로 간다
      while (!r?.height && now.resolve(at).depth > 0) r = this.rectOf((at = now.resolve(at).before()))
      return r && r.top + (r.height * p.part) / 1000
    }
  }
  /** 원문 줄로 가서 잠깐 칠한다. 접혀 있으면 편다 */
  showLine(line: number): void {
    const pos = this.posOf(line)
    if (pos === null) return
    reveal(this.view, pos + 1)
    if (this.editor.isEditable) {
      this.view.dispatch(this.view.state.tr.setSelection(Selection.near(this.view.state.doc.resolve(pos + 1))))
      this.view.focus()
    }
    const el = this.view.nodeDOM(pos)
    if (el instanceof HTMLElement) flash(el)
  }
  destroy(): void {
    this.off()
    this.editor.destroy()
  }
}
/** y가 그 칸의 어디쯤인지(0~1000) */
export const partOf = (y: number, r: { top: number; height: number } | null): number => (r?.height ? Math.round(Math.min(1, Math.max(0, (y - r.top) / r.height)) * 1000) : 0)
/** 찾아온 자리를 화면 가운데에 두고 잠깐 칠한다. 문서를 건드리지 않으려고 속성 대신 애니메이션을 쓴다 */
export function flash(el: HTMLElement): void {
  el.scrollIntoView({ block: 'center' })
  const color = 'color-mix(in srgb, var(--accent-2) 24%, transparent)'
  const on = { backgroundColor: color, boxShadow: `0 0 0 4px ${color}` }
  const off = { backgroundColor: 'transparent', boxShadow: '0 0 0 4px transparent' }
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  el.animate(still ? [on, on] : [on, { ...on, offset: 0.6 }, off], { id: 'spot', duration: 1500 })
}
/** 블록을 끌 때는 놓는 자리를 글자가 아니라 블록의 위아래 절반으로 정한다. 놓기와 안내선이 모두 posAtCoords를 쓴다 */
function dropByHeight(view: EditorView): void {
  const base = view.posAtCoords.bind(view)
  view.posAtCoords = (at) => {
    const hit = base(at)
    const held = (view.dragging as { node?: NodeSelection } | null)?.node
    if (!hit || !held?.node.isBlock) return hit
    const u = unitAt(view.state.doc, hit.pos)
    const dom = u && view.nodeDOM(u.pos)
    if (!u || !(dom instanceof HTMLElement)) return hit
    const r = dom.getBoundingClientRect()
    return { ...hit, pos: at.top < (r.top + r.bottom) / 2 ? u.pos : u.pos + u.node.nodeSize, inside: -1 }
  }
}
export function plain(n: PMNode): string {
  return n.textBetween(0, n.content.size, ' ', (c) => String(c.attrs['title'] ?? c.attrs['label'] ?? c.attrs['tex'] ?? c.attrs['alt'] ?? ' ')).trim()
}
/** 새 문서에서 옛 커서에 해당하는 자리. 앞이나 뒤에서 같은 블록이 이어지는 만큼 따라간다 */
function carry(old: PMNode, next: PMNode, pos: number): number {
  const at = old.resolve(pos).index(0)
  const same = (i: number, j: number): boolean => j >= 0 && j < next.childCount && canon(old.child(i)) === canon(next.child(j))
  let i = 0
  while (i <= at && i < old.childCount && same(i, i)) i++
  if (i > at) return pos
  // 커서 블록이 뒤쪽의 바뀌지 않은 부분에 있으면 뒤에서부터 센다
  const shift = next.childCount - old.childCount
  let j = old.childCount - 1
  while (j >= at && same(j, j + shift)) j--
  if (j < at) return pos + next.content.size - old.content.size
  let start = 0
  for (let k = 0; k < Math.min(i, next.childCount); k++) start += next.child(k).nodeSize
  return start + 1
}
function onClick(view: EditorView, e: MouseEvent, entryId: string | undefined, ui: UiStore): boolean {
  const el = (e.target as Element | null)?.closest?.('a, .tag, .project, [data-src]')
  if (!el || !view.dom.contains(el)) return false
  const mod = e.metaKey || e.ctrlKey
  if (el.localName === 'a') {
    e.preventDefault()
    // 편집 중에는 커서를 놓기 위한 누르기와 구분한다
    if (view.editable && !mod && !el.closest('.html')) return false
    const href = el.getAttribute('href') ?? ''
    if (/^(?:https?:|mailto:)/i.test(href)) api.app.openExternal(href).catch(toastError)
    else if (isFileLink(href)) openFileLink(href).catch(toastError)
    else if (href.startsWith('#')) jumpAnchor(view, decodeURIComponent(href.slice(1)))
    else if (href) openWiki(href, entryId, mod).catch(toastError)
    return true
  }
  if (el.classList.contains('project') && (mod || !view.editable)) {
    useUi.getState().open({ type: 'collection', scope: `project:${el.getAttribute('data-project')}` })
    return true
  }
  // 가를 수 없는 표시는 커서를 그 끝에 두고 목록을 연다
  if (el.classList.contains('many') && mod && view.editable) {
    const at = view.posAtDOM(el, 0) + (el.textContent?.length ?? 0)
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, at)))
    view.focus()
    ui.setState({ suggest: readSuggest(view.state) })
    return true
  }
  if (el.classList.contains('tag') && el.hasAttribute('data-tag') && (mod || !view.editable)) {
    useUi.getState().open({ type: 'collection', scope: `tag:${el.getAttribute('data-tag')!.toLowerCase()}` })
    return true
  }
  return false
}
/** 구버전 목차 링크: 소문자, 공백은 '-', '. , : ( )' 제거 */
export const slug = (t: string): string => t.toLowerCase().replace(/[.,:()]/g, '').replace(/\s+/g, '-')
export function jumpAnchor(view: EditorView, id: string): void {
  let done = false
  view.state.doc.descendants((n, pos) => {
    if (done) return false
    if (n.type.name === 'heading' && slug(plain(n)) === slug(id)) {
      done = true
      reveal(view, pos + 1)
      const el = view.nodeDOM(pos)
      if (el instanceof HTMLElement) el.scrollIntoView({ block: 'start', behavior: 'smooth' })
    }
    return !n.isTextblock
  })
}
