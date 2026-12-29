/**
 * 본문 Markdown → HTML 트리. HTML, PDF, PNG, DOCX, TXT가 모두 이 결과를 쓴다.
 * 구버전 문법(단일 개행 줄바꿈, 위키링크, 콜아웃, 토글, 이미지 크기, Windows 첨부 경로)을 표시 의도대로 해석한다.
 */
import { type DrawKind, drawKind, styled } from '../../../shared/draw-code'
import katex from 'katex'
import { common, createLowlight } from 'lowlight'
import type { BlockContent, Link, Nodes, Paragraph, Parent, PhrasingContent, Root, Text } from 'mdast'
import { fromMarkdown } from 'mdast-util-from-markdown'
import { frontmatterFromMarkdown } from 'mdast-util-frontmatter'
import { gfmFromMarkdown } from 'mdast-util-gfm'
import { mathFromMarkdown } from 'mdast-util-math'
import { toHast } from 'mdast-util-to-hast'
import { frontmatter } from 'micromark-extension-frontmatter'
import { gfm } from 'micromark-extension-gfm'
import { math } from 'micromark-extension-math'
import { isFileLink, readFileLink } from '../../../shared/file-link'
import { doneSpan } from '../../../shared/task-done'
import { buildRaw, classes, el, type HEl, type HNode, type HRoot, isEl, parseTrusted, safeHref, sanitize, textOf, walk } from './hast'
import { isFileRef, readImage, scanLinks, scanWiki } from './links'
import { type Msg, same, tr, trLater } from '../../../shared/i18n'

export interface ImageFile {
  mime: string
  data: Buffer
  /** 픽셀 크기를 알 때만 */
  width?: number
  height?: number
}
export interface RenderContext {
  /** 여러 기록을 한 문서로 합칠 때 각주·제목 id가 겹치지 않게 붙인다 */
  prefix?: string
  /** 첨부 파일 이름 목록. 괄호가 든 이름을 정확히 가른다. */
  names?: ReadonlySet<string>
  /** 첨부 폴더 안의 이미지만 돌려준다 */
  image(ref: string): ImageFile | null | Promise<ImageFile | null>
  /** 제목 → 같은 문서 안의 위치('#…') 또는 null(문서 밖), 기록이 없으면 undefined */
  wiki(title: string): string | null | undefined
  block(id: string): { text: string; title: string } | null
  mermaid?(code: string): Promise<ImageFile | null>
  draw?(kind: DrawKind, code: string): Promise<ImageFile | null>
  /** 본문에 바로 적은 HTML도 그림으로 넣는다. Word는 바탕색과 자리 배치를 옮기지 못한다 */
  drawHtml?: boolean
}

export const CALLOUTS: Record<string, { emoji: string; label: Msg }> = {
  note: { emoji: '📝', label: trLater('메모') }, tip: { emoji: '💡', label: trLater('팁') }, info: { emoji: 'ℹ️', label: trLater('정보') }, success: { emoji: '✅', label: trLater('성공') },
  warning: { emoji: '⚠️', label: trLater('주의') }, important: { emoji: '❗', label: trLater('중요') }, caution: { emoji: '🔴', label: trLater('경고') }, danger: { emoji: '🚨', label: trLater('위험') }
}
const REF = 'snotion-ref:'
const WIKI = 'snotion-wiki:'

/** 표준 파서가 링크로 읽지 못하는 표기를 자리표시 링크로 바꾼다 */
function prepare(md: string, names: ReadonlySet<string>): { text: string; refs: string[]; wikis: string[] } {
  const refs: string[] = []
  const wikis: string[] = []
  const edits = [
    ...scanLinks(md, names).filter((l) => l.loose).map((l) => ({ start: l.destStart, end: l.destEnd, text: `${REF}${refs.push(l.dest) - 1}` })),
    ...scanWiki(md).map((w) => ({ start: w.start, end: w.end, text: `[w](${WIKI}${wikis.push(w.inner) - 1})` }))
  ].sort((a, b) => a.start - b.start)
  let text = ''
  let at = 0
  for (const e of edits) {
    if (e.start < at) continue
    text += md.slice(at, e.start) + e.text
    at = e.end
  }
  return { text: text + md.slice(at), refs, wikis }
}

