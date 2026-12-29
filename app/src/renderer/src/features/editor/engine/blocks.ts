/**
 * 줄 기반 블록 분석기. CommonMark의 블록 규칙에 DotMemo 문법(수식, 콜아웃, 토글, 각주)을 더했다.
 * 모든 줄은 정확히 한 블록 또는 블록 사이 빈 줄에 속하므로 분할만으로 원문을 잃지 않는다.
 * 인용·목록·토글은 접두사를 뗀 안쪽 줄(inner)을 다시 분석한다.
 */
import { indentOf, isBlank, splitLines, stripCols, type Line } from './lines'

interface Span {
  /** 첫 줄과 마지막 다음 줄 (뒤따르는 빈 줄 제외) */
  s: number
  e: number
}
export interface Item extends Span {
  indent: string
  marker: string
  /** 표식과 내용 사이 공백 */
  pad: string
  /** 체크 상자 원문: ' ' | 'x' | 'X', 없으면 null */
  box: string | null
  boxPad: string
  width: number
  inner: Line[]
}
export interface Row {
  line: number
  cells: string[]
  head: string
  tail: string
}
export type RawKind = 'html' | 'comment' | 'yaml' | 'linkdef' | 'container' | 'grid' | 'abbr' | 'deflist'
export type Block = Span &
  (
    | { k: 'para' }
    | { k: 'heading'; level: number; setext: boolean; pre: string; text: string; post: string }
    | { k: 'hr' }
    | { k: 'code'; fence: string | null; info: string; closed: boolean; indent: string; inner: Line[] }
    | { k: 'math'; oneline: boolean; tex: string }
    | { k: 'quote'; inner: Line[]; prefix: string; blank: string }
    | { k: 'list'; ordered: boolean; marker: string; start: number; items: Item[] }
    | { k: 'table'; rows: Row[]; aligns: Align[] }
    | { k: 'details'; open: boolean; tag: string; summary: string; summaryLine: string; inner: Line[]; close: string }
    | { k: 'footnote'; label: string; head: string; inner: Line[] }
    | { k: 'raw'; kind: RawKind }
  )
export type Align = 'left' | 'center' | 'right' | null

