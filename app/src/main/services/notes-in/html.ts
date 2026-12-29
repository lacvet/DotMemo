/** 다른 앱의 HTML(Evernote의 ENML, Notion의 HTML)을 Markdown으로 바꾼다. HTML을 읽는 htmlparser2는 여기서만 부른다 */
import { DomHandler, Parser } from 'htmlparser2'
import type { BlockContent, List, ListItem, Nodes, Paragraph, PhrasingContent, Root, RootContent, Table } from 'mdast'
import { gfmToMarkdown } from 'mdast-util-gfm'
import { toMarkdown } from 'mdast-util-to-markdown'

interface Tag { type: string; name?: string; data?: string; attribs?: Record<string, string>; children?: Tag[] }
export interface HtmlOptions {
  /** 그림과 파일의 새 주소. null이면 뺀다 */
  file?(src: string, tag: string): { url: string; name: string; image: boolean } | null
  /** 링크 전체를 바꿀 글(위키링크 등) */
  link?(href: string, label: string): string | null
}
const BLOCK = new Set(['p', 'div', 'section', 'article', 'header', 'footer', 'main', 'figure', 'figcaption', 'en-note', 'body', 'html', 'center', 'address', 'aside', 'details', 'summary', 'nav', 'dl', 'dt', 'dd', 'form', 'fieldset'])
const SKIP = new Set(['script', 'style', 'head', 'title', 'meta', 'link', 'noscript', 'template', 'svg', 'colgroup', 'recognition'])
const raw = (value: string): PhrasingContent => ({ type: 'html', value })
const css = (t: Tag, name: string): string => new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*([^;]+)`, 'i').exec(t.attribs?.['style'] ?? '')?.[1]?.trim().toLowerCase() ?? ''

function parse(html: string): Tag[] {
  const handler = new DomHandler()
  new Parser(handler, { decodeEntities: true, recognizeSelfClosing: true }).end(html)
  return handler.dom as unknown as Tag[]
}
const plain = (t: Tag): string => (t.type === 'text' ? (t.data ?? '') : t.name === 'br' ? '\n' : (t.children ?? []).map(plain).join(''))
export const plainText = (html: string): string => parse(html).map(plain).join('')

export function htmlToMarkdown(html: string, options: HtmlOptions = {}): string {
  const root: Root = { type: 'root', children: blocks(parse(html), options) }
  return toMarkdown(root as Nodes, {
    extensions: [gfmToMarkdown({ tablePipeAlign: false })], bullet: '-', emphasis: '*', rule: '-', fences: true, listItemIndent: 'one'
  }).replace(/\n{3,}/g, '\n\n').trim()
}

function blocks(tags: readonly Tag[], o: HtmlOptions): RootContent[] {
  const out: RootContent[] = []
  let line: PhrasingContent[] = []
  const flush = (): void => {
    const p = tidy(line)
    if (p.length) out.push(...lead(p))
    line = []
  }
  for (const t of tags) {
    const name = t.name ?? ''
    const kids = t.children ?? []
    if (t.type === 'comment' || t.type === 'directive' || SKIP.has(name)) continue
    if (/^h[1-6]$/.test(name)) {
      flush()
      const inner = tidy(inline(kids, o))
      if (inner.length) out.push({ type: 'heading', depth: Number(name[1]) as 1, children: inner })
    } else if (name === 'ul' || name === 'ol') {
      flush()
      out.push(list(t, o))
    } else if (name === 'hr') {
      flush()
      out.push({ type: 'thematicBreak' })
    } else if (name === 'pre' || css(t, '--en-codeblock') === 'true' || css(t, '-en-codeblock') === 'true') {
      flush()
      const code = name === 'pre' ? plain(t) : kids.map((k) => plain(k)).join('\n')
      out.push({ type: 'code', lang: /language-([\w+#-]+)/.exec(kids[0]?.attribs?.['class'] ?? '')?.[1] ?? null, value: code.replace(/\u00a0/g, ' ').replace(/\n$/, '') })
    } else if (name === 'blockquote') {
      flush()
      out.push({ type: 'blockquote', children: blocks(kids, o) as BlockContent[] })
    } else if (name === 'table') {
      flush()
      const table = grid(t, o)
      if (table) out.push(table)
    } else if (BLOCK.has(name)) {
      flush()
      out.push(...blocks(kids, o))
    } else line.push(...inline([t], o))
  }
  flush()
  return joined(out)
}
/** 잇따른 같은 목록은 하나로 잇는다. 따로 두면 Markdown이 다른 기호를 써서 나눈다 */
function joined(all: RootContent[]): RootContent[] {
  const out: RootContent[] = []
  for (const b of all) {
    const last = out.at(-1)
    if (b.type === 'list' && last?.type === 'list' && !!b.ordered === !!last.ordered) last.children.push(...b.children)
    else out.push(b)
  }
  return out
}
/** 할 일 표시로 시작하는 줄은 목록이 된다 */
function lead(p: PhrasingContent[]): RootContent[] {
  const first = p[0] as PhrasingContent & { check?: boolean }
  if (first.check === undefined) return [{ type: 'paragraph', children: p }]
  const rest = tidy(p.slice(1))
  return [{ type: 'list', ordered: false, spread: false, children: [{ type: 'listItem', checked: first.check, spread: false, children: [{ type: 'paragraph', children: rest }] }] }]
}

function inline(tags: readonly Tag[], o: HtmlOptions): PhrasingContent[] {
  const out: PhrasingContent[] = []
  for (const t of tags) {
    const name = t.name ?? ''
    const kids = t.children ?? []
    if (t.type === 'text') {
      const value = (t.data ?? '').replace(/[ \t\r\n\f]+/g, ' ')
      if (value) out.push({ type: 'text', value })
      continue
    }
    if (t.type === 'comment' || t.type === 'directive' || SKIP.has(name)) continue
    const wrap = (type: 'strong' | 'emphasis' | 'delete'): void => { out.push(...around(inline(kids, o), type)) }
    if (name === 'br') out.push({ type: 'break' })
    else if (name === 'b' || name === 'strong') wrap('strong')
    else if (name === 'i' || name === 'em') wrap('emphasis')
    else if (name === 's' || name === 'del' || name === 'strike') wrap('delete')
    else if (name === 'mark') out.push(raw('=='), ...inline(kids, o), raw('=='))
    else if (name === 'code' || name === 'kbd') out.push({ type: 'inlineCode', value: plain(t) })
    else if (name === 'en-todo' || (name === 'input' && t.attribs?.['type'] === 'checkbox'))
      out.push({ type: 'text', value: '', check: name === 'input' ? 'checked' in t.attribs! : t.attribs?.['checked']?.toLowerCase() === 'true' } as PhrasingContent)
    else if (name === 'img' || name === 'en-media') {
      const at = o.file?.(t.attribs?.['src'] ?? t.attribs?.['hash'] ?? '', name)
      if (at) out.push(raw(at.image ? `![${label(t.attribs?.['alt'] || at.name)}](${at.url})` : `[${label(at.name)}](${at.url})`))
    } else if (name === 'a' && t.attribs?.['href']) out.push(...anchor(t, o))
    else if (css(t, 'font-weight') === 'bold' || Number(css(t, 'font-weight')) >= 600) wrap('strong')
    else if (/line-through/.test(css(t, 'text-decoration'))) wrap('delete')
    else out.push(...inline(kids, o))
  }
  return out
}
const label = (s: string): string => s.replace(/[[\]\r\n]/g, ' ').trim()
function anchor(t: Tag, o: HtmlOptions): PhrasingContent[] {
  const href = t.attribs!['href']!
  const name = plain(t).replace(/\s+/g, ' ').trim()
  const mine = o.link?.(href, name)
  if (mine) return [raw(mine)]
  const inner = tidy(inline(t.children ?? [], o))
  const file = o.file?.(href, 'a')
  if (file) return [raw(`[${label(name || file.name)}](${file.url})`)]
  if (!/^(?:https?|mailto|tel|file|onenote|evernote):/i.test(href)) return inner
  return [{ type: 'link', url: href, children: inner as [] }]
}
/** 굵은 글의 앞뒤 빈칸은 밖으로 뺀다. 안에 있으면 표시가 글자로 보인다 */
function around(kids: PhrasingContent[], type: 'strong' | 'emphasis' | 'delete'): PhrasingContent[] {
  const inner = tidy(kids)
  if (!inner.length) return kids.length ? [{ type: 'text', value: ' ' }] : []
  const [a, b] = [kids[0], kids.at(-1)]
  const out: PhrasingContent[] = [{ type, children: inner }]
  if (a?.type === 'text' && /^\s/.test(a.value)) out.unshift({ type: 'text', value: ' ' })
  if (b?.type === 'text' && /\s$/.test(b.value)) out.push({ type: 'text', value: ' ' })
  return out
}
function tidy(kids: PhrasingContent[]): PhrasingContent[] {
  const out = kids.map((k) => (k.type === 'text' ? { ...k } : k))
  const empty = (k: PhrasingContent | undefined): boolean => !!k && (k.type === 'break' || (k.type === 'text' && !k.value.trim() && !('check' in k)))
  while (empty(out[0])) out.shift()
  while (empty(out.at(-1))) out.pop()
  const [a, b] = [out[0], out.at(-1)]
  if (a?.type === 'text') a.value = a.value.trimStart()
  if (b?.type === 'text') b.value = b.value.trimEnd()
  return out
}

function list(t: Tag, o: HtmlOptions): List {
  const todo = css(t, '--en-todo') === 'true' || css(t, '-en-todo') === 'true' || /to-?do/i.test(t.attribs?.['class'] ?? '')
  const items: ListItem[] = []
  for (const k of t.children ?? []) {
    if (k.type !== 'tag') continue
    // 목록 바로 아래에 목록을 넣는 앱이 있다. 앞 항목의 아래로 옮긴다
    if (k.name === 'ul' || k.name === 'ol') {
      const inner = list(k, o)
      if (items.length) items.at(-1)!.children.push(inner)
      else items.push(...inner.children)
      continue
    }
    const inner = blocks(k.children ?? [], o) as ListItem['children']
    const only = inner[0]
    let checked = todo ? css(k, '--en-checked') === 'true' || css(k, '-en-checked') === 'true' : null
    // 안에 든 네모(en-todo, input)는 항목의 네모가 된다
    if (only?.type === 'list' && only.children[0]?.checked != null && !only.ordered) {
      checked = only.children[0].checked
      // 나머지는 이 항목에 딸린 할 일이다
      const rest = only.children.slice(1)
      inner.splice(0, 1, ...only.children[0].children, ...(rest.length ? [{ ...only, children: rest }] : []))
    }
    items.push({ type: 'listItem', spread: false, checked, children: inner.length ? inner : [{ type: 'paragraph', children: [] }] })
  }
  return { type: 'list', ordered: t.name === 'ol', start: t.name === 'ol' ? Number(t.attribs?.['start']) || 1 : null, spread: false, children: items }
}
function grid(t: Tag, o: HtmlOptions): Table | null {
  const rows: Tag[] = []
  const find = (x: Tag): void => { for (const k of x.children ?? []) if (k.name === 'tr') rows.push(k); else if (k.name !== 'table') find(k) }
  find(t)
  const cells = rows.map((r) => (r.children ?? []).filter((c) => c.name === 'td' || c.name === 'th'))
  const width = Math.max(0, ...cells.map((r) => r.length))
  if (!width) return null
  // 표의 칸은 한 줄이다. 칸 안의 문단은 <br>로 잇는다
  const cell = (c: Tag | undefined): PhrasingContent[] => {
    const parts = c ? blocks(c.children ?? [], o) : []
    return parts.flatMap((b, i) => {
      const inner = b.type === 'paragraph' || b.type === 'heading' ? (b as Paragraph).children.map((x) => (x.type === 'break' ? raw('<br>') : x))
        : [{ type: 'text', value: toMarkdown(b as Nodes, { extensions: [gfmToMarkdown()] }).replace(/\s*\n\s*/g, ' ').trim() } as PhrasingContent]
      return i ? [raw('<br>'), ...inner] : inner
    })
  }
  return { type: 'table', align: [], children: cells.map((r) => ({ type: 'tableRow', children: Array.from({ length: width }, (_, i) => ({ type: 'tableCell', children: cell(r[i]) })) })) }
}