type Node = Nodes & { data?: { hName?: string; hProperties?: Record<string, unknown> } }
const wrap = (hName: string, children: PhrasingContent[], hProperties: Record<string, unknown> = {}): PhrasingContent => ({ type: 'emphasis', children, data: { hName, hProperties: hProperties as never } })
const txt = (value: string): Text => ({ type: 'text', value })

/** 형제 글자 노드에 걸친 `==강조==` 같은 짝을 찾아 묶는다 */
function pairs(children: PhrasingContent[], ch: string, make: (c: PhrasingContent[]) => PhrasingContent): PhrasingContent[] {
  const mark = ch + ch
  const at = new RegExp(`(?<!\\${ch})\\${ch}{2}(?!\\${ch})`)
  const out: PhrasingContent[] = []
  let open = -1 // out 안에서 여는 표식 다음 위치
  for (const c of children) {
    if (c.type !== 'text') {
      out.push(c)
      continue
    }
    const parts = c.value.split(at)
    parts.forEach((p, i) => {
      if (i > 0) {
        const before = parts[i - 1]!
        const prev = before ? before.at(-1)! : ''
        if (open >= 0 && (out.length > open || before) && !/\s/.test(prev || 'x')) {
          const inner = out.splice(open)
          out.pop() // 여는 표식
          out.push(make(inner))
          open = -1
        } else {
          out.push(txt(mark))
          // 여는 표식 뒤에 공백이 오면 짝이 아니다
          open = p && /^\s/.test(p) ? -1 : out.length
        }
      }
      if (p) out.push(txt(p))
    })
  }
  return out.reduce<PhrasingContent[]>((acc, n) => {
    const last = acc.at(-1)
    if (n.type === 'text' && last?.type === 'text') last.value += n.value
    else acc.push(n)
    return acc
  }, [])
}