const FENCE = /^( {0,3})(`{3,}|~{3,})[ \t]*(.*?)[ \t]*$/
const ATX = /^( {0,3}(#{1,6})(?:[ \t]+|$))(.*)$/
const HR = /^ {0,3}([-_*])[ \t]*(?:\1[ \t]*){2,}$/
const SETEXT = /^ {0,3}(=+|-+)[ \t]*$/
const MARKER = /^( {0,3})([-+*]|(\d{1,9})([.)]))(?=[ \t]|$)/
const BOX = /^\[([ xX])\](?=[ \t]|$)/
const DELIM = /^ {0,3}\|?[ \t]*:?-+:?[ \t]*(?:\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*$/
const FOOTNOTE = /^ {0,3}\[\^([^\]\s]+)\]:[ \t]?/
const LINKDEF = /^ {0,3}\[(?!\^)((?:[^\]\\]|\\.)+)\]:[ \t]*(\S+)(?:[ \t]+(?:"[^"]*"|'[^']*'|\([^)]*\)))?[ \t]*$/
const DETAILS = /^ {0,3}<details(\s[^>]*)?>[ \t]*$/i
const SUMMARY = /^[ \t]*<summary>(.*)<\/summary>[ \t]*$/i
const HTML_TAGS =
  'address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul'
const HTML_BLOCK = new RegExp(`^ {0,3}</?(?:${HTML_TAGS})(?:[ \\t/>]|$)`, 'i')
const HTML_ALONE = /^ {0,3}(?:<[a-z][a-z0-9-]*(?:\s+[a-z_:][\w.:-]*(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*\s*\/?>|<\/[a-z][a-z0-9-]*\s*>)[ \t]*$/i
/** [시작 조건, 끝 조건] */
const HTML_UNTIL: [RegExp, RegExp][] = [
  [/^ {0,3}<(?:script|pre|style|textarea)(?:\s|>|$)/i, /<\/(?:script|pre|style|textarea)>/i],
  [/^ {0,3}<!--/, /-->/],
  [/^ {0,3}<\?/, /\?>/],
  [/^ {0,3}<![A-Za-z]/, />/],
  [/^ {0,3}<!\[CDATA\[/, /\]\]>/]
]

export function parseBlocks(lines: readonly Line[], root = false): Block[] {
  const out: Block[] = []
  let i = 0
  while (i < lines.length) {
    if (isBlank(lines[i]!.t)) {
      i++
      continue
    }
    const b = parseOne(lines, i, root)
    out.push(b)
    i = b.e
  }
  return out
}
export const parseSource = (src: string): Block[] => parseBlocks(splitLines(src), true)

function parseOne(lines: readonly Line[], i: number, root: boolean): Block {
  const t = lines[i]!.t
  if (root && i === 0 && t === '---') {
    const e = frontMatter(lines)
    if (e) return { k: 'raw', kind: 'yaml', s: 0, e }
  }
  if (indentOf(t) >= 4) return indentedCode(lines, i)
  return special(lines, i, false) ?? paragraph(lines, i)
}

/** 문단이 아닌 블록. inPara면 문단을 끊을 수 있는 블록만 인정한다 */
function special(lines: readonly Line[], i: number, inPara: boolean): Block | null {
  const t = lines[i]!.t
  const c = t.trimStart()[0]
  if (c === undefined || indentOf(t) >= 4) return null
  switch (c) {
    case '`':
    case '~': return fencedCode(lines, i)
    case '$': return mathBlock(lines, i)
    case '#': return atx(lines, i)
    case '>': return quote(lines, i)
    case '<': return details(lines, i) ?? html(lines, i, inPara)
    case '[': return footnote(lines, i) ?? (inPara ? null : linkdef(lines, i))
    case ':': return inPara ? null : until(lines, i, /^ {0,3}:{3,}/, /^ {0,3}:{3,}[ \t]*$/)
    case '^': return inPara ? null : until(lines, i, /^ {0,3}\^{3}/, /^ {0,3}\^{3}/)
  }
  if (HR.test(t)) return { k: 'hr', s: i, e: i + 1 }
  if (c === '+' && !inPara && /^\+(?:[-=:]+\+)+[ \t]*$/.test(t)) {
    let e = i + 1
    while (e < lines.length && /^[+|]/.test(lines[e]!.t)) e++
    if (e - i > 2) return { k: 'raw', kind: 'grid', s: i, e }
  }
  if (c === '*' && !inPara && /^\*\[[^\]]+\]:/.test(t)) return { k: 'raw', kind: 'abbr', s: i, e: i + 1 }
  const m = MARKER.exec(t)
  if (m) {
    const empty = isBlank(t.slice(m[0].length))
    // 문단 바로 아래의 번호는 1일 때만, 빈 항목은 목록으로 보지 않는다
    if (!inPara || (!empty && (m[3] === undefined || Number(m[3]) === 1))) return list(lines, i)
  }
  return table(lines, i)
}

