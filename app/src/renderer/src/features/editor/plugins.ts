/** 화면 장식과 문서 정돈 플러그인 */
import { lang, tr } from '../../../../shared/i18n'
import type { Node as PMNode } from '@tiptap/pm/model'
import { Plugin, PluginKey, type EditorState, type Transaction } from '@tiptap/pm/state'
import { canJoin } from '@tiptap/pm/transform'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { knownMarks, type ProjectMarks } from '../../../../shared/project-line'
import { repeatRule, SHIFTS } from '../../../../shared/repeat'
import { SHIFT_LABEL, showRule } from '../../../../shared/repeat-words'
import { readDone } from '../../../../shared/task-done'
import { OTHER_DATE, OTHER_KIND } from '../../../../shared/task-scan'
import { headEnd, personLabel, taskParts } from '../../../../shared/task-time'
import { isDecision } from '../../../../shared/text'
import { dateWithin, dueLabel, shortDate } from '../../lib/format'
import { onLang } from '../../lib/lang'
import { onProjects } from '../../lib/queries'
import { doneIn } from './engine/done'
import { projectSpans, type Span } from './project-chips'
import { highlight, whenColored } from './render'
import { isTask, readLine } from './task-words'
import type { SuggestKind, SuggestQuery, UiStore } from './ui'

/** 이번 트랜잭션들이 바꾼 범위 (새 문서 기준) */
export function changedRange(trs: readonly Transaction[]): { from: number; to: number } | null {
  let from = Infinity
  let to = -1
  for (const tr of trs)
    for (let i = 0; i < tr.mapping.maps.length; i++) {
      const map = tr.mapping.maps[i]!
      if (to >= 0) {
        from = map.map(from, -1)
        to = map.map(to, 1)
      }
      map.forEach((_a, _b, s, e) => {
        from = Math.min(from, s)
        to = Math.max(to, e)
      })
    }
  return to < 0 ? null : { from, to }
}