export async function render(md: string, ctx: RenderContext): Promise<HRoot> {
  const src = prepare(md, ctx.names ?? new Set())
  const tree = fromMarkdown(src.text, {
    extensions: [frontmatter(['yaml']), gfm({ singleTilde: false }), math()],
    mdastExtensions: [frontmatterFromMarkdown(['yaml']), gfmFromMarkdown(), mathFromMarkdown()]
  })
  // 링크가 될 수 없는 자리(HTML, 수식, 링크 안의 링크)에 들어간 자리표시는 원문으로 되돌린다
  const original = (s: string): string => s.replace(/\[w\]\(snotion-wiki:(\d+)\)/g, (_, i: string) => `[[${src.wikis[Number(i)]}]]`).replace(/snotion-ref:(\d+)/g, (_, i: string) => src.refs[Number(i)]!)
  const restore = (n: Nodes): void => {
    if ('value' in n) n.value = original(n.value)
    if ('children' in n) n.children.forEach(restore)
  }
  restore(tree)
  const jobs: Promise<void>[] = []
  const urlOf = (u: string): string => (u.startsWith(REF) ? src.refs[Number(u.slice(REF.length))]! : u)

  const image = (alt: string, url: string, title?: string | null): PhrasingContent => {
    const a = readImage(alt, urlOf(url))
    const n = wrap('img', [], { alt: a.alt, ...(title && { title }) })
    const holder = wrap('span', [n], { className: ['image', ...(a.align ? [`align-${a.align}`] : [])] })
    if (!isFileRef(a.dest) && !/^data:image\//i.test(a.dest)) {
      // 외부 그림을 불러오면 열어 본 사실이 밖으로 알려진다. 눌러야 열리는 링크로 남긴다.
      return wrap('span', [txt('🖼 '), safeHref(a.dest) ? { type: 'link', url: a.dest, children: [txt(a.alt || a.dest)] } : txt(a.alt || a.dest)], { className: ['external-image'] })
    }
    jobs.push((async () => {
      const data = /^data:image\//i.test(a.dest) ? fromDataUri(a.dest) : await ctx.image(a.dest)
      const h = holder as { children: PhrasingContent[] }
      if (!data) return void (h.children = [wrap('span', [txt(tr('[이미지를 찾을 수 없음: {alt}]', { alt: a.alt || a.dest.split(/[\\/]/).pop()! }))], { className: ['missing'] })])
      const props = (n as Node).data!.hProperties!
      props['src'] = `data:${data.mime};base64,${data.data.toString('base64')}`
      // 크기가 적혀 있지 않은 SVG는 문단 안에서 폭이 0이 되어 보이지 않는다
      a.width ??= data.mime === 'image/svg+xml' && !a.height ? svgWidth(data.data.toString('utf8')) : null
      if (a.width) props['width'] = a.width
      if (a.height) props['height'] = a.height
    })())
    return holder
  }

  const inline = (children: PhrasingContent[]): PhrasingContent[] => {
    // 표준 문법은 `**"인용"**을`처럼 조사가 붙은 강조를 읽지 못한다. 남은 표식을 한 번 더 짝짓는다.
    let list = pairs(children, '*', (c) => ({ type: 'strong', children: c }))
    list = pairs(list, '=', (c) => wrap('mark', c))
    list = pairs(list, '+', (c) => wrap('ins', c))
    return list.flatMap((n) => (n.type === 'text' ? plain(n.value) : [n]))
  }
  /** 글자 하나하나에 대한 구버전 문법: 첨자, 블록 참조, 줄바꿈 */
  const plain = (value: string): PhrasingContent[] => {
    const out: PhrasingContent[] = []
    let at = 0
    for (const m of value.matchAll(/\(\(([a-f0-9]{6})\)\)|(?<![~\s])~([^\s~]{1,20})~(?!~)|\^([^\s^[\]]{1,20})\^|[ \t]*(\r\n|\n|\r)[ \t]*/g)) {
      if (m.index > at) out.push(txt(value.slice(at, m.index)))
      at = m.index + m[0].length
      if (m[1]) {
        const b = ctx.block(m[1])
        out.push(b ? wrap('span', [txt(`${b.text} ↗ ${b.title || tr('제목 없음')}`)], { className: ['block-ref'] }) : txt(m[0]))
      } else if (m[2]) out.push(wrap('sub', [txt(m[2])]))
      else if (m[3]) out.push(wrap('sup', [txt(m[3])]))
      else out.push({ type: 'break' })
    }
    if (at < value.length) out.push(txt(value.slice(at)))
    return out
  }

  const visit = (node: Parent): void => {
    node.children = (node.children as Nodes[]).flatMap((c): Nodes[] => {
      if (c.type === 'image' && c.url.startsWith(WIKI)) {
        // 임베드는 없던 기능이다. 글자 '!' 뒤의 위키링크로 본다 (명세 1.3)
        return [txt('!'), link({ type: 'link', url: c.url, children: [] })]
      }
      if (c.type === 'image') return [image(c.alt ?? '', c.url, c.title)]
      if (c.type === 'imageReference') {
        const def = definition(tree, c.identifier)
        return [def ? image(c.alt ?? '', def) : txt(`![${c.alt ?? ''}]`)]
      }
      if (c.type === 'link') return [link(c)]
      if (c.type === 'inlineMath') return mathNode(c.value, original(src.text.slice(c.position!.start.offset, c.position!.end.offset)), src.text[c.position!.end.offset!] ?? '')
      if (c.type === 'yaml') return [{ type: 'code', lang: 'yaml', value: c.value }]
      if (c.type === 'math') return [mathBlock(c.value)]
      if (c.type === 'code') return [codeBlock(c.lang ?? '', c.value)]
      return [c]
    }) as Parent['children']
    for (const c of node.children as Nodes[]) {
      if (c.type === 'blockquote') callout(c as never)
      if (c.type === 'listItem') emptyTask(c as never)
      if ('children' in c) visit(c as Parent)
    }
    if (['paragraph', 'heading', 'tableCell', 'emphasis', 'strong', 'delete', 'link'].includes(node.type)) node.children = inline(node.children as PhrasingContent[]) as Parent['children']
    if (node.type === 'listItem') dueDate(node)
  }
  /** 이미 묶은 공유 폴더 링크. 묶은 안쪽을 다시 지날 때 또 묶지 않는다 */
  const shared = new WeakSet<Link>()
  const link = (c: Link): PhrasingContent => {
    if (shared.has(c)) return c
    if (c.url.startsWith(WIKI)) {
      const inner = src.wikis[Number(c.url.slice(WIKI.length))]!
      // 제목 자체에 '|'나 '#'가 든 기록이 있으므로 전체를 먼저 찾는다 (명세 1.3)
      let hit = ctx.wiki(inner)
      let label = inner
      if (hit === undefined && /[|#]/.test(inner)) {
        const [target, alias] = inner.split('|') as [string, string?]
        hit = ctx.wiki(target.trim()) ?? ctx.wiki(target.split('#')[0]!.trim())
        label = alias?.trim() || target.trim()
      }
      return hit ? { type: 'link', url: hit, children: [txt(label)] } : wrap('span', [txt(label)], { className: ['wiki'] })
    }
    const url = urlOf(c.url)
    if (url.startsWith('#')) return { ...c, url: `#${ctx.prefix ?? ''}${safeDecode(url.slice(1))}` }
    const place = isFileLink(url) ? readFileLink(url) : null
    if (place?.server) {
      const a: Link = { type: 'link', url: place.href, children: c.children.length ? c.children : [txt(place.name)] }
      shared.add(a)
      return wrap('span', [txt('📎 '), a], { className: ['file'] })
    }
    if (safeHref(url)) return { ...c, url, children: c.children.length ? c.children : [txt(url)] }
    // 첨부와 이 컴퓨터에만 있는 파일은 받는 사람이 열 수 없으므로 이름만 남긴다
    return wrap('span', isFileRef(url) ? [txt('📎 '), ...c.children] : c.children, { className: ['file'] })
  }
  const mathNode = (value: string, raw: string, next: string): PhrasingContent[] => {
    const display = raw.startsWith('$$')
    // 금액 표기('$5와 $10')를 수식으로 읽지 않는다
    if (!display && (/^\$\s|\s\$$/.test(raw) || /\d/.test(next))) return [txt(raw)]
    // 문단 안에 들어가므로 span을 쓰고 화면에서는 블록으로 보인다
    return [wrap('span', [txt(value)], { className: ['math', display ? 'math-display' : 'math-inline'] })]
  }
  const mathBlock = (value: string): Paragraph => ({ type: 'paragraph', children: [txt(value)], data: { hName: 'div', hProperties: { className: ['math', 'math-display'] } } })
  const codeBlock = (lang: string, value: string): BlockContent => (/^(math|latex|tex)$/i.test(lang) ? mathBlock(value) : { type: 'code', lang: lang.toLowerCase() || null, value })
  const callout = (q: Parent & { data?: Record<string, unknown> }): void => {
    const p = q.children[0] as Paragraph | undefined
    const first = p?.type === 'paragraph' ? p.children[0] : undefined
    if (!p || first?.type !== 'text') return
    let kind = ''
    let title: PhrasingContent[] = []
    let rest: PhrasingContent[] = []
    const bracket = /^\[!([A-Za-z][\w-]*)\][+-]?[ \t]*/.exec(first.value)
    const strong = p.children[1]
    if (bracket) {
      kind = bracket[1]!.toLowerCase()
      const line = [txt(first.value.slice(bracket[0].length)), ...p.children.slice(1)] as PhrasingContent[]
      const i = line.findIndex((c) => c.type === 'break' || (c.type === 'text' && /[\r\n]/.test(c.value)))
      if (i < 0) title = line
      else {
        const [head, ...tail] = line[i]!.type === 'text' ? (line[i] as Text).value.split(/\r\n|\n|\r/) : ['']
        title = [...line.slice(0, i), txt(head ?? '')]
        rest = [txt(tail.join('\n')), ...line.slice(i + 1)]
      }
    } else if (/^(?:📝|ℹ️?|💡|⚠️?|🚨|✅|❗️?|🔴)\s*$/u.test(first.value) && strong?.type === 'strong') {
      kind = strong.children.map((c) => (c.type === 'text' ? c.value : '')).join('').toLowerCase()
      if (!CALLOUTS[kind]) return
      rest = p.children.slice(2)
      if (rest[0]?.type === 'text') rest[0] = txt(rest[0].value.replace(/^[ \t]*(\r\n|\n|\r)?/, ''))
    } else return
    const c = CALLOUTS[kind] ?? { emoji: '📌', label: same(kind.toUpperCase()) }
    const hasText = (l: PhrasingContent[]): boolean => l.some((n) => n.type !== 'text' || n.value.trim())
    const head: Paragraph = { type: 'paragraph', children: hasText(title) ? [txt(`${c.emoji} `), ...title] : [txt(`${c.emoji} ${tr(c.label)}`)], data: { hProperties: { className: ['callout-title'] } } }
    q.children = [head, ...(hasText(rest) ? [{ type: 'paragraph', children: rest } as Paragraph] : []), ...q.children.slice(1)] as Parent['children']
    q.data = { hName: 'div', hProperties: { className: ['callout', `callout-${CALLOUTS[kind] ? kind : 'note'}`] } }
  }
  /** 내용이 아직 없는 체크 항목. 표준 문법은 글자 '[ ]'로 읽는다. */
  const emptyTask = (item: Parent & { checked?: boolean | null }): void => {
    const p = item.children[0] as Paragraph | undefined
    const only = p?.type === 'paragraph' && p.children.length === 1 ? p.children[0] : undefined
    const m = item.checked == null && only?.type === 'text' ? /^\[([ xX])\]\s*$/.exec(only.value) : null
    if (m) {
      item.checked = m[1] !== ' '
      p!.children = []
    }
  }
  const dueDate = (item: Parent): void => {
    const p = item.children[0] as Paragraph | undefined
    const checked = (item as { checked?: boolean | null }).checked
    if (p?.type !== 'paragraph' || checked == null) return
    const i = p.children.findIndex((c) => c.type === 'break')
    let end = i < 0 ? p.children.length : i
    const on = cutDone(p.children.slice(0, end))
    const last = p.children[end - 1]
    const m = last?.type === 'text' ? /^(.*?)\s+>(\d{4}-\d{2}-\d{2})\s*$/s.exec(last.value) : null
    if (m) {
      p.children.splice(end - 1, 1, txt(`${m[1]} `), wrap('span', [txt(tr('기한 {m}', { m: m[2]! }))], { className: ['due'] }))
      end++
    }
    if (on && checked) p.children.splice(end, 0, txt(' '), wrap('span', [txt(tr('끝냄 {on}', { on }))], { className: ['due', 'finished'] }))
  }
  /** 할 일 첫 줄의 글에서 끝낸 날을 떼어 돌려준다. 끝나지 않은 일에 남은 날짜도 뗀다 */
  const cutDone = (line: PhrasingContent[]): string | null => {
    let on: string | null = null
    for (;;) {
      const text = line.map((c) => (c.type === 'text' ? c.value : '\ufffc')).join('').replace(/\s+>\d{4}-\d{2}-\d{2}\s*$/, '').trimEnd()
      const s = doneSpan(text)
      if (!s) return on
      on ??= s.on
      let at = 0
      for (const c of line) {
        const size = c.type === 'text' ? c.value.length : 1
        // 앞의 빈칸부터 날짜까지는 언제나 한 글 안에 있다
        if (c.type === 'text' && at <= s.from && s.to <= at + size) {
          c.value = c.value.slice(0, s.from - at) + c.value.slice(s.to - at)
          break
        }
        at += size
      }
    }
  }

  visit(tree)
  await Promise.all(jobs)
  const root = toHast(tree as Root, {
    allowDangerousHtml: true, clobberPrefix: ctx.prefix ?? '', footnoteLabel: tr('각주'), footnoteLabelProperties: {}, footnoteBackLabel: tr('본문으로'),
    handlers: { break: () => el('br') as never }
  }) as unknown as HRoot
  if (ctx.drawHtml && ctx.draw) await drawRaw(root, ctx.draw)
  buildRaw(root)
  await rawImages(root, ctx)
  await finish(root, ctx)
  sanitize(root)
  return root
}

function definition(tree: Root, id: string): string | null {
  let url: string | null = null
  const find = (n: Nodes): void => {
    if (n.type === 'definition' && n.identifier === id) url ??= n.url
    if ('children' in n) n.children.forEach(find)
  }
  find(tree)
  return url
}
export function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}
function fromDataUri(u: string): ImageFile | null {
  const m = /^data:(image\/[\w+.-]+)(;base64)?,(.*)$/is.exec(u)
  return m ? { mime: m[1]!.toLowerCase(), data: m[2] ? Buffer.from(m[3]!, 'base64') : Buffer.from(safeDecode(m[3]!)) } : null
}

