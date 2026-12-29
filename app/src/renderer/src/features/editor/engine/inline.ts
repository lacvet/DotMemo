/** 인라인 Markdown → ProseMirror 노드. 강조는 CommonMark 구분자 알고리즘에 한글 조사 완화 규칙을 더했다 (명세 R15) */
import type { Mark, Node as PMNode, Schema } from '@tiptap/pm/model'
import { isFileRef, readImage, scanAttachmentLinks, type AttachmentLink } from './attachments'

export interface InlineContext {
  schema: Schema
  /** 참조 링크 정의: 소문자 라벨 → 주소 */
  refs?: ReadonlyMap<string, string>
  /** 표 칸 안이면 줄바꿈 대신 <br>을 쓴다 */
  cell?: boolean
}
interface Tok {
  text?: string
  node?: PMNode
  marks: Mark[]
  /** 강조 구분자 */
  d?: { ch: string; n: number; open: boolean; close: boolean; orig: number }
  /** 여는 대괄호 */
  br?: { image: boolean; pos: number; active: boolean }
  tag?: { name: string; raw: string; close: boolean }
}

const ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', copy: '©', reg: '®', trade: '™', hellip: '…', mdash: '—', ndash: '–',
  lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', bull: '•', middot: '·', times: '×', divide: '÷', deg: '°', plusmn: '±', larr: '←', rarr: '→',
  uarr: '↑', darr: '↓', harr: '↔', check: '✓', cross: '✗', ensp: '\u2002', emsp: '\u2003', zwnj: '\u200c', zwj: '\u200d', le: '≤', ge: '≥', ne: '≠', sect: '§', para: '¶', laquo: '«', raquo: '»', won: '₩'
}
const PUNCT = /[!-/:-@[-`{-~\p{P}\p{S}]/u
const ASCII_PUNCT = /[!-/:-@[-`{-~]/
const CJK = /[\p{Script=Hangul}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u
const WS = /\s/
/** 화면에 서식으로 표시할 HTML 태그. 나머지는 원문 조각으로 보여 준다 */
export const FORMAT_TAGS = new Set(['u', 'ins', 'mark', 'kbd', 'sub', 'sup', 'span', 'font', 'b', 'strong', 'i', 'em', 's', 'del', 'small', 'code'])
const TAG = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:\s+[a-zA-Z_:][\w.:-]*(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*(\/?)>/y
const WIKI = /\[\[((?:(?!\[\[|\]\])[^\r\n])+)\]\]/y
const BLOCK_REF = /\(\(([a-f0-9]{6})\)\)/y
const FOOT = /\[\^([^\]\s]+)\]/y
const URL_BARE = /(?:https?:\/\/|www\.)[^\s<]+/iy
const AUTOLINK = /<([a-zA-Z][a-zA-Z0-9+.-]{1,31}:[^\s<>]*|[\w.!#$%&'*+/=?^`{|}~-]+@[\w-]+(?:\.[\w-]+)+)>/y
const ENTITY = /&(?:#(\d{1,7})|#[xX]([0-9a-fA-F]{1,6})|([A-Za-z][A-Za-z0-9]{1,31}));/y
const MATH2 = /\$\$((?:(?!\$\$)[^\r\n])+?)\$\$/y
/** 여는 $ 뒤와 닫는 $ 앞에 공백이 없고, 닫는 $ 뒤가 숫자가 아닐 때만 수식이다 (명세 R24) */
const MATH1 = /\$(?![\s$])((?:\\.|[^$\\\r\n])*?(?:\\.|[^\s$\\]))\$(?![\d$])/y
const EOL = /\r\n|\n|\r/y

const at = (re: RegExp, s: string, i: number): RegExpExecArray | null => {
  re.lastIndex = i
  return re.exec(s)
}

export function parseInline(src: string, ctx: InlineContext): PMNode[] {
  const { nodes: N, marks: M } = ctx.schema
  const toks: Tok[] = []
  let buf = ''
  const flush = (): void => {
    if (buf) toks.push({ text: buf, marks: [] })
    buf = ''
  }
  const text = (t: string, marks: Mark[] = []): void => {
    if (!t) return
    flush()
    toks.push({ text: t, marks })
  }
  const node = (n: PMNode, marks: Mark[] = []): void => {
    flush()
    toks.push({ node: n, marks })
  }
  const source = (raw: string, shown: string): Mark => M['src']!.create({ raw, text: shown })
  const attach = attachmentMap(src)

  let i = 0
  while (i < src.length) {
    const c = src[i]!
    const file = attach.get(i)
    if (file) {
      const raw = src.slice(file.start, file.end)
      if (file.image) node(N['image']!.create({ ...readImage(file.label, file.dest), raw }))
      else node(N['fileLink']!.create({ label: file.label, dest: file.dest, raw }))
      i = file.end
      continue
    }
    let m: RegExpExecArray | null = null
    switch (c) {
      case '\\': {
        if ((m = at(EOL, src, i + 1))) {
          node(N['hardBreak']!.create({ raw: '\\' + m[0] }))
          i += 1 + m[0].length
          continue
        }
        const next = src[i + 1]
        if (next !== undefined && ASCII_PUNCT.test(next)) {
          text(next, [source(c + next, next)])
          i += 2
          continue
        }
        break
      }
      case '\n':
      case '\r': {
        m = at(EOL, src, i)!
        // 줄 끝 공백 두 칸은 구버전에서도 줄바꿈이다. 공백은 화면에 내지 않고 원문에만 남긴다
        const sp = / {2,}$/.exec(buf)?.[0] ?? ''
        buf = buf.slice(0, buf.length - sp.length)
        node(N['hardBreak']!.create({ raw: sp + m[0] }))
        i += m[0].length
        continue
      }
      case '`': {
        const run = /^`+/.exec(src.slice(i))![0]
        const end = closingTicks(src, i + run.length, run.length)
        if (end < 0) {
          buf += run
          i += run.length
          continue
        }
        const raw = src.slice(i, end + run.length)
        let t = src.slice(i + run.length, end).replace(/\r\n|\n|\r/g, ' ')
        if (/^ .*[^ ].* $/.test(t) || /^ `+ $/.test(t)) t = t.slice(1, -1)
        text(t, [M['code']!.create(), source(raw, t)])
        i = end + run.length
        continue
      }
      case '<': {
        if ((m = at(AUTOLINK, src, i))) {
          const mail = !/^[a-z][a-z0-9+.-]*:/i.test(m[1]!)
          text(m[1]!, [M['link']!.create({ href: (mail ? 'mailto:' : '') + m[1]!, form: 'angle' })])
          i += m[0].length
          continue
        }
        if (src.startsWith('<!--', i)) {
          const e = src.indexOf('-->', i + 4)
          if (e >= 0) {
            node(N['rawInline']!.create({ raw: src.slice(i, e + 3) }))
            i = e + 3
            continue
          }
        }
        if ((m = at(TAG, src, i))) {
          const name = m[2]!.toLowerCase()
          if (name === 'br') node(N['hardBreak']!.create({ raw: m[0] }))
          else if (m[4]) node(N['rawInline']!.create({ raw: m[0] }))
          else {
            flush()
            toks.push({ tag: { name, raw: m[0], close: m[1] === '/' }, marks: [] })
          }
          i += m[0].length
          continue
        }
        break
      }
      case '&': {
        if ((m = at(ENTITY, src, i))) {
          const code = m[1] ? Number(m[1]) : m[2] ? parseInt(m[2], 16) : null
          const ch = code !== null ? (code > 0 && code <= 0x10ffff && (code < 0xd800 || code > 0xdfff) ? String.fromCodePoint(code) : '\ufffd') : ENTITIES[m[3]!]
          if (ch !== undefined) {
            text(ch, [source(m[0], ch)])
            i += m[0].length
            continue
          }
        }
        break
      }
      case '$': {
        if ((m = at(MATH2, src, i))) node(N['math']!.create({ tex: m[1]!.trim(), display: true, raw: m[0] }))
        else if ((m = at(MATH1, src, i))) node(N['math']!.create({ tex: m[1]!, display: false, raw: m[0] }))
        if (m) {
          i += m[0].length
          continue
        }
        break
      }
      case '(':
        if ((m = at(BLOCK_REF, src, i))) {
          node(N['blockRef']!.create({ id: m[1]! }))
          i += m[0].length
          continue
        }
        break
      case '[':
        if ((m = at(WIKI, src, i))) {
          node(N['wikiLink']!.create({ title: m[1]! }))
          i += m[0].length
          continue
        }
        if ((m = at(FOOT, src, i))) {
          node(N['footnoteRef']!.create({ label: m[1]! }))
          i += m[0].length
          continue
        }
        flush()
        toks.push({ br: { image: false, pos: i, active: true }, marks: [] })
        i++
        continue
      case '!':
        if (src[i + 1] === '[' && !at(WIKI, src, i + 1)) {
          flush()
          toks.push({ br: { image: true, pos: i, active: true }, marks: [] })
          i += 2
          continue
        }
        break
      case ']': {
        flush()
        const next = closeBracket(i)
        if (next > 0) {
          i = next
          continue
        }
        break
      }
      case '*': case '_': case '~': case '=': case '+': case '^': {
        let n = 1
        while (src[i + n] === c) n++
        if (delimOk(c, n)) {
          flush()
          toks.push({ d: { ch: c, n, orig: n, ...flanking(src, i, n, c) }, marks: [] })
        } else buf += c.repeat(n)
        i += n
        continue
      }
      case 'h': case 'H': case 'w': case 'W':
        if ((m = at(URL_BARE, src, i)) && !/[A-Za-z0-9_]/.test(src[i - 1] ?? ' ')) {
          // [주소](주소) 형태에서는 대괄호 앞까지만 주소다
          const url = trimUrl(toks.some((x) => x.br) ? m[0].split(']')[0]! : m[0])
          if (/^(?:https?:\/\/|www\.)[^\s/?#.]+/i.test(url)) {
            text(url, [M['link']!.create({ href: /^www/i.test(url) ? `http://${url}` : url, form: 'bare' })])
            i += url.length
            continue
          }
        }
        break
    }
    buf += c
    i++
  }
  flush()
  emphasis(0)
  htmlPairs()
  return finish()

  /** ] 를 만났을 때 링크·이미지를 완성한다. 성공하면 다음 위치 */
  function closeBracket(pos: number): number {
    let o = toks.length - 1
    while (o >= 0 && !toks[o]!.br) o--
    if (o < 0) return 0
    const open = toks[o]!.br!
    const giveUp = (): number => {
      toks[o] = { text: open.image ? '![' : '[', marks: [] }
      return 0
    }
    if (!open.active) return giveUp()
    const inner = src.slice(open.pos + (open.image ? 2 : 1), pos)
    const t = linkTail(src, pos + 1, open.image)
    let href: string
    let end: number
    let form = 'inline'
    if (t) {
      href = t.dest
      end = t.end
    } else {
      const ref = /^\[([^\][]*)\]/.exec(src.slice(pos + 1, pos + 300))
      const hit = ctx.refs?.get((ref?.[1] || inner).trim().toLowerCase())
      if (hit === undefined) return giveUp()
      href = hit
      end = pos + 1 + (ref?.[0].length ?? 0)
      form = 'ref'
    }
    const raw = src.slice(open.pos, end)
    if (open.image) {
      toks.splice(o, toks.length - o, { node: N['image']!.create({ ...readImage(inner, href), title: t?.title ?? null, raw }), marks: [] })
      return end
    }
    if (form === 'inline' && isFileRef(href)) {
      toks.splice(o, toks.length - o, { node: N['fileLink']!.create({ label: inner, dest: href, raw }), marks: [] })
      return end
    }
    if (!inner.trim()) {
      toks.splice(o, toks.length - o, { node: N['rawInline']!.create({ raw }), marks: [] })
      return end
    }
    emphasis(o + 1)
    const mark = M['link']!.create({ href, form, tail: src.slice(pos, end) })
    for (let k = o + 1; k < toks.length; k++) toks[k]!.marks.push(mark)
    toks.splice(o, 1)
    // 링크 안에는 링크를 넣을 수 없다
    for (const x of toks) if (x.br && !x.br.image) x.br.active = false
    return end
  }

  /** 구분자 짝짓기. from 뒤의 구분자만 대상으로 한다 */
  function emphasis(from: number): void {
    const bottom: Record<string, number> = {}
    for (let c = from; c < toks.length; c++) {
      const cd = toks[c]!.d
      if (!cd?.close || !cd.n) continue
      const key = `${cd.ch}${cd.orig % 3}${cd.open}`
      let o = c - 1
      const stop = Math.max(from, bottom[key] ?? from)
      for (; o >= stop; o--) {
        const od = toks[o]!.d
        if (!od || od.ch !== cd.ch || !od.open || !od.n) continue
        if (cd.ch === '*' || cd.ch === '_') {
          // 3의 배수 규칙
          if ((od.close || cd.open) && (od.orig + cd.orig) % 3 === 0 && (od.orig % 3 || cd.orig % 3)) continue
        } else if (od.n !== cd.n) continue
        break
      }
      if (o < stop) {
        bottom[key] = c
        if (!cd.open) toks[c] = { text: cd.ch.repeat(cd.n), marks: toks[c]!.marks }
        continue
      }
      const od = toks[o]!.d!
      const n = cd.ch === '*' || cd.ch === '_' ? (od.n >= 2 && cd.n >= 2 ? 2 : 1) : cd.n
      // ~아래~, ^위^ 첨자는 안에 공백이 없을 때만 (3~5일, 6~7일 같은 범위 표기를 지킨다)
      if ((cd.ch === '^' || (cd.ch === '~' && n === 1)) && toks.slice(o + 1, c).some((x) => x.node || WS.test(x.text ?? ''))) {
        bottom[key] = c
        continue
      }
      const mark = emphasisMark(cd.ch, n)
      for (let k = o + 1; k < c; k++) {
        const x = toks[k]!
        if (x.d) toks[k] = { text: x.d.ch.repeat(x.d.n), marks: [...x.marks, mark] }
        else x.marks.push(mark)
      }
      od.n -= n
      cd.n -= n
      if (cd.n) c--
    }
    for (let k = from; k < toks.length; k++) {
      const x = toks[k]!
      if (x.d) toks[k] = { text: x.d.ch.repeat(x.d.n), marks: x.marks }
    }
  }
  function emphasisMark(ch: string, n: number): Mark {
    if (ch === '*' || ch === '_') return n === 2 ? M['bold']!.create({ d: ch + ch }) : M['italic']!.create({ d: ch })
    return M[ch === '=' ? 'highlight' : ch === '+' ? 'ins' : ch === '^' ? 'sup' : n === 2 ? 'strike' : 'sub']!.create()
  }

  /** <u>…</u>처럼 짝이 맞는 서식 태그는 마크로, 나머지 태그는 원문 조각으로 만든다 */
  function htmlPairs(): void {
    const open: number[] = []
    for (let k = 0; k < toks.length; k++) {
      const g = toks[k]!.tag
      if (!g) continue
      if (!g.close) {
        if (FORMAT_TAGS.has(g.name)) open.push(k)
        continue
      }
      const at = open.findLastIndex((o) => toks[o]!.tag!.name === g.name)
      if (at < 0) continue
      const o = open[at]!
      if (toks.slice(o + 1, k).some((x) => x.text || x.node)) {
        const mark = M['html']!.create({ tag: g.name, open: toks[o]!.tag!.raw, close: g.raw })
        for (let j = o + 1; j < k; j++) toks[j]!.marks.unshift(mark)
        toks[o] = { marks: [] }
        toks[k] = { marks: [] }
      }
      open.length = at
    }
  }
  function finish(): PMNode[] {
    const out: PMNode[] = []
    for (const x of toks) {
      const marks = x.marks.reduce((set, m) => m.addToSet(set), [] as readonly Mark[])
      if (x.node) out.push(x.node.mark(marks))
      else if (x.tag) out.push(N['rawInline']!.create({ raw: x.tag.raw }, null, marks))
      else {
        const t = x.br ? (x.br.image ? '![' : '[') : x.text
        if (!t) continue
        const last = out.at(-1)
        if (last?.isText && last.marks.length === marks.length && last.marks.every((m, k) => m.eq(marks[k]!)) && !marks.some((m) => m.type.name === 'src')) out[out.length - 1] = ctx.schema.text(last.text! + t, marks)
        else out.push(ctx.schema.text(t, marks))
      }
    }
    return out
  }
}

function attachmentMap(src: string): Map<number, AttachmentLink> {
  const map = new Map<number, AttachmentLink>()
  if (!/\]\((?:[A-Za-z]:[\\/]|\\\\)/.test(src)) return map
  for (const m of src.matchAll(/[^\r\n]+/g)) for (const l of scanAttachmentLinks(m[0])) map.set(m.index + l.start, { ...l, start: m.index + l.start, end: m.index + l.end })
  return map
}
function closingTicks(s: string, from: number, n: number): number {
  for (const m of s.slice(from).matchAll(/`+/g)) if (m[0].length === n) return from + m.index
  return -1
}
const delimOk = (c: string, n: number): boolean => (c === '*' || c === '_' ? true : c === '~' ? n <= 2 : c === '^' ? n === 1 : n === 2)
function flanking(s: string, i: number, n: number, c: string): { open: boolean; close: boolean } {
  const prev = charBefore(s, i)
  const next = s.codePointAt(i + n)
  const b = next === undefined ? ' ' : String.fromCodePoint(next)
  const wsP = WS.test(prev)
  const wsN = WS.test(b)
  const puP = PUNCT.test(prev)
  const puN = PUNCT.test(b)
  // 완화: 한글·한자 옆의 구분자는 문장부호 때문에 막히지 않는다 → **중요(필수)**를
  const left = !wsN && (!puN || wsP || puP || CJK.test(prev))
  const right = !wsP && (!puP || wsN || puN || CJK.test(b))
  if (c === '_') return { open: left && (!right || puP), close: right && (!left || puN) }
  return { open: left, close: right }
}
function charBefore(s: string, i: number): string {
  if (i === 0) return ' '
  const lo = s.charCodeAt(i - 1)
  return lo >= 0xdc00 && lo <= 0xdfff && i > 1 ? s.slice(i - 2, i) : s[i - 1]!
}
/** (주소 "제목") 부분. pos는 ']' 다음 위치 */
function linkTail(s: string, pos: number, image: boolean): { dest: string; title: string | null; end: number } | null {
  if (s[pos] !== '(') return null
  let i = pos + 1
  while (/[ \t]/.test(s[i] ?? '')) i++
  let dest = ''
  if (s[i] === '<') {
    const e = s.slice(i + 1).search(/[<>\r\n]/)
    if (e < 0 || s[i + 1 + e] !== '>') return null
    dest = s.slice(i + 1, i + 1 + e)
    i += e + 2
  } else {
    let depth = 0
    const from = i
    for (; i < s.length; i++) {
      const c = s[i]!
      if (c === '\\' && ASCII_PUNCT.test(s[i + 1] ?? '')) i++
      else if (WS.test(c)) break
      else if (c === '(') depth++
      else if (c === ')' && depth-- === 0) break
    }
    dest = s.slice(from, i)
  }
  // 구버전 크기 표기: ![그림](a.png =300x200)
  const size = image ? /^[ \t]+=(\d+)x(\d*)(?=[ \t]*\))/.exec(s.slice(i, i + 40)) : null
  if (size) {
    dest += size[0]
    i += size[0].length
  }
  const m = /^(?:[ \t]+("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\((?:[^()\\]|\\.)*\)))?[ \t]*\)/.exec(s.slice(i))
  return m ? { dest: dest.replace(/\\([!-/:-@[-`{-~])/g, '$1'), title: m[1] ?? null, end: i + m[0].length } : null
}
/** GFM 자동 링크의 끝 문장부호 규칙 */
function trimUrl(url: string): string {
  for (;;) {
    const c = url.at(-1)!
    if (/[?!.,:*_~'";]/.test(c)) url = url.slice(0, -1)
    else if (c === ')' && (url.match(/\)/g)?.length ?? 0) > (url.match(/\(/g)?.length ?? 0)) url = url.slice(0, -1)
    else return url
  }
}