// ── 태그 · 마감일 · 코드 색 ──
const TAG = /(^|[\s(])#((?=[^\s#]*[\p{L}_])[\p{L}\p{N}_/-]+)/gu
const DUE = /(^|\s)>(\d{4}-\d{2}-\d{2})\s*$/
const specs = new WeakMap<PMNode, { marks: ProjectMarks; out: Span[] }>()
/** 블록 하나의 장식. 같은 노드이고 프로젝트가 그대로면 다시 계산하지 않는다 */
function decorate(n: PMNode): Span[] {
  const marks = knownMarks()
  const hit = specs.get(n)
  if (hit?.marks === marks) return hit.out
  const out: Span[] = []
  if (n.type.name === 'codeBlock') {
    const colors = highlight(n.textContent, n.attrs['info'] as string)
    // 색칠 규칙을 읽는 중이다. 다 읽으면 다시 부르므로 기억해 두지 않는다
    if (!colors) return out
    for (const [a, b, cls] of colors) out.push([a, b, { class: cls }])
  } else if (n.type.name !== 'rawBlock')
    n.forEach((c, at, i) => {
      if (!c.isText || c.marks.some((m) => m.type.name === 'code' || m.type.name === 'link')) return
      const t = c.text!
      if (!t.includes('#')) return
      const first = i === 0 || n.child(i - 1).type.name === 'hardBreak'
      const projects = projectSpans(t, first, n.type.name === 'heading')
      for (const [a, b, attrs] of projects) out.push([at + a, at + b, attrs])
      for (const m of t.matchAll(TAG)) {
        const from = m.index + m[1]!.length
        // 프로젝트로 읽은 자리는 태그가 아니다
        if ((m.index || first || m[1]) && !projects.some(([a, b]) => from < b && m.index + m[0].length > a)) out.push([at + from, at + m.index + m[0].length, { class: 'tag', 'data-tag': m[2]! }])
      }
    })
  specs.set(n, { marks, out })
  return out
}
/** 할 일의 첫 줄에 적은 맡긴 사람 */
function personOf(doc: PMNode, n: PMNode, pos: number): Decoration[] {
  if (!n.textContent.includes('@') || !isTask(doc, pos)) return []
  let end = n.content.size
  n.forEach((c, at) => void (c.type.name === 'hardBreak' && (end = Math.min(end, at))))
  const text = n.textBetween(0, end, undefined, '\ufffc')
  const { person } = taskParts(readDone(text.replace(DUE, '')).text)
  if (!person) return []
  const at = text.lastIndexOf(`@${person}`)
  const to = at + person.length + 1
  return n.rangeHasMark(at, to, doc.type.schema.marks['code']!) ? [] : [Decoration.inline(pos + 1 + at, pos + 1 + to, { class: 'person', ...(personLabel(person) !== person && { 'data-text': `@${personLabel(person)}` }) })]
}
/** 정한 것 상자의 첫 문단에서 둘째 줄부터는 설명이다 */
function detailOf(doc: PMNode, n: PMNode, pos: number): Decoration[] {
  const $p = doc.resolve(pos)
  const box = $p.parent
  if (box.type.name !== 'callout' || $p.index() !== 0 || box.attrs['kind'] !== 'SUCCESS' || !isDecision(box.attrs['title'] as string)) return []
  let from = -1
  n.forEach((c, at) => void (from < 0 && c.type.name === 'hardBreak' && (from = at + 1)))
  return from < 0 ? [] : [Decoration.inline(pos + 1 + from, pos + 1 + n.content.size, { class: 'detail' })]
}
/** 마감일은 할 일의 첫 줄 끝에서만 표시한다 */
function dueOf(doc: PMNode, n: PMNode, pos: number): Decoration[] {
  let line = n.childCount
  n.forEach((c, _p, i) => void (c.type.name === 'hardBreak' && (line = Math.min(line, i))))
  const last = line ? n.child(line - 1) : null
  const d = last?.isText && !last.marks.some((m) => m.type.name === 'code') ? DUE.exec(last.text!) : null
  if (!d) return []
  if (!isTask(doc, pos)) return []
  const li = doc.resolve(pos).parent
  let at = pos + 1 + d.index + d[1]!.length
  for (let i = 0; i < line - 1; i++) at += n.child(i).nodeSize
  const left = li.attrs['checked'] !== ' ' ? null : dueLabel(d[2]!)
  // 마감일에 끝냈으면 같은 날짜를 두 번 보이지 않는다
  const same = left ? undefined : doneIn(n)?.on === d[2]
  const rule = repeatRule(last!.text!.slice(0, d.index))
  const out = [Decoration.inline(at, at + 11, { class: 'due', 'data-date': d[2]!, 'data-text': shortDate(d[2]!) + (left?.late ? ` · ${left.text}` : ''), ...(left && { 'data-label': left.text, ...(left.late && { 'data-late': '' }) }), ...(same && { 'data-same': '' }) })]
  // 괄호까지 함께 표시한다. 규칙은 늘 한국어로 적으므로(shared/repeat-words) 다른 언어의 화면에서는 옮겨 보인다
  const said = (text: string): Record<string, string> => ({ class: 'repeat', ...(lang() !== 'ko' && { 'data-text': `(${text})` }) })
  if (rule) {
    out.push(Decoration.inline(at - d[1]!.length - rule.length - 2, at - d[1]!.length, said(showRule(rule))))
    const { text } = readDone(n.textBetween(0, at - pos - 1, undefined, '\ufffc').slice(0, -d[1]!.length))
    const { shift } = taskParts(text)
    const end = pos + 1 + headEnd(text)
    if (shift) out.push(Decoration.inline(end - SHIFTS[shift].length - 2, end, said(tr(SHIFT_LABEL[shift]))))
  }
  return out
}
/** 다른 앱이 적은 날짜는 읽기 쉬운 말로 보인다. 할 일 화면에는 모이지 않으므로 앱의 마감일과 다른 모양으로 둔다 */
function otherDates(doc: PMNode, n: PMNode, pos: number): Decoration[] {
  if (!/📅|⏳|🛫/u.test(n.textContent) || !isTask(doc, pos)) return []
  const out: Decoration[] = []
  n.forEach((c, at) => {
    if (!c.isText || c.marks.some((m) => m.type.name === 'code')) return
    for (const m of c.text!.matchAll(OTHER_DATE)) {
      const from = pos + 1 + at + m.index
      const kind = tr(OTHER_KIND[m[1]!]!)
      out.push(Decoration.inline(from, from + m[0].length, {
        class: 'due other', 'data-text': `${kind} ${dateWithin(m[2]!)}`,
        title: tr('{kind} {date}. 할 일 화면에 모으려면 줄 끝에 >{date}처럼 적습니다.', { kind, date: m[2]! })
      }))
    }
  })
  return out
}
/** 끝낸 날. 끝나지 않은 줄에 남은 날짜는 적힌 그대로 옅게만 보인다 */
function finishedOf(doc: PMNode, n: PMNode, pos: number): Decoration[] {
  if (!n.textContent.includes('✅') || !isTask(doc, pos)) return []
  const s = doneIn(n)
  if (!s) return []
  const from = s.to - n.textBetween(s.from, s.to).trimStart().length
  return [Decoration.inline(pos + 1 + from, pos + 1 + s.to, { class: 'finished', ...(doc.resolve(pos).parent.attrs['checked'] !== ' ' && { 'data-text': tr('{date} 끝냄', { date: dateWithin(s.on) }) }) })]
}
const collect = (doc: PMNode, from: number, to: number): { decos: Decoration[]; blocks: [number, number][] } => {
  const decos: Decoration[] = []
  const blocks: [number, number][] = []
  doc.nodesBetween(from, to, (n, pos) => {
    if (!n.isTextblock) return true
    blocks.push([pos, pos + n.nodeSize])
    for (const [a, b, attrs] of decorate(n)) decos.push(Decoration.inline(pos + 1 + a, pos + 1 + b, attrs))
    decos.push(...dueOf(doc, n, pos), ...otherDates(doc, n, pos), ...personOf(doc, n, pos), ...finishedOf(doc, n, pos), ...detailOf(doc, n, pos))
    return false
  })
  return { decos, blocks }
}
const inlineKey = new PluginKey<DecorationSet>('inlineDecorations')
export const inlineDecorations = (): Plugin =>
  new Plugin<DecorationSet>({
    key: inlineKey,
    state: {
      init: (_c, s) => DecorationSet.create(s.doc, collect(s.doc, 0, s.doc.content.size).decos),
      apply(tr, set, _o, s) {
        if (tr.getMeta(inlineKey)) return DecorationSet.create(s.doc, collect(s.doc, 0, s.doc.content.size).decos)
        if (!tr.docChanged) return set
        const r = changedRange([tr])
        const next = set.map(tr.mapping, tr.doc)
        if (!r) return next
        const { decos, blocks } = collect(s.doc, Math.max(0, r.from - 1), Math.min(s.doc.content.size, r.to + 1))
        const old = blocks.flatMap(([a, b]) => next.find(a, b))
        return next.remove(old).add(s.doc, decos)
      }
    },
    props: { decorations: (s) => inlineKey.getState(s) },
    // 색칠 규칙을 다 읽었거나 언어나 프로젝트가 바뀌면 다시 그린다
    view: (v) => {
      const stops = [whenColored, onLang, onProjects].map((when) => when(() => v.dispatch(v.state.tr.setMeta(inlineKey, true))))
      return { destroy: () => { for (const stop of stops) stop() } }
    }
  })

// ── 안내 문구와 단락 포커스 ──
export const hints = (o: { paragraphFocus: () => boolean; editable: () => boolean }): Plugin =>
  new Plugin({
    props: {
      decorations(s) {
        const { $from, empty } = s.selection
        const out: Decoration[] = []
        const n = $from.parent
        if (o.editable() && empty && n.isTextblock && !n.content.size) {
          const top = $from.depth === 1
          const text =
            n.type.name === 'heading' ? tr('제목 {n}', { n: n.attrs['level'] as number })
            : n.type.name === 'detailsSummary' ? tr('토글 제목')
            : n.type.name === 'paragraph' && $from.node(-1).type.name === 'listItem' ? ($from.node(-1).attrs['checked'] === null ? tr('목록') : tr('할 일@@하나'))
            : n.type.name === 'paragraph' && top ? tr("글을 쓰거나 '/'로 블록 넣기")
            : ''
          if (text) out.push(Decoration.node($from.before(), $from.after(), { class: 'hint', 'data-hint': text }))
        }
        // 마감일은 쓰고 있는 줄에서만 원문(>날짜)으로 보인다
        const item = n.isTextblock && $from.depth > 1 && $from.node(-1).type.name === 'listItem'
        // 목록이 아닌 줄의 프로젝트 조각도 고치는 동안에는 적힌 글로 보인다
        if (!item && n.isTextblock && n.content.size && n.textContent.includes('#')) out.push(Decoration.node($from.before(), $from.after(), { class: 'here' }))
        if (item) {
          // 적어 둔 '내일 14시'를 알아들었다는 것을 줄 끝에 옅게 알린다. 본문에는 넣지 않는다
          const read = o.editable() && $from.node(-1).attrs['checked'] === ' ' ? readLine(s, $from.end()) : null
          out.push(Decoration.node($from.before(), $from.after(), { class: 'here', ...(read?.label && { 'data-read': `> ${read.label}` }) }))
        }
        if (o.paragraphFocus() && $from.depth) out.push(Decoration.node($from.before(1), $from.after(1), { class: 'current' }))
        return out.length ? DecorationSet.create(s.doc, out) : null
      }
    }
  })

// ── 문서 정돈 ──
const JOINABLE = new Set(['bulletList', 'orderedList'])
/** 편집으로 나란해진 같은 목록을 합치고, 문서 끝에는 글을 이어 쓸 빈 문단을 둔다 */
export const tidy = (): Plugin =>
  new Plugin({
    appendTransaction(trs, _old, s) {
      if (!trs.some((t) => t.docChanged)) return null
      const tr = s.tr
      const r = changedRange(trs)
      if (r) {
        const joins = new Set<number>()
        const scan = (parent: PMNode, start: number): void => {
          let pos = start
          for (let i = 0; i < parent.childCount; i++) {
            const c = parent.child(i)
            const next = i + 1 < parent.childCount ? parent.child(i + 1) : null
            const end = pos + c.nodeSize
            if (next && end >= r.from - 1 && end <= r.to + 1 && JOINABLE.has(c.type.name) && next.type === c.type && next.attrs['marker'] === c.attrs['marker'] && canJoin(s.doc, end)) joins.add(end)
            if (end >= r.from - 1 && pos <= r.to + 1 && !c.isTextblock && !c.isLeaf) scan(c, pos + 1)
            if (pos > r.to + 1) break
            pos = end
          }
        }
        scan(s.doc, 0)
        for (const at of [...joins].sort((a, b) => b - a)) tr.join(at)
      }
      const last = tr.doc.lastChild
      if (last && last.type.name !== 'paragraph') tr.insert(tr.doc.content.size, s.schema.nodes['paragraph']!.create())
      return tr.docChanged ? tr : null
    }
  })

// ── 자동 완성 ──
const RULES: [SuggestKind, RegExp][] = [
  ['wiki', /\[\[([^[\]\n\ufffc]{0,200})$/],
  ['block', /\(\(([^()\n\ufffc]{0,100})$/],
  ['slash', /(?:^|[\s\ufffc])\/([^\s/\ufffc]{0,20})$/],
  ['tag', /(?:^|[\s(])#([^\s#\ufffc.,;:!?()[\]{}'"`]{1,50})$/],
  ['date', /(?:^|\s)@([^\s@\ufffc]{0,15})$/],
  ['due', /\s>([^\s>\ufffc]{0,15})$/],
  // '@김 대'처럼 띄어 쓴 이름. 할 일에서만 본다
  ['date', /(?:^|\s)@([^\s@\ufffc]{1,10} [^\s@\ufffc]{1,10})$/]
]
export function readSuggest(s: EditorState): SuggestQuery | null {
  const { $from, empty } = s.selection
  const p = $from.parent
  if (!empty || !p.isTextblock || p.type.spec.code) return null
  if (($from.nodeBefore?.marks ?? []).some((m) => m.type.name === 'code')) return null
  const before = p.textBetween(Math.max(0, $from.parentOffset - 220), $from.parentOffset, undefined, '\ufffc')
  for (const [kind, re] of RULES) {
    const m = re.exec(before)
    if (!m) continue
    const inTask = $from.depth > 1 && $from.node(-1).type.name === 'listItem' && $from.node(-1).attrs['checked'] !== null
    if ((kind === 'due' || (kind === 'date' && m[1]!.includes(' '))) && !inTask) continue
    // 바꿔 넣을 범위는 여는 기호부터다
    const open = m[1]!.length + (kind === 'wiki' || kind === 'block' ? 2 : 1)
    return { kind, query: m[1]!, from: $from.pos - open, to: $from.pos, ...(kind === 'date' && inTask && { inTask }) }
  }
  return null
}
/** 커서 앞 글자를 읽어 목록만 갱신한다. 본문 DOM을 건드리지 않아 한글 조합을 방해하지 않는다 */
export const suggest = (ui: UiStore): Plugin => {
  let dismissed = -1
  return new Plugin({
    view: () => ({
      update(view, prev) {
        const { suggest: cur } = ui.getState()
        const typed = prev.doc !== view.state.doc
        if (!typed && prev.selection.eq(view.state.selection)) return
        const next = view.editable ? readSuggest(view.state) : null
        if (!next || next.from !== dismissed) dismissed = -1
        // 글자를 칠 때만 새로 열린다. 커서를 옮기기만 해서는 열리지 않는다
        const show = next && next.from !== dismissed && (typed || cur?.from === next.from) ? next : null
        if (show?.query !== cur?.query || show?.from !== cur?.from || show?.kind !== cur?.kind || show?.to !== cur?.to) ui.setState({ suggest: show })
      }
    }),
    props: {
      handleKeyDown(_view, e) {
        const cur = ui.getState().suggest
        if (!cur || e.isComposing) return false
        if (e.key !== 'Escape') return ui.getState().onKey?.(e) ?? false
        dismissed = cur.from
        ui.setState({ suggest: null })
        return true
      }
    }
  })
}

// ── 찾기 ──
export interface FindOptions {
  text: string
  replace: string
  caseSensitive: boolean
  word: boolean
  regex: boolean
}
export interface FindMatch {
  from: number
  to: number
  /** 위키링크처럼 통째로 다루는 조각 */
  atom: boolean
}
export interface FindState {
  options: FindOptions | null
  re: RegExp | null
  matches: FindMatch[]
  index: number
  decos: DecorationSet
}
export function findRegExp(o: FindOptions | null): RegExp | null {
  if (!o?.text) return null
  try {
    const src = o.regex ? o.text : o.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    // \b는 한글 경계를 모르므로 앞뒤 글자를 직접 본다
    return new RegExp(o.word && !o.regex ? `(?<![\\p{L}\\p{N}_])(?:${src})(?![\\p{L}\\p{N}_])` : src, `gmu${o.caseSensitive ? '' : 'i'}`)
  } catch {
    return null
  }
}
const ATOM_TEXT: Record<string, string> = { wikiLink: 'title', fileLink: 'label', image: 'alt', math: 'tex', mathBlock: 'tex', rawInline: 'raw' }
const MAX_MATCHES = 5000
export function search(doc: PMNode, re: RegExp): FindMatch[] {
  const out: FindMatch[] = []
  doc.descendants((n, pos) => {
    if (out.length >= MAX_MATCHES) return false
    const attr = ATOM_TEXT[n.type.name]
    if (attr) {
      re.lastIndex = 0
      if (re.test(n.attrs[attr] as string)) out.push({ from: pos, to: pos + n.nodeSize, atom: true })
      return false
    }
    if (!n.isTextblock) return true
    const text = n.textBetween(0, n.content.size, undefined, (c) => (c.type.name === 'hardBreak' ? '\n' : '\ufffc'))
    for (const m of text.matchAll(re)) if (m[0]) out.push({ from: pos + 1 + m.index, to: pos + 1 + m.index + m[0].length, atom: false })
    return true
  })
  return out.sort((a, b) => a.from - b.from)
}
export const findKey = new PluginKey<FindState>('find')
const NONE: FindState = { options: null, re: null, matches: [], index: -1, decos: DecorationSet.empty }
export type FindMeta = { options: FindOptions | null; at?: number } | { index: number }
export const find = (): Plugin =>
  new Plugin<FindState>({
    key: findKey,
    state: {
      init: () => NONE,
      apply(tr, cur, _o, s) {
        const meta = tr.getMeta(findKey) as FindMeta | undefined
        if (!meta && (!tr.docChanged || !cur.re)) return cur
        const paint = (matches: FindMatch[], index: number): DecorationSet =>
          DecorationSet.create(s.doc, matches.map((m, i) => (m.atom ? Decoration.node : Decoration.inline)(m.from, m.to, { class: i === index ? 'found foundNow' : 'found' })))
        if (meta && 'index' in meta) return { ...cur, index: meta.index, decos: paint(cur.matches, meta.index) }
        const options = meta ? meta.options : cur.options
        const re = findRegExp(options)
        if (!re) return { ...NONE, options }
        const matches = search(s.doc, re)
        const at = meta?.at ?? (cur.matches[cur.index] ? tr.mapping.map(cur.matches[cur.index]!.from) : 0)
        const hit = matches.findIndex((m) => m.from >= at)
        const index = matches.length ? Math.max(0, hit) : -1
        return { options, re, matches, index, decos: paint(matches, index) }
      }
    },
    props: { decorations: (s) => findKey.getState(s)?.decos }
  })