function svgWidth(svg: string): number | null {
  const tag = /<svg\b[^>]*>/i.exec(svg)?.[0] ?? ''
  const w = /\bwidth\s*=\s*["']([\d.]+)(?:px)?["']/i.exec(tag)?.[1] ?? /\bviewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)/i.exec(tag)?.[1]
  return w && Number(w) > 0 ? Math.round(Math.min(2000, Number(w))) : null
}

const picture = (img: ImageFile, alt: string): HEl => el('p', { className: ['mermaid'] }, [
  el('img', { alt, src: `data:${img.mime};base64,${img.data.toString('base64')}`, ...(img.width && { width: Math.round(img.width) }) })
])
/** 모양을 정한 HTML 덩어리를 그림으로 바꾼다. 여러 덩어리로 갈라진 것과, 그림으로 만들면 링크나 첨부 그림이 사라지는 것은 그대로 둔다 */
async function drawRaw(parent: HRoot | HEl, draw: NonNullable<RenderContext['draw']>): Promise<void> {
  for (const [i, n] of parent.children.entries()) {
    if (isEl(n)) await drawRaw(n, draw)
    if (n.type !== 'raw' || !styled(n.value) || /<(?:a|img|details)[\s>]/i.test(n.value)) continue
    const tag = /^\s*<([a-z][\w-]*)/i.exec(n.value)?.[1]
    const count = (re: string): number => n.value.match(new RegExp(re, 'gi'))?.length ?? 0
    if (!tag || count(`<${tag}(?=[\\s>])`) !== count(`</${tag}\\s*>`)) continue
    const img = await draw('html', n.value).catch(() => null)
    if (img) parent.children[i] = picture(img, 'HTML')
  }
}

/** 본문에 HTML로 직접 쓴 <img>도 첨부 폴더에서 찾아 넣는다 */
async function rawImages(root: HRoot, ctx: RenderContext): Promise<void> {
  const list: HEl[] = []
  walk(root, (e) => void (e.tagName === 'img' && !/^data:/i.test(String(e.properties['src'] ?? 'data:')) && list.push(e)))
  for (const e of list) {
    const ref = String(e.properties['src'])
    const f = isFileRef(ref) ? await ctx.image(ref) : null
    if (f) e.properties['src'] = `data:${f.mime};base64,${f.data.toString('base64')}`
    else Object.assign(e, el('span', { className: ['missing'] }, [tr('[이미지: {properties}]', { properties: String(e.properties['alt'] ?? '') || ref })]))
  }
}

const lowlight = createLowlight(common)
/** 수식, 코드 색, Mermaid, 제목 위치, 체크 상태를 채운다 */
async function finish(root: HRoot, ctx: RenderContext): Promise<void> {
  const used = new Map<string, number>()
  const waits: Promise<void>[] = []
  walk(root, (e, parent) => {
    const cls = classes(e)
    if (cls.includes('math')) {
      const tex = textOf(e)
      e.children = mathTree(tex, cls.includes('math-display'))
      e.properties['dataTex'] = tex
    } else if ((e.tagName === 'td' || e.tagName === 'th') && e.properties['align']) {
      // 스타일시트의 text-align이 align 속성보다 앞서므로 직접 지정한다
      e.properties['style'] = [e.properties['style'], `text-align: ${String(e.properties['align']).replace(/[^a-z]/gi, '')}`].filter(Boolean).join('; ')
    } else if (e.tagName === 'a') {
      // 링크 안의 링크는 HTML에서 허용되지 않는다 (그림 링크 등)
      walk(e, (inner) => void (inner.tagName === 'a' && Object.assign(inner, { tagName: 'span', properties: {} })))
    } else if (/^h[1-6]$/.test(e.tagName) && !e.properties['id']) {
      const slug = textOf(e).trim().toLowerCase().replace(/[.,:()]/g, '').replace(/\s+/g, '-')
      const n = used.get(slug) ?? 0
      used.set(slug, n + 1)
      e.properties['id'] = `${ctx.prefix ?? ''}${slug}${n ? `-${n}` : ''}`
    } else if (e.tagName === 'pre' && isEl(e.children[0], 'code')) {
      const code = e.children[0]
      const lang = classes(code).find((c) => c.startsWith('language-'))?.slice(9) ?? ''
      const value = textOf(code).replace(/\n$/, '')
      const drawn = lang === 'mermaid' ? null : drawKind(lang, value)
      const made = lang === 'mermaid' ? ctx.mermaid?.(value) : drawn && ctx.draw?.(drawn, value)
      if (made) {
        waits.push(made.catch(() => null).then((img) => {
          if (img) parent.children[parent.children.indexOf(e)] = picture(img, drawn ? drawn.toUpperCase() : tr('Mermaid 다이어그램'))
        }))
      } else if (lang && lowlight.registered(lang)) code.children = lowlight.highlight(lang, value).children as HNode[]
    } else if (e.tagName === 'li' && cls.includes('task-list-item')) {
      const box = e.children.flatMap((c) => (isEl(c) ? [c, ...c.children] : [])).find((c): c is HEl => isEl(c, 'input'))
      if (box?.properties['checked']) e.properties['className'] = [...cls, 'done']
    } else if (e.tagName === 'section' && 'dataFootnotes' in e.properties) e.properties['className'] = ['footnotes']
  })
  await Promise.all(waits)
}

function mathTree(tex: string, displayMode: boolean): HNode[] {
  try {
    // MathML만 쓰면 글꼴 파일 없이도 Chromium과 Word가 직접 그린다
    const nodes = parseTrusted(katex.renderToString(tex, { displayMode, output: 'mathml', throwOnError: true, trust: false, strict: false }))
    return isEl(nodes[0]) && nodes[0].tagName === 'span' ? nodes[0].children : nodes
  } catch {
    return [el('code', { className: ['math-error'] }, [tex])]
  }
}
