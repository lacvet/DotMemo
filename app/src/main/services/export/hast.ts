/** HTML 트리(hast)와 허용 목록 정화. 본문에 든 HTML은 여기서 허용한 태그와 속성만 남는다. */
import { readFileLink } from '../../../shared/file-link'

export interface HText { type: 'text'; value: string }
export interface HEl { type: 'element'; tagName: string; properties: Record<string, unknown>; children: HNode[] }
export interface HRaw { type: 'raw'; value: string }
export type HNode = HText | HEl | HRaw | { type: 'comment'; value: string } | { type: 'doctype' }
export interface HRoot { type: 'root'; children: HNode[] }

export const el = (tagName: string, properties: Record<string, unknown> = {}, children: (HNode | string)[] = []): HEl => ({
  type: 'element', tagName, properties, children: children.map((c) => (typeof c === 'string' ? { type: 'text', value: c } : c))
})
export const isEl = (n: HNode | undefined, tag?: string): n is HEl => n?.type === 'element' && (!tag || n.tagName === tag)
export function textOf(n: HNode | HRoot): string {
  return n.type === 'text' ? n.value : 'children' in n ? n.children.map(textOf).join('') : ''
}
export const classes = (n: HEl): string[] => {
  const c = n.properties['className'] ?? n.properties['class']
  return Array.isArray(c) ? c.map(String) : typeof c === 'string' ? c.split(/\s+/) : []
}
export function walk(n: HNode | HRoot, fn: (e: HEl, parent: HEl | HRoot) => void): void {
  if (!('children' in n)) return
  for (const c of [...n.children]) {
    if (isEl(c)) fn(c, n as HEl | HRoot)
    walk(c, fn)
  }
}

const VOID = new Set(['br', 'hr', 'img', 'input', 'col', 'wbr'])
/** 내용까지 버리는 태그 */
const DROP = new Set(['script', 'style', 'iframe', 'object', 'embed', 'applet', 'template', 'noscript', 'svg', 'math', 'title', 'head', 'textarea', 'select', 'video', 'audio', 'canvas', 'frameset'])
const ALLOWED = new Set(
  `a abbr b blockquote br caption center cite code col colgroup dd del details dfn div dl dt em figcaption figure font h1 h2 h3 h4 h5 h6 hr i img input ins kbd li mark ol p pre q s samp section article aside header footer main nav small span strike strong sub summary sup table tbody td tfoot th thead time tr tt u ul var wbr`.split(' ')
)
const ATTRS: Record<string, Set<string>> = {
  '*': new Set(['title', 'align', 'dir', 'lang']),
  a: new Set(['href']), img: new Set(['src', 'alt', 'width', 'height']), td: new Set(['colspan', 'rowspan', 'width', 'valign']), th: new Set(['colspan', 'rowspan', 'width', 'valign']),
  col: new Set(['span', 'width']), colgroup: new Set(['span']), ol: new Set(['start', 'reversed']), li: new Set(['value']), details: new Set(['open']), input: new Set(['type', 'checked', 'disabled']), font: new Set(['color']), table: new Set(['width'])
}
const PROP: Record<string, string> = { colspan: 'colSpan', rowspan: 'rowSpan', valign: 'vAlign' }
const CSS = /^(color|background-color|background|font-weight|font-style|text-decoration|text-align|vertical-align|white-space|width|height|max-width|margin|margin-left|margin-right|margin-top|margin-bottom|padding|padding-left|border|border-radius|font-size|page-break-after|page-break-before|break-after|break-before|display)$/
export function safeStyle(style: string): string {
  return style.split(';').map((d) => {
    const i = d.indexOf(':')
    const k = d.slice(0, i).trim().toLowerCase()
    const v = d.slice(i + 1).trim()
    return i > 0 && CSS.test(k) && /^[-#%.,()\w\s!가-힣]+$/.test(v) && !/url|expression|javascript|image|var\(/i.test(v) ? `${k}: ${v}` : ''
  }).filter(Boolean).join('; ')
}
/** 눌렀을 때만 열리는 링크로 허용하는 주소. 이 컴퓨터에만 있는 파일은 받는 사람이 열 수 없고 경로에 사용자 이름이 들 수 있어 뺀다 */
export const safeHref = (u: string): boolean => /^(https?:\/\/|mailto:|tel:|#)/i.test(u.trim()) || (/^file:/i.test(u.trim()) && !!readFileLink(u)?.server)

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', copy: '©', reg: '®', hellip: '…', mdash: '—', ndash: '–', middot: '·', times: '×', rarr: '→', larr: '←' }
export const decodeEntities = (s: string): string => s.replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z]+));/gi, (all, d?: string, x?: string, n?: string) => {
  if (n) return NAMED[n] ?? all
  const c = d ? Number(d) : Number.parseInt(x!, 16)
  return c > 0 && c <= 0x10ffff ? String.fromCodePoint(c) : all
})

