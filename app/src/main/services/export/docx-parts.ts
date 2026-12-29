/** HTML 트리의 본문 → Word의 문단, 목록, 표, 그림 조각. 번호 목록과 각주의 정의를 모아 두고, 문서를 만드는 쪽이 가져다 쓴다 */
import { lang, tr } from '../../../shared/i18n'
import {
  AlignmentType, Bookmark, BorderStyle, ExternalHyperlink, type FileChild, FootnoteReferenceRun, HeadingLevel, type IFontAttributesProperties, ImageRun, InternalHyperlink, type IParagraphOptions, type IRunOptions, LevelFormat,
  PageBreak, Paragraph, type ParagraphChild, ShadingType, Table, TableCell, TableRow, TextRun, WidthType
} from 'docx'
import { readFileLink } from '../../../shared/file-link'
import { FACES } from './faces'
import { classes, type HEl, type HNode, type HRoot, isEl, textOf } from './hast'
import { imageSize } from './image-size'
import { safeDecode } from './markdown'
import { toDocxMath } from './math-docx'

const face = ({ west, east }: { west: string; east: string }): IFontAttributesProperties => ({ ascii: west, hAnsi: west, eastAsia: east, cs: west })
/** A4 본문 폭 (좌우 여백 3cm) */
export const WIDTH_DXA = 11906 - 2 * 1701
const HEIGHT_PX = 850
const COLORS: Record<string, string> = { note: '389AF0', tip: '38B260', info: '3B82F6', success: '10B981', warning: 'F0A020', important: 'A050D0', caution: 'E04040', danger: 'EF4444' }
const tint = (hex: string): string => (hex.match(/../g) ?? []).map((h) => Math.round(255 - (255 - Number.parseInt(h, 16)) * 0.1).toString(16).padStart(2, '0')).join('').toUpperCase()

/** Word가 그리지 못하는 형식(webp, svg, avif)을 PNG로 바꾼다. 없으면 자리 글자로 남긴다. */
export interface Raster {
  data: Buffer
  /** 화면에서의 크기. 실제 픽셀은 더 촘촘할 수 있다. */
  width: number
  height: number
}
export type ToPng = (mime: string, data: Buffer) => Promise<Raster | null>

/** 글자 하나에 겹치는 서식. docx의 옵션은 읽기 전용이라 새 객체를 만든다. */
export type Fmt = Partial<IRunOptions>

/** 남의 문서(회사 양식)에 넣을 때 다르게 하는 것. 모두 비우면 앱의 Word 내보내기와 같다 */
export interface PartsOptions {
  /** 모든 글에 얹는 글꼴과 크기. 없으면 문서의 기본을 따른다 */
  run?: Fmt
  /** 표와 그림이 넘지 않을 폭(dxa) */
  width?: number
  /** 'style'은 Word의 제목 스타일과 책갈피, 'bold'는 굵은 문단. 굵은 문단은 문서의 목차와 번호를 바꾸지 않는다 */
  headings?: 'style' | 'bold'
  /** 'word'는 Word의 각주, 'inline'은 그 자리의 (주: …). 문서의 각주 번호를 건드리지 않는다 */
  footnotes?: 'word' | 'inline'
}
interface Block { indent: number; quote?: { color: string; fill: string }; list?: { ref: string; level: number }; align?: (typeof AlignmentType)[keyof typeof AlignmentType]; keepNext?: boolean; spacing?: IParagraphOptions['spacing'] }

export class DocxParts {
  private numbering: { reference: string; start: number; bullet: boolean }[] = []
  readonly footnotes: Record<number, { children: Paragraph[] }> = {}
  private notes = new Map<string, number>()
  private inlineNotes = new Map<string, HEl>()
  private bookmarks = 0
  private mono = face({ west: 'Consolas', east: FACES[lang()].east })
  private width: number
  constructor(private toPng: ToPng, private options: PartsOptions = {}) {
    this.width = options.width ?? WIDTH_DXA
  }
  /** 다음 조각부터 다른 옵션으로 만든다. 번호 목록의 이름은 이어져 겹치지 않는다 */
  restyle(options: PartsOptions): this {
    this.options = options
    this.width = options.width ?? WIDTH_DXA
    return this
  }
  private text(o: IRunOptions): TextRun {
    return new TextRun({ ...this.options.run, ...o })
  }