function frontMatter(lines: readonly Line[]): number {
  let keys = 0
  for (let i = 1; i < lines.length; i++) {
    const t = lines[i]!.t
    if (/^(?:---|\.\.\.)[ \t]*$/.test(t)) return keys ? i + 1 : 0
    if (/^[\p{L}_][\p{L}\p{N}_-]*[ \t]*:(?:[ \t]|$)/u.test(t)) keys++
    else if (!/^(?:[ \t]+\S|- |#)/.test(t)) return 0
  }
  return 0
}
function indentedCode(lines: readonly Line[], s: number): Block {
  let e = s + 1
  for (let i = s + 1; i < lines.length; i++) {
    if (isBlank(lines[i]!.t)) continue
    if (indentOf(lines[i]!.t) < 4) break
    e = i + 1
  }
  return { k: 'code', fence: null, info: '', closed: true, indent: '', s, e, inner: lines.slice(s, e).map((l) => ({ t: stripCols(l.t, 4), e: l.e })) }
}
function fencedCode(lines: readonly Line[], s: number): Block | null {
  const m = FENCE.exec(lines[s]!.t)
  if (!m || (m[2]![0] === '`' && m[3]!.includes('`'))) return null
  const indent = m[1]!
  const fence = m[2]!
  const close = new RegExp(`^ {0,3}\\${fence[0]}{${fence.length},}[ \\t]*$`)
  let e = s + 1
  while (e < lines.length && !close.test(lines[e]!.t)) e++
  const closed = e < lines.length
  let last = e
  // 닫히지 않은 펜스는 문서 끝까지다. 끝의 빈 줄은 문서 꼬리로 남긴다
  if (!closed) while (last > s + 1 && isBlank(lines[last - 1]!.t)) last--
  const inner = lines.slice(s + 1, last).map((l) => ({ t: indent ? stripCols(l.t, Math.min(indent.length, indentOf(l.t))) : l.t, e: l.e }))
  return { k: 'code', fence, info: m[3]!, closed, indent, s, e: closed ? e + 1 : last, inner }
}
function mathBlock(lines: readonly Line[], s: number): Block | null {
  const t = lines[s]!.t
  const one = /^ {0,3}\$\$(.+?)\$\$[ \t]*$/.exec(t)
  if (one && !one[1]!.includes('$$')) return { k: 'math', oneline: true, tex: one[1]!.trim(), s, e: s + 1 }
  if (!/^ {0,3}\$\$(?:(?!\$\$).)*$/.test(t)) return null
  for (let i = s + 1; i < lines.length; i++) {
    const at = lines[i]!.t.indexOf('$$')
    if (at < 0) continue
    if (!isBlank(lines[i]!.t.slice(at + 2))) return null
    const body = [t.replace(/^ {0,3}\$\$/, ''), ...lines.slice(s + 1, i).map((l) => l.t), lines[i]!.t.slice(0, at)]
    if (isBlank(body[0]!)) body.shift()
    if (isBlank(body.at(-1) ?? '')) body.pop()
    return { k: 'math', oneline: false, tex: body.join('\n'), s, e: i + 1 }
  }
  return null
}
function atx(lines: readonly Line[], s: number): Block | null {
  const m = ATX.exec(lines[s]!.t)
  if (!m) return null
  const close = /(?:^|[ \t]+)#+[ \t]*$/.exec(m[3]!)
  const text = close ? m[3]!.slice(0, close.index) : m[3]!
  return { k: 'heading', level: m[2]!.length, setext: false, pre: m[1]!, text, post: close ? close[0] : '', s, e: s + 1 }
}
function quote(lines: readonly Line[], s: number): Block {
  const inner: Line[] = []
  let e = s
  let lazy = false
  let prefix = ''
  let blank = ''
  for (; e < lines.length; e++) {
    const { t, e: eol } = lines[e]!
    const m = /^ {0,3}>/.exec(t)
    if (m) {
      const rest = t.slice(m[0].length)
      const sp = /^[ \t]/.test(rest)
      const body = sp ? stripCols(rest, 1) : rest
      if (isBlank(body)) blank ||= sp ? '> ' : '>'
      else prefix ||= sp ? '> ' : '>'
      inner.push({ t: body, e: eol })
      lazy = false
    } else if (!isBlank(t) && (lazy || (!special(lines, e, true) && opensParagraph(inner)))) {
      if (lazy && special(lines, e, true)) break
      inner.push({ t: t.trimStart(), e: eol })
      lazy = true
    } else break
  }
  return { k: 'quote', inner, prefix: prefix || '> ', blank: blank || '>', s, e }
}
/** 마지막 줄이 아직 열린 문단인가 (지연 연속 판단) */
function opensParagraph(lines: readonly Line[]): boolean {
  const last = parseBlocks(lines).at(-1)
  if (!last || last.e !== lines.length) return false
  if (last.k === 'para') return true
  if (last.k === 'quote' || last.k === 'footnote') return opensParagraph(last.inner)
  if (last.k === 'list') return opensParagraph(last.items.at(-1)!.inner)
  return false
}
function item(lines: readonly Line[], s: number): Item {
  const t = lines[s]!.t
  const m = MARKER.exec(t)!
  const head = m[0].length
  const rest = t.slice(head)
  const cols = indentOf(rest)
  // 표식 뒤 공백이 5칸 이상이면 한 칸만 표식에 속하고 나머지는 들여쓴 코드다
  const pad = isBlank(rest) ? rest : cols > 4 ? ' ' : rest.slice(0, rest.length - rest.trimStart().length)
  const width = isBlank(rest) || cols > 4 ? head + 1 : head + cols
  let first = isBlank(rest) ? '' : cols > 4 ? stripCols(rest, 1) : rest.slice(pad.length)
  let box: string | null = null
  let boxPad = ''
  const b = BOX.exec(first)
  if (b) {
    box = b[1]!
    boxPad = /^[ \t]*/.exec(first.slice(3))![0].slice(0, 1)
    first = first.slice(3 + boxPad.length)
  }
  const inner: Line[] = [{ t: first, e: lines[s]!.e }]
  let e = s + 1
  let lazy = false
  for (let i = s + 1; i < lines.length; i++) {
    const { t: l, e: eol } = lines[i]!
    if (isBlank(l)) {
      // 빈 표식 뒤에 빈 줄이 오면 항목은 비어 있는 채로 끝난다
      if (i === s + 1 && isBlank(first) && box === null) break
      inner.push({ t: stripCols(l, width), e: eol })
      lazy = false
      continue
    }
    if (indentOf(l) >= width) {
      inner.push({ t: stripCols(l, width), e: eol })
      lazy = false
    } else if (isBlank(lines[i - 1]!.t) || MARKER.test(l) || special(lines, i, true) || !(lazy || opensParagraph(inner))) break
    else {
      inner.push({ t: l.trimStart(), e: eol })
      lazy = true
    }
    e = i + 1
  }
  return { s, e, indent: m[1]!, marker: m[2]!, pad, box, boxPad, width, inner: inner.slice(0, e - s) }
}
function list(lines: readonly Line[], s: number): Block {
  const m = MARKER.exec(lines[s]!.t)!
  const ordered = m[3] !== undefined
  const type = ordered ? m[4]! : m[2]!
  const items: Item[] = []
  let i = s
  while (i < lines.length) {
    const t = lines[i]!.t
    const n = MARKER.exec(t)
    if (!n || HR.test(t) || (n[3] !== undefined) !== ordered || (ordered ? n[4] : n[2]) !== type) break
    // 빈 줄 뒤에 1부터 다시 시작하면 사용자가 새로 쓴 목록이다
    const prev = items.at(-1)
    if (ordered && prev && i > prev.e && items.length > 1 && Number(n[3]) === 1 && parseInt(prev.marker, 10) !== 1) break
    const it = item(lines, i)
    items.push(it)
    i = it.e
    while (i < lines.length && isBlank(lines[i]!.t)) i++
  }
  return { k: 'list', ordered, marker: type, start: ordered ? Number(m[3]) : 1, items, s, e: items.at(-1)!.e }
}
/** 이스케이프되지 않은 |로 나눈 칸. 칸 원문은 양쪽 공백까지 유지한다 */
export function splitRow(t: string): { cells: string[]; head: string; tail: string } {
  const head = /^[ \t]*\|?/.exec(t)![0]
  const cells: string[] = []
  let cur = ''
  for (let i = head.length; i < t.length; i++) {
    if (t[i] === '\\' && i + 1 < t.length) cur += t[i]! + t[++i]!
    else if (t[i] === '|') {
      cells.push(cur)
      cur = ''
    } else cur += t[i]
  }
  // 마지막 | 뒤에 글자가 없으면 닫는 파이프다
  if (cells.length && isBlank(cur)) return { cells, head, tail: '|' + cur }
  return { cells: [...cells, cur], head, tail: '' }
}
function table(lines: readonly Line[], s: number): Block | null {
  const h = lines[s]!.t
  const d = lines[s + 1]?.t
  if (d === undefined || !h.includes('|') || !DELIM.test(d) || !d.includes('|')) return null
  const head = splitRow(h)
  const delim = splitRow(d)
  if (head.cells.length !== delim.cells.length) return null
  const rows: Row[] = [{ line: s, ...head }]
  let e = s + 2
  for (; e < lines.length; e++) {
    const t = lines[e]!.t
    if (isBlank(t) || indentOf(t) >= 4 || (!/^[ \t]*\|/.test(t) && special(lines, e, true))) break
    rows.push({ line: e, ...splitRow(t) })
  }
  const aligns = delim.cells.map((c): Align => {
    const x = c.trim()
    return x.startsWith(':') ? (x.endsWith(':') && x.length > 1 ? 'center' : 'left') : x.endsWith(':') ? 'right' : null
  })
  return { k: 'table', rows, aligns, s, e }
}
function details(lines: readonly Line[], s: number): Block | null {
  const m = DETAILS.exec(lines[s]!.t)
  const sum = m && lines[s + 1] ? SUMMARY.exec(lines[s + 1]!.t) : null
  if (!m || !sum) return null
  let depth = 1
  for (let i = s + 2; i < lines.length; i++) {
    const t = lines[i]!.t
    if (DETAILS.test(t)) depth++
    else if (/^[ \t]*<\/details>[ \t]*$/i.test(t) && --depth === 0)
      return { k: 'details', open: /\sopen(?:[\s=]|$)/i.test(m[1] ?? ''), tag: lines[s]!.t, summary: sum[1]!, summaryLine: lines[s + 1]!.t, inner: lines.slice(s + 2, i), close: t, s, e: i + 1 }
  }
  return null
}
function html(lines: readonly Line[], s: number, inPara: boolean): Block | null {
  const t = lines[s]!.t
  for (const [open, close] of HTML_UNTIL) {
    if (!open.test(t)) continue
    let e = s
    while (e < lines.length && !close.test(e === s ? t.replace(/^ {0,3}<!--/, '') : lines[e]!.t)) e++
    if (e === lines.length) while (e > s + 1 && isBlank(lines[e - 1]!.t)) e--
    else e++
    return { k: 'raw', kind: /^ {0,3}<!--/.test(t) ? 'comment' : 'html', s, e }
  }
  if (!HTML_BLOCK.test(t) && (inPara || !HTML_ALONE.test(t))) return null
  let e = s + 1
  while (e < lines.length && !isBlank(lines[e]!.t)) e++
  return { k: 'raw', kind: 'html', s, e }
}
function footnote(lines: readonly Line[], s: number): Block | null {
  const m = FOOTNOTE.exec(lines[s]!.t)
  if (!m) return null
  const inner: Line[] = [{ t: lines[s]!.t.slice(m[0].length), e: lines[s]!.e }]
  let e = s + 1
  for (let i = s + 1; i < lines.length; i++) {
    const t = lines[i]!.t
    if (isBlank(t)) {
      inner.push({ t: '', e: lines[i]!.e })
      continue
    }
    if (indentOf(t) >= 4) inner.push({ t: stripCols(t, 4), e: lines[i]!.e })
    else if (isBlank(lines[i - 1]!.t) || special(lines, i, true) || !opensParagraph(inner)) break
    else inner.push({ t: t.trimStart(), e: lines[i]!.e })
    e = i + 1
  }
  return { k: 'footnote', label: m[1]!, head: m[0], inner: inner.slice(0, e - s), s, e }
}
function linkdef(lines: readonly Line[], s: number): Block | null {
  let e = s
  while (e < lines.length && LINKDEF.test(lines[e]!.t)) e++
  return e > s ? { k: 'raw', kind: 'linkdef', s, e } : null
}
function until(lines: readonly Line[], s: number, open: RegExp, close: RegExp): Block | null {
  if (!open.test(lines[s]!.t)) return null
  for (let i = s + 1; i < lines.length; i++) if (close.test(lines[i]!.t)) return { k: 'raw', kind: 'container', s, e: i + 1 }
  return null
}
function paragraph(lines: readonly Line[], s: number): Block {
  let e = s + 1
  for (; e < lines.length; e++) {
    const t = lines[e]!.t
    if (isBlank(t)) break
    const u = SETEXT.exec(t)
    if (u) {
      const text = lines.slice(s, e).map((l, i) => (i === e - s - 1 ? l.t : l.t + l.e)).join('')
      return { k: 'heading', level: u[1]![0] === '=' ? 1 : 2, setext: true, pre: '', text, post: lines[e - 1]!.e + t, s, e: e + 1 }
    }
    if (e === s + 1 && /^:(?: {2,}|\t)\S/.test(t)) {
      while (e < lines.length && !isBlank(lines[e]!.t)) e++
      return { k: 'raw', kind: 'deflist', s, e }
    }
    if (special(lines, e, true)) break
  }
  return { k: 'para', s, e }
}
