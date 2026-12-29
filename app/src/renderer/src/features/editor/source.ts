/** Markdown 원문 편집기 (CodeMirror 6). 줄마다 원래 개행을 따로 들고 있어 CRLF가 섞인 글도 그대로 저장한다. */
import { tr } from '../../../../shared/i18n'
import { defaultKeymap, history, historyKeymap, indentLess, indentMore, invertedEffects, redo, undo } from '@codemirror/commands'
import { markdown, markdownKeymap } from '@codemirror/lang-markdown'
import { defaultHighlightStyle, HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { closeSearchPanel, findNext, findPrevious, getSearchQuery, openSearchPanel, replaceAll, replaceNext, search, SearchQuery, setSearchQuery } from '@codemirror/search'
import { Compartment, EditorSelection, EditorState, Prec, StateEffect, StateField } from '@codemirror/state'
import { drawSelection, EditorView, highlightActiveLine, keymap, type ViewUpdate } from '@codemirror/view'
import { isBlankWho } from '../../../../shared/meeting'
import { hashLine, lineOfPlace, type Place } from '../../../../shared/places'
import { parseSource } from './engine/blocks'
import { dominantEol, splitLines } from './engine/lines'
import { commandOf, type KeyContext } from './input'
import type { FindOptions } from './plugins'
import { flash, partOf } from './rich'
import type { TocItem } from './index'

const restoreEols = StateEffect.define<readonly string[]>()
/** 줄마다의 개행. 마지막 줄은 빈 문자열 */
const eolField = (init: readonly string[], fallback: string): StateField<readonly string[]> =>
  StateField.define<readonly string[]>({
    create: () => init,
    update(cur, tr) {
      if (!tr.docChanged) return cur
      // 실행 취소로 돌아가면 그때의 개행도 되살린다
      for (const e of tr.effects) if (e.is(restoreEols) && e.value.length === tr.newDoc.lines) return e.value
      const out = [...cur]
      const parts: [number, number, number][] = []
      tr.changes.iterChanges((fa, ta, fb, tb) => {
        const a = tr.startState.doc.lineAt(fa).number - 1
        parts.push([a, tr.startState.doc.lineAt(ta).number - 1 - a, tr.newDoc.lineAt(tb).number - tr.newDoc.lineAt(fb).number])
      })
      for (const [at, gone, added] of parts.reverse()) out.splice(at, gone, ...new Array<string>(added).fill(fallback))
      return out
    }
  })

/** 기본 색칠 규칙의 고정 색을 테마 변수로 바꾼다 */
const COLORS: Record<string, string> = {
  '#404740': 'var(--syn-comment)', '#708': 'var(--syn-keyword)', '#219': 'var(--text-muted)', '#164': 'var(--syn-number)', '#a11': 'var(--syn-string)', '#e40': 'var(--syn-number)',
  '#00f': 'var(--syn-function)', '#30a': 'var(--syn-function)', '#085': 'var(--syn-type)', '#167': 'var(--syn-type)', '#256': 'var(--syn-type)', '#00c': 'var(--syn-function)', '#940': 'var(--syn-comment)', '#f00': 'var(--danger)'
}
const style = HighlightStyle.define(
  defaultHighlightStyle.specs.map((spec) => ({ ...spec, ...(spec['color'] ? { color: COLORS[spec['color'] as string] ?? 'inherit' } : {}), ...(spec['textDecoration'] === 'underline' ? { textDecoration: 'none', color: spec['fontWeight'] ? 'inherit' : 'var(--text-accent)' } : {}) }))
)

export interface SourceOptions {
  element: HTMLElement
  editable: boolean
  wrap: boolean
  tabSize: number
  spellcheck: boolean
  keys: KeyContext
  onChange: () => void
  onBlur: () => void
}
export class Source {
  readonly view: EditorView
  private eols: StateField<readonly string[]>
  private readonly wrap = new Compartment()
  private readonly editable = new Compartment()
  private readonly misc = new Compartment()
  private quiet = false
  /** 바뀐 글의 자리를 따라가는 쪽 */
  onEdit: ((u: ViewUpdate) => void) | null = null

  constructor(private readonly o: SourceOptions, text: string) {
    this.eols = this.field(text)
    this.view = new EditorView({ parent: o.element, state: this.state(text) })
  }
  private field(text: string): StateField<readonly string[]> {
    const lines = splitLines(text)
    const eols = lines.map((l) => l.e)
    if (!eols.length || eols.at(-1)) eols.push('')
    return eolField(eols, dominantEol(text))
  }
  private state(text: string): EditorState {
    const { o } = this
    const field = this.eols
    return EditorState.create({
      doc: text,
      extensions: [
        field,
        invertedEffects.of((tr) => (tr.docChanged ? [restoreEols.of(tr.startState.field(field))] : [])),
        history(),
        drawSelection(),
        highlightActiveLine(),
        markdown(),
        syntaxHighlighting(style),
        // 찾기 화면은 편집기 공용 막대를 쓴다
        search({ createPanel: () => ({ dom: document.createElement('div') }) }),
        Prec.highest(EditorView.domEventHandlers({ keydown: (e, view) => this.keydown(e, view), blur: () => o.onBlur() })),
        keymap.of([{ key: 'Tab', run: indentMore, shift: indentLess }, ...markdownKeymap, ...defaultKeymap, ...historyKeymap]),
        this.wrap.of(o.wrap ? EditorView.lineWrapping : []),
        this.editable.of(EditorView.editable.of(o.editable)),
        this.misc.of([EditorState.tabSize.of(o.tabSize), EditorView.contentAttributes.of({ spellcheck: String(o.spellcheck), 'aria-label': tr('Markdown 원문') })]),
        EditorView.updateListener.of((u) => {
          if (!u.docChanged || this.quiet) return
          this.onEdit?.(u)
          o.onChange()
        })
      ]
    })
  }
  private keydown(e: KeyboardEvent, view: EditorView): boolean {
    if (e.isComposing) return false
    const id = commandOf(e, this.o.keys.settings())
    if (!id) return false
    if (id === 'undo' || id === 'redo') {
      e.preventDefault()
      return (id === 'undo' ? undo : redo)(view) || true
    }
    if (!this.o.keys.command(id)) return false
    e.preventDefault()
    return true
  }
  text(): string {
    const { doc } = this.view.state
    const eols = this.view.state.field(this.eols)
    let out = ''
    let i = 0
    for (const line of doc.iterLines()) out += line + (eols[i++] ?? '')
    return out
  }
  load(text: string): void {
    const line = this.line()
    this.quiet = true
    this.eols = this.field(text)
    this.view.setState(this.state(text))
    this.quiet = false
    this.toLine(line, false)
  }
  configure(o: { editable: boolean; wrap: boolean; tabSize: number; spellcheck: boolean }): void {
    Object.assign(this.o, o)
    this.view.dispatch({
      effects: [
        this.wrap.reconfigure(o.wrap ? EditorView.lineWrapping : []),
        this.editable.reconfigure(EditorView.editable.of(o.editable)),
        this.misc.reconfigure([EditorState.tabSize.of(o.tabSize), EditorView.contentAttributes.of({ spellcheck: String(o.spellcheck), 'aria-label': tr('Markdown 원문') })])
      ]
    })
  }
  line(): number {
    return this.view.state.doc.lineAt(this.view.state.selection.main.head).number - 1
  }
  toLine(line: number, scroll = true): void {
    const l = this.view.state.doc.line(Math.max(1, Math.min(this.view.state.doc.lines, line + 1)))
    this.view.dispatch({ selection: { anchor: l.from }, effects: scroll ? EditorView.scrollIntoView(l.from, { y: 'start', yMargin: 64 }) : [] })
  }
  placeAt(y: number): Place | null {
    const { state, documentTop } = this.view
    if (documentTop >= y) return null
    const b = this.view.lineBlockAtHeight(y + 1 - documentTop)
    let l = state.doc.lineAt(b.from)
    const blank = !l.text.trim()
    while (!l.text.trim() && l.number < state.doc.lines) l = state.doc.line(l.number + 1)
    return l.text.trim() ? { line: l.number - 1, part: blank ? 0 : partOf(y, { top: documentTop + b.top, height: b.height }), hash: hashLine(l.text) } : null
  }
  seek(p: Place): (() => number | null) | null {
    const line = lineOfPlace(this.view.state.doc.toString(), p)
    if (line === null) return null
    return () => {
      const { state, documentTop } = this.view
      if (line >= state.doc.lines) return null
      const b = this.view.lineBlockAt(state.doc.line(line + 1).from)
      return documentTop + b.top + (b.height * p.part) / 1000
    }
  }
  /** 글 끝에서 이어 쓴다 */
  writeOn(): void {
    this.view.dispatch({ selection: { anchor: this.view.state.doc.length } })
    this.view.focus()
  }
  showLine(line: number): void {
    this.toLine(line)
    this.view.focus()
    // 줄은 화면에 들어온 뒤에야 그려진다
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (!this.view.dom.isConnected) return
      const { node } = this.view.domAtPos(this.view.state.selection.main.head)
      const el = (node instanceof Element ? node : node.parentElement)?.closest<HTMLElement>('.cm-line')
      if (el) flash(el)
    }))
  }
  headings(): (TocItem & { pos: number })[] {
    const out: (TocItem & { pos: number })[] = []
    for (const b of parseSource(this.text())) if (b.k === 'heading') out.push({ id: `h${out.length}`, level: b.level, text: b.text.replace(/[*_`~]/g, '').trim(), pos: b.s })
    return out
  }
  /** 선택한 글을 표시로 감싸거나, 이미 감싸져 있으면 푼다 */
  wrapWith(mark: string): void {
    const { state } = this.view
    this.view.dispatch(
      state.changeByRange((r) => {
        const n = mark.length
        const inner = state.sliceDoc(r.from, r.to)
        if (state.sliceDoc(r.from - n, r.from) === mark && state.sliceDoc(r.to, r.to + n) === mark)
          return { changes: [{ from: r.from - n, to: r.from }, { from: r.to, to: r.to + n }], range: EditorSelection.range(r.from - n, r.to - n) }
        return { changes: { from: r.from, to: r.to, insert: mark + inner + mark }, range: EditorSelection.range(r.from + n, r.to + n) }
      })
    )
  }
  enter(): void {
    const { doc, selection } = this.view.state
    const first = doc.line(1)
    if (selection.main.to === 0 && isBlankWho(first.text)) this.view.dispatch({ selection: { anchor: first.to } })
    this.view.focus()
  }
  insert(text: string): void {
    this.view.dispatch(this.view.state.replaceSelection(text))
    this.view.focus()
  }

  history(id: 'undo' | 'redo'): void {
    ;(id === 'undo' ? undo : redo)(this.view)
  }

  // ── 찾기 ──
  find(o: FindOptions): void {
    if (!getSearchQuery(this.view.state).valid || !this.searching) openSearchPanel(this.view)
    this.searching = true
    this.view.dispatch({ effects: setSearchQuery.of(new SearchQuery({ search: o.text, replace: o.replace, caseSensitive: o.caseSensitive, regexp: o.regex, wholeWord: o.word && !o.regex, literal: !o.regex })) })
  }
  private searching = false
  matches(): { count: number; index: number } {
    const q = getSearchQuery(this.view.state)
    if (!q.valid || !q.search) return { count: 0, index: -1 }
    const at = this.view.state.selection.main
    let count = 0
    let index = -1
    const it = q.getCursor(this.view.state)
    for (let r = it.next(); !r.done && count < 5000; r = it.next()) {
      if (r.value.from === at.from && r.value.to === at.to) index = count
      count++
    }
    return { count, index }
  }
  next(dir: 1 | -1): void {
    ;(dir > 0 ? findNext : findPrevious)(this.view)
  }
  replace(all: boolean): void {
    ;(all ? replaceAll : replaceNext)(this.view)
  }
  closeFind(): void {
    this.searching = false
    closeSearchPanel(this.view)
  }
  destroy(): void {
    this.view.destroy()
  }
}