  /** 만든 조각이 쓰는 글머리표와 번호의 모양. 문서의 numbering 설정에 넣는다 */
  listStyles() {
    return this.numbering.map((n) => ({
      reference: n.reference,
      levels: Array.from({ length: 9 }, (_, level) => ({
        level, start: level === 0 ? n.start : 1, alignment: AlignmentType.LEFT,
        format: n.bullet ? LevelFormat.BULLET : LevelFormat.DECIMAL,
        text: n.bullet ? ['•', '◦', '▪'][level % 3]! : `%${level + 1}.`,
        style: { paragraph: { indent: { left: 480 * (level + 1), hanging: 360 } } }
      }))
    }))
  }

  // ── 각주 ──
  async collectNotes(body: HRoot): Promise<void> {
    const i = body.children.findIndex((c) => isEl(c, 'section') && classes(c).includes('footnotes'))
    if (i < 0) return
    const [section] = body.children.splice(i, 1) as [HEl]
    const items: HEl[] = []
    const find = (e: HEl): void => { for (const c of e.children) if (isEl(c, 'li')) items.push(c); else if (isEl(c)) find(c) }
    find(section)
    for (const li of items) {
      if (this.options.footnotes === 'inline') {
        dropBackrefs(li)
        this.inlineNotes.set(String(li.properties['id'] ?? '').toLowerCase(), li)
        continue
      }
      const id = Object.keys(this.footnotes).length + 1
      this.notes.set(String(li.properties['id'] ?? '').toLowerCase(), id)
      dropBackrefs(li)
      this.footnotes[id] = { children: [] }
      const parts = (await this.blocks(li.children, { indent: 0, spacing: { after: 0 } })).filter((p): p is Paragraph => p instanceof Paragraph)
      this.footnotes[id] = { children: parts.length ? parts : [new Paragraph('')] }
    }
  }

  // ── 블록 ──
  private para(children: ParagraphChild[], b: Block, extra: IParagraphOptions = {}): Paragraph {
    const { quote } = b
    return new Paragraph({
      children, alignment: b.align, keepNext: b.keepNext, spacing: b.spacing,
      ...(b.list ? { numbering: { reference: b.list.ref, level: Math.min(8, b.list.level) } } : b.indent ? { indent: { left: b.indent } } : {}),
      ...(quote && { border: { left: { style: BorderStyle.SINGLE, size: 24, color: quote.color, space: 8 } }, shading: { type: ShadingType.CLEAR, color: 'auto', fill: quote.fill }, ...(!b.list && { indent: { left: b.indent + 200 } }) }),
      ...extra
    })
  }