type Token = { t: 'open' | 'close'; name: string; attrs: Record<string, string>; self: boolean } | { t: 'text'; value: string }
export function tokenize(html: string): Token[] {
  const out: Token[] = []
  const re = /<!--[\s\S]*?(?:-->|$)|<[!?][^>]*>|<(\/?)([a-zA-Z][\w:-]*)((?:\s+[^\s"'<>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?|\s*\/(?!>))*)\s*(\/?)>/g
  let at = 0
  const text = (s: string): void => void (s && out.push({ t: 'text', value: decodeEntities(s) }))
  for (const m of html.matchAll(re)) {
    text(html.slice(at, m.index))
    at = m.index + m[0].length
    if (!m[2]) continue
    const attrs: Record<string, string> = {}
    for (const a of (m[3] ?? '').matchAll(/([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)) attrs[a[1]!.toLowerCase()] ??= decodeEntities(a[2] ?? a[3] ?? a[4] ?? '')
    out.push({ t: m[1] ? 'close' : 'open', name: m[2]!, attrs, self: !!m[4] })
  }
  text(html.slice(at))
  return out
}

function fromTag(name: string, attrs: Record<string, string>): HEl {
  const p: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'style') {
      const s = safeStyle(v)
      if (s) p['style'] = s
    } else if (ATTRS['*']!.has(k) || ATTRS[name]?.has(k)) p[PROP[k] ?? k] = v === '' && ['open', 'checked', 'disabled', 'reversed'].includes(k) ? true : v
  }
  if (name === 'input') return el('input', { type: 'checkbox', disabled: true, checked: 'checked' in attrs })
  return el(name, p)
}

/**
 * 형제 노드에 흩어진 여닫는 태그를 실제 요소로 묶는다.
 * <details>처럼 여는 태그, Markdown 블록, 닫는 태그가 따로 떨어져 있어도 하나의 요소가 된다.
 */
export function buildRaw(parent: HRoot | HEl): void {
  const out: HNode[] = []
  const stack: HEl[] = []
  let dropping: string | null = null
  const push = (n: HNode): void => void (stack.at(-1)?.children ?? out).push(n)
  for (const c of parent.children) {
    if (c.type !== 'raw') {
      if (dropping) continue
      if (isEl(c)) buildRaw(c)
      push(c)
      continue
    }
    for (const t of tokenize(c.value)) {
      if (t.t === 'text') {
        if (!dropping) push({ type: 'text', value: t.value })
        continue
      }
      const name = t.name.toLowerCase()
      if (dropping) {
        if (t.t === 'close' && name === dropping) dropping = null
        continue
      }
      if (DROP.has(name)) {
        if (t.t === 'open' && !t.self) dropping = name
      } else if (!ALLOWED.has(name)) continue // 모르는 태그는 버리고 안쪽 글자만 남긴다
      else if (t.t === 'close') {
        const i = stack.findLastIndex((e) => e.tagName === name)
        if (i >= 0) stack.length = i
      } else {
        const e = fromTag(name, t.attrs)
        push(e)
        if (!VOID.has(name) && !t.self) stack.push(e)
      }
    }
  }
  parent.children = out
}

/** 앱이 만든 HTML 문자열(KaTeX의 MathML)을 트리로 바꾼다. 본문의 HTML에는 쓰지 않는다. */
export function parseTrusted(html: string): HNode[] {
  const root = el('root')
  const stack = [root]
  for (const t of tokenize(html)) {
    if (t.t === 'text') stack.at(-1)!.children.push({ type: 'text', value: t.value })
    else if (t.t === 'close') stack.pop()
    else {
      const e = el(t.name, t.attrs)
      stack.at(-1)!.children.push(e)
      if (!t.self && !VOID.has(t.name)) stack.push(e)
    }
  }
  return root.children
}

/** 마지막 안전장치: 이벤트 속성, 위험한 주소, 외부 이미지를 모두 없앤다 */
export function sanitize(root: HRoot): void {
  walk(root, (e) => {
    for (const k of Object.keys(e.properties)) {
      const v = e.properties[k]
      if (/^on/i.test(k) || k === 'srcSet' || k === 'srcset' || k === 'action' || k === 'formAction') delete e.properties[k]
      else if (k === 'href' && !safeHref(String(v))) delete e.properties[k]
      else if (k === 'src' && !/^data:image\//i.test(String(v))) delete e.properties[k]
    }
    const href = String(e.properties['href'] ?? '')
    if (e.tagName === 'a' && /^https?:/i.test(href)) e.properties['rel'] = ['noopener', 'noreferrer']
    // 한글을 %로 바꾸면 다른 이름으로 읽는 윈도우 프로그램이 있어 본문에 적힌 대로 둔다
    if (/^\s*file:/i.test(href)) e.properties['href'] = readFileLink(href)!.href
  })
  const drop = (p: HRoot | HEl): void => {
    p.children = p.children.filter((c) => c.type === 'text' || (c.type === 'element' && !(c.tagName === 'img' && !c.properties['src'])))
    for (const c of p.children) if (isEl(c)) drop(c)
  }
  drop(root)
}