  async blocks(nodes: HNode[], b: Block, fmt: Fmt = {}): Promise<FileChild[]> {
    const out: FileChild[] = []
    let run: ParagraphChild[] = []
    let first = true
    // 목록 항목의 첫 문단에만 번호를 붙이고, 이어지는 문단은 들여쓰기만 맞춘다
    const next = (): Block => {
      if (!b.list) return b
      const r = first ? b : { ...b, list: undefined, indent: 480 * (b.list.level + 1) }
      first = false
      return r
    }
    const flush = (): void => {
      if (run.length) out.push(this.para(run, next()))
      run = []
    }
    for (const n of nodes) {
      if (n.type === 'text' && !n.value.trim() && !run.length) continue
      if (!isEl(n) || !BLOCKS.has(n.tagName)) {
        // <br> 뒤의 줄바꿈 문자처럼 화면에 보이지 않는 공백은 inline이 정리한다
        run.push(...(await this.inline([n], fmt)))
        continue
      }
      flush()
      const inner = (extra: Partial<Block> = {}): Promise<FileChild[]> => this.blocks(n.children, { ...next(), ...extra }, fmt)
      const cls = classes(n)
      if (n.tagName === 'p' || (n.tagName === 'div' && cls.includes('math'))) {
        if (cls.includes('math')) {
          out.push(this.para(await this.inline([n], fmt), { ...next(), align: AlignmentType.CENTER }))
          continue
        }
        const title = cls.includes('callout-title')
        const only = n.children.filter((c) => c.type !== 'text' || c.value.trim())
        const center = cls.includes('mermaid') || (only.length === 1 && isEl(only[0]) && classes(only[0]).includes('math-display')) || n.children.some((c) => isEl(c) && classes(c).includes('align-center'))
        const right = n.children.some((c) => isEl(c) && classes(c).includes('align-right'))
        const align = center ? AlignmentType.CENTER : right ? AlignmentType.RIGHT : (alignOf(n) ?? b.align)
        out.push(this.para(await this.inline(n.children, title ? { ...fmt, bold: true } : fmt), { ...next(), align, ...(title && { keepNext: true }) }))
      } else if (/^h[1-6]$/.test(n.tagName) && this.options.headings === 'bold') {
        out.push(this.para(await this.inline(n.children, { ...fmt, bold: true }), { ...next(), align: alignOf(n), keepNext: true }))
      } else if (/^h[1-6]$/.test(n.tagName)) {
        const level = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3, HeadingLevel.HEADING_4, HeadingLevel.HEADING_5, HeadingLevel.HEADING_6][Number(n.tagName[1]) - 1]!
        out.push(this.para([new Bookmark({ id: bookmark(String(n.properties['id'] ?? `h${this.bookmarks++}`)), children: await this.inline(n.children, fmt) })], { ...next(), align: alignOf(n) }, { heading: level }))
      } else if (n.tagName === 'ul' || n.tagName === 'ol') out.push(...(await this.list(n, b, fmt)))
      else if (n.tagName === 'pre') {
        const lines = textOf(n).replace(/\n$/, '').split('\n')
        const runs = lines.map((t, i) => this.text({ text: t.replace(/\t/g, '    '), font: this.mono, size: 18, ...(i && { break: 1 }) }))
        out.push(this.para(runs, { ...next(), spacing: { before: 80, after: 160, line: 260 } }, { shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F4F4F8' }, border: Object.fromEntries(['top', 'bottom', 'left', 'right'].map((s) => [s, { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0', space: 6 }])) }))
      } else if (n.tagName === 'blockquote') out.push(...(await inner({ quote: { color: '7C3AED', fill: 'F5F0FF' } })))
      else if (n.tagName === 'hr') out.push(new Paragraph({ children: [], border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: 'CBD5E1', space: 1 } } }))
      else if (n.tagName === 'table') out.push(await this.table(n, b.indent), new Paragraph({ children: [], spacing: { after: 60, line: 120 } }))
      else if (cls.includes('callout')) {
        const color = COLORS[cls.find((c) => c.startsWith('callout-'))?.slice(8) ?? 'note'] ?? COLORS['note']!
        out.push(...(await inner({ quote: { color, fill: tint(color) } })))
      } else if (n.tagName === 'summary') out.push(this.para([this.text({ text: '▸ ', bold: true }), ...(await this.inline(n.children, { ...fmt, bold: true }))], { ...next(), keepNext: true }))
      else if (n.tagName === 'details') {
        const [head, rest] = [n.children.filter((c) => isEl(c, 'summary')), n.children.filter((c) => !isEl(c, 'summary'))]
        out.push(...(await this.blocks(head, next(), fmt)), ...(await this.blocks(rest, { ...b, list: undefined, indent: b.indent + 300 }, fmt)))
      } else if (/page-break-(after|before): always|break-(after|before): page/.test(String(n.properties['style'] ?? ''))) out.push(...(await inner()), new Paragraph({ children: [new PageBreak()] }))
      else out.push(...(await inner({ align: n.tagName === 'center' ? AlignmentType.CENTER : (alignOf(n) ?? b.align) })))
    }
    flush()
    return out
  }

  private async list(n: HEl, b: Block, fmt: Fmt): Promise<FileChild[]> {
    const level = b.list ? b.list.level + 1 : Math.max(0, Math.round(b.indent / 480))
    const bullet = n.tagName === 'ul'
    // 번호 목록은 목록마다 1(또는 지정한 번호)부터 다시 시작해야 하므로 각각 따로 정의한다
    const start = Number(n.properties['start'] ?? 1)
    const ref = bullet ? 'bullet' : `num-${this.numbering.length}`
    if (!bullet || !this.numbering.some((x) => x.reference === ref)) this.numbering.push({ reference: ref, start, bullet })
    const out: FileChild[] = []
    for (const li of n.children) {
      if (!isEl(li, 'li')) continue
      if (classes(li).includes('task-list-item')) out.push(...(await this.task(li, level, b, fmt)))
      else {
        const body = await this.blocks(li.children, { ...b, indent: 0, list: { ref, level }, spacing: { after: 60 } }, fmt)
        out.push(...(body.length ? body : [this.para([], { indent: 0, list: { ref, level } })]))
      }
    }
    return out
  }
  private async task(li: HEl, level: number, b: Block, fmt: Fmt): Promise<FileChild[]> {
    const holder = isEl(li.children.find((c) => isEl(c)), 'p') ? (li.children.find((c) => isEl(c)) as HEl) : li
    const i = holder.children.findIndex((c) => isEl(c, 'input'))
    const done = !!(holder.children[i] as HEl | undefined)?.properties['checked']
    const text = holder.children.slice(i + 1)
    const split = holder === li ? text.findIndex((c) => isEl(c) && BLOCKS.has(c.tagName)) : -1
    const line = split < 0 ? text : text.slice(0, split)
    const rest = holder === li ? (split < 0 ? [] : text.slice(split)) : li.children.slice(li.children.indexOf(holder) + 1)
    const left = 480 * (level + 1)
    // Word의 체크 상자 컨트롤은 다른 프로그램에서 깨진 글자로 보여 일반 글자로 쓴다
    const box = this.text({ text: `${done ? '☑' : '☐'}  `, font: 'Segoe UI Symbol' })
    const runs = await this.inline(trimStart(line), done ? { ...fmt, strike: true, color: '888888' } : fmt)
    return [
      this.para([box, ...runs], { ...b, list: undefined, spacing: { after: 60 } }, { indent: { left, hanging: 360 } }),
      ...(await this.blocks(rest, { ...b, list: undefined, indent: left }, fmt))
    ]
  }

  private async table(n: HEl, indent: number): Promise<Table> {
    const rows: { cells: HEl[]; head: boolean }[] = []
    const visit = (e: HEl, head: boolean): void => {
      for (const c of e.children) {
        if (!isEl(c)) continue
        if (c.tagName !== 'tr') visit(c, c.tagName === 'thead')
        else rows.push({ cells: c.children.filter((x): x is HEl => isEl(x, 'td') || isEl(x, 'th')), head: head || c.children.every((x) => !isEl(x, 'td')) })
      }
    }
    visit(n, false)
    const span = (c: HEl, k: string): number => Math.min(50, Math.max(1, Number(c.properties[k]) || 1))
    const cols = Math.max(1, ...rows.map((r) => r.cells.reduce((s, c) => s + span(c, 'colSpan'), 0)))
    // 글자 수에 비례해 열 폭을 나누되 한 열이 너무 좁거나 넓지 않게 한다
    const weight = Array.from({ length: cols }, (_, i) => Math.min(40, Math.max(6, ...rows.map((r) => (r.cells[i] ? [...textOf(r.cells[i])].reduce((s, ch) => s + (ch > '\u1100' ? 2 : 1), 0) : 0)))))
    const sum = weight.reduce((a, w) => a + w, 0)
    const total = this.width - indent
    const widths = weight.map((w) => Math.floor((total * w) / sum))
    const line = { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' }
    const out: TableRow[] = []
    for (const r of rows.length ? rows : [{ cells: [], head: false }]) {
      const cells: TableCell[] = []
      let at = 0
      for (const c of r.cells) {
        const colSpan = span(c, 'colSpan')
        const align = alignOf(c)
        const body = await this.blocks(c.children, { indent: 0, align, spacing: { after: 0 } }, r.head || c.tagName === 'th' ? { bold: true } : {})
        cells.push(new TableCell({
          children: body.length && !(body.at(-1) instanceof Table) ? (body as Paragraph[]) : [...(body as Paragraph[]), blank()], columnSpan: colSpan, rowSpan: span(c, 'rowSpan'),
          width: { size: widths.slice(at, at + colSpan).reduce((a, w) => a + w, 0), type: WidthType.DXA }, margins: { top: 60, bottom: 60, left: 110, right: 110 },
          ...((r.head || c.tagName === 'th') && { shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F1F5F9' } })
        }))
        at += colSpan
      }
      // 칸이 모자란 줄은 빈칸으로 채운다. Word는 열 수가 다른 줄을 어긋나게 그린다.
      if (!rows.some((x) => x.cells.some((c) => span(c, 'rowSpan') > 1))) for (; at < cols; at++) cells.push(new TableCell({ children: [blank()], width: { size: widths[at]!, type: WidthType.DXA } }))
      out.push(new TableRow({ children: cells, tableHeader: r.head, cantSplit: true }))
    }
    return new Table({ rows: out, columnWidths: widths, width: { size: total, type: WidthType.DXA }, ...(indent && { indent: { size: indent, type: WidthType.DXA } }), borders: { top: line, bottom: line, left: line, right: line, insideHorizontal: line, insideVertical: line } })
  }

  // ── 글자 ──
  async inline(nodes: HNode[], fmt: Fmt): Promise<ParagraphChild[]> {
    const out: ParagraphChild[] = []
    for (const n of nodes) {
      if (n.type === 'text') {
        // HTML로 적은 글에서는 줄이 바뀐 곳이 띄어쓰기다
        const text = n.value.replace(/(\S)[\r\n]+(?=\S)/g, '$1 ').replace(/[\r\n]+/g, fmt.font === this.mono ? ' ' : '')
        if (text) out.push(this.text({ ...fmt, text }))
        continue
      }
      if (!isEl(n)) continue
      const cls = classes(n)
      const go = (f: Fmt = {}): Promise<ParagraphChild[]> => this.inline(n.children, { ...fmt, ...f })
      if (cls.includes('math')) {
        const m = toDocxMath(n.children)
        out.push(m ?? this.text({ ...fmt, text: String(n.properties['dataTex'] ?? textOf(n)), font: this.mono }))
        continue
      }
      switch (n.tagName) {
        case 'br': out.push(this.text({ break: 1 })); break
        case 'strong': case 'b': case 'th': out.push(...(await go({ bold: true }))); break
        case 'em': case 'i': case 'cite': case 'var': case 'dfn': out.push(...(await go({ italics: true }))); break
        case 'del': case 's': case 'strike': out.push(...(await go({ strike: true }))); break
        case 'ins': case 'u': out.push(...(await go({ underline: {} }))); break
        case 'mark': out.push(...(await go({ shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'FFE066' } }))); break
        case 'sub': out.push(...(await go({ subScript: true }))); break
        case 'sup': {
          const a = n.children.find((c) => isEl(c, 'a') && 'dataFootnoteRef' in c.properties) as HEl | undefined
          const key = String(a?.properties['href'] ?? '').slice(1).toLowerCase()
          const id = a && this.notes.get(key)
          const note = a && this.inlineNotes.get(key)
          if (id) out.push(new FootnoteReferenceRun(id))
          else if (note) out.push(this.text({ ...fmt, text: ` (${tr('주@@각주')}: ` }), ...(await this.inline(inlineOf(note), fmt)), this.text({ ...fmt, text: ')' }))
          else out.push(...(await go({ superScript: true })))
          break
        }
        case 'code': case 'kbd': case 'samp': case 'tt': out.push(...(await go({ font: this.mono, size: 19, shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F1F5F9' } }))); break
        case 'small': out.push(...(await go({ size: 18 }))); break
        case 'a': {
          const href = String(n.properties['href'] ?? '')
          // 굵은 문단으로 넣은 머리글에는 책갈피가 없어 문서 안 링크는 글만 남긴다
          const inside = href.startsWith('#') && this.options.headings === 'bold'
          const children = await go(href && !inside ? { style: 'Hyperlink' } : {})
          if (inside) out.push(...children)
          else if (href.startsWith('#')) out.push(new InternalHyperlink({ anchor: bookmark(safeDecode(href.slice(1))), children }))
          else if (href) out.push(new ExternalHyperlink({ link: wordHref(href), children }))
          else out.push(...children)
          break
        }
        case 'img': out.push(await this.image(n, fmt)); break
        case 'input': out.push(this.text({ ...fmt, text: n.properties['checked'] ? '☑ ' : '☐ ' })); break
        default: {
          const color = /(?:^|;)\s*color:\s*#([0-9a-f]{6})\b/i.exec(String(n.properties['style'] ?? ''))?.[1] ?? /^#([0-9a-f]{6})$/i.exec(String(n.properties['color'] ?? ''))?.[1]
          out.push(...(await go({
            ...(color && { color }), ...(cls.includes('due') && { color: cls.includes('finished') ? '6B7280' : '7C3AED', size: 18 }), ...(cls.includes('block-ref') && { color: '6B7280' }), ...((cls.includes('missing') || cls.includes('external-image')) && { color: '888888' }),
            ...(/font-weight:\s*(bold|[6-9]00)/.test(String(n.properties['style'] ?? '')) && { bold: true })
          })))
        }
      }
    }
    return out
  }

  private async image(n: HEl, fmt: Fmt): Promise<ParagraphChild> {
    const m = /^data:(image\/[\w+.-]+);base64,(.*)$/s.exec(String(n.properties['src'] ?? ''))
    const alt = String(n.properties['alt'] ?? '')
    const fallback = this.text({ ...fmt, text: tr('[이미지: {properties}]', { properties: alt }), color: '888888' })
    if (!m) return fallback
    let mime = m[1]!
    let data: Buffer = Buffer.from(m[2]!, 'base64')
    let size = imageSize(data)
    if (!['image/png', 'image/jpeg', 'image/gif', 'image/bmp'].includes(mime) || !size) {
      const png = await this.toPng(mime, data)
      if (!png) return fallback
      mime = 'image/png'
      data = png.data
      size = png
    }
    const want = { w: Number(n.properties['width']) || 0, h: Number(n.properties['height']) || 0 }
    let w = want.w || (want.h ? (size.width * want.h) / size.height : size.width)
    let h = want.h || (size.height * w) / size.width
    const k = Math.min(1, Math.floor(this.width / 15) / w, HEIGHT_PX / h)
    w = Math.max(1, Math.round(w * k))
    h = Math.max(1, Math.round(h * k))
    const type = ({ 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/bmp': 'bmp' } as const)[mime as 'image/png']
    return new ImageRun({ type, data, transformation: { width: w, height: h }, altText: { name: alt || tr('이미지'), title: alt, description: alt } })
  }
}

const BLOCKS = new Set(['p', 'div', 'section', 'article', 'aside', 'header', 'footer', 'main', 'nav', 'center', 'figure', 'figcaption', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'pre', 'blockquote', 'hr', 'table', 'details', 'summary', 'dl', 'dt', 'dd'])
/** 각주 끝의 돌아가기 링크를 뗀다 */
function dropBackrefs(e: HEl): void {
  e.children = e.children.filter((c) => !(isEl(c, 'a') && 'dataFootnoteBackref' in c.properties))
  for (const c of e.children) if (isEl(c)) dropBackrefs(c)
}
/** 각주의 글을 한 문단 안에 넣을 수 있게 편다. 문단은 속만, 그 밖의 덩어리는 글만 */
function inlineOf(li: HEl): HNode[] {
  const out: HNode[] = []
  for (const c of li.children) {
    if (c.type === 'text' && !c.value.trim()) continue
    const part: HNode[] = !isEl(c) ? [c] : c.tagName === 'p' ? c.children : BLOCKS.has(c.tagName) ? [{ type: 'text', value: textOf(c).trim().replace(/\s+/g, ' ') }] : [c]
    out.push(...(out.length ? [{ type: 'text' as const, value: ' ' }] : []), ...trimEnd(part))
  }
  return out
}
function trimEnd(nodes: HNode[]): HNode[] {
  const last = nodes.at(-1)
  return last?.type === 'text' ? [...nodes.slice(0, -1), { type: 'text', value: last.value.trimEnd() }] : nodes
}
const blank = (): Paragraph => new Paragraph({ children: [], spacing: { after: 0 } })
/** Word가 공유 폴더를 적는 방식(file:///\\서버\…)으로 바꾼다. 한글을 %로 바꾸면 Windows가 다른 이름으로 읽는다 */
const wordHref = (href: string): string => {
  const place = /^file:/i.test(href) ? readFileLink(href) : null
  return place ? `file:///${place.path.replace(/[\s%#]/g, encodeURIComponent)}` : href
}
/** Word 책갈피 이름은 40자까지이고 공백을 쓸 수 없다 */
const bookmark = (id: string): string => id.replace(/\s+/g, '_').slice(0, 40) || '_'
function alignOf(n: HEl): Block['align'] {
  const v = String(n.properties['align'] ?? /text-align:\s*(\w+)/.exec(String(n.properties['style'] ?? ''))?.[1] ?? '')
  return v === 'center' ? AlignmentType.CENTER : v === 'right' ? AlignmentType.RIGHT : undefined
}
function trimStart(nodes: HNode[]): HNode[] {
  const [a, ...rest] = nodes
  return a?.type === 'text' ? [{ type: 'text', value: a.value.trimStart() }, ...rest] : nodes
}
