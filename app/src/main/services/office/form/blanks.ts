/**
 * 양식의 XML에서 `{{이름}}`을 찾아 번호표로 바꾼다. XML을 풀었다가 다시 쓰지 않고 원문의 자리만 고쳐서, 나머지는 한 글자도 달라지지 않는다.
 * Word는 빈칸 하나를 여러 조각(run)에 나누어 적기도 하므로 문단의 글을 모아서 찾는다.
 */
import { Parser } from 'htmlparser2'
import { listBlank } from '../../../../shared/form/names'
import type { ListField } from '../../../../shared/form/types'

/** 번호표를 둘러싸는 글자. 일반 글에는 없는 자리(PUA)다 */
export const MARK_START = '\uE000'
export const MARK_END = '\uE001'
export const markKey = (n: number): string => `b${n}`

/** 빈칸 자리의 글꼴과 크기. size는 Word처럼 반 포인트다 */
export interface Look { font?: { ascii?: string; hAnsi?: string; eastAsia?: string; cs?: string }; size?: number }
export interface Blank {
  name: string
  list?: string
  field?: ListField
  /** 문단에 이것만 있다 */
  alone: boolean
  /** 글만 받는 자리: 문장 가운데, 머리글과 바닥글, 글만 받는 컨트롤 안 */
  plain: boolean
  look: Look
  /** 표 칸의 폭(dxa) */
  width?: number
}
export type Mark = Blank & { key: string; /** 되풀이한 줄의 몇째인지 */ item?: number }

interface Range { from: number; to: number }
interface Row { from: number; to: number; lists: Set<string> }
/** 원문의 from..to를 text로 바꾼다. blank가 있으면 그 자리에 번호표를 넣는다 */
interface Edit extends Range { text: string; blank?: Blank }
export interface Scan { blanks: Blank[]; edits: Edit[]; rows: Row[] }

/** 콘텐츠 컨트롤. drop은 채운 칸에 남으면 안 되는 표시(안내 글 표시, 데이터 연결)의 자리다 */
interface Control { textOnly: boolean; drop: Range[] }
interface Piece { open: number; openEnd: number; preserve: boolean; start: number; look: Look; controls: readonly Control[] }
/** 문단 글의 글자 하나가 원문의 어디인지. 탭과 줄 바꿈은 자리가 없다 */
interface Char extends Range { piece: Piece }
interface Paragraph { text: string; chars: (Char | null)[]; other: boolean }

const ENTITY = /&(#x[0-9a-fA-F]+|#\d+|lt|gt|amp|quot|apos);/y
const NAMED: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" }
function decodeInto(p: Paragraph, piece: Piece, xml: string, from: number, to: number): void {
  for (let i = from; i < to;) {
    ENTITY.lastIndex = i
    const found = xml[i] === '&' ? ENTITY.exec(xml) : null
    let text = xml[i]!
    let next = i + 1
    if (found) {
      const e = found[1]!
      const code = e[0] === '#' ? Number(e[1] === 'x' ? `0x${e.slice(2)}` : e.slice(1)) : 0
      text = NAMED[e] ?? (code <= 0x10ffff ? String.fromCodePoint(code) : '')
      next = ENTITY.lastIndex
    }
    for (const unit of text.split('')) {
      p.text += unit
      p.chars.push({ from: i, to: next, piece })
    }
    i = next
  }
}

/** 그림, 도형, 각주 표시처럼 글이 아닌 것. 이것이 있는 문단은 통째로 바꾸지 않는다 */
const OTHER = new Set(['w:drawing', 'w:pict', 'w:object', 'w:sym', 'w:footnoteReference', 'w:endnoteReference', 'w:fldChar', 'w:fldSimple', 'mc:AlternateContent', 'm:oMath'])
/** 남아 있으면 Word가 채운 글을 안내 글로 다루거나 연결된 값으로 덮어쓴다 */
const STALE = new Set(['w:showingPlcHdr', 'w:dataBinding', 'w15:dataBinding'])
const BREAKS: Record<string, string> = { 'w:tab': '\t', 'w:br': '\n', 'w:cr': '\n' }
const BLANK = /\{\{([^{}\n\t]{1,80})\}\}/g

export function scanPart(xml: string, kind: 'body' | 'headfoot'): Scan {
  const scan: Scan = { blanks: [], edits: [], rows: [] }
  const paragraphs: Paragraph[] = []
  const rows: Row[] = []
  const controls: Control[] = []
  const stale: number[] = []
  const cells: { width?: number }[] = []
  const names: string[] = []
  let deleted = 0
  let look: Look = {}
  let piece: Piece | null = null

  const close = (p: Paragraph): void => {
    for (const m of p.text.matchAll(BLANK)) {
      const name = m[1]!.trim().normalize('NFC')
      if (!name || name.length > 60) continue
      const chars = p.chars.slice(m.index, m.index + m[0].length) as Char[]
      const list = listBlank(name)
      const alone = !p.other && p.text.trim() === m[0]
      const textOnly = controls.some((c) => c.textOnly)
      const width = cells.at(-1)?.width
      const blank: Blank = { name, ...list, alone, plain: kind === 'headfoot' || textOnly || !alone, look: chars[0]!.piece.look, ...(width && { width }) }
      scan.blanks.push(blank)
      const row = rows.at(-1)
      if (row && list) row.lists.add(list.list)
      // 빈칸을 감싼 컨트롤의 표시를 지운다. 같은 컨트롤은 한 번만
      for (const c of chars[0]!.piece.controls) for (const r of c.drop.splice(0)) scan.edits.push({ ...r, text: '' })
      let last = -1
      chars.forEach((c, i) => {
        // &lt; 하나가 두 글자이면 자리가 같다
        if (c.from === last) return
        last = c.from
        scan.edits.push({ from: c.from, to: c.to, text: '', ...(!i && { blank }) })
        const { piece: at } = c
        if (!at.preserve) {
          at.preserve = true
          scan.edits.push({ from: at.openEnd, to: at.openEnd, text: ' xml:space="preserve"' })
        }
      })
    }
  }

  const parser = new Parser({
    onopentag(name, attrs) {
      names.push(name)
      const paragraph = paragraphs.at(-1)
      if (name === 'w:del' || name === 'w:moveFrom') deleted++
      else if (name === 'w:p') paragraphs.push({ text: '', chars: [], other: false })
      else if (name === 'w:r') look = {}
      else if (name === 'w:tr') rows.push({ from: parser.startIndex, to: 0, lists: new Set() })
      else if (name === 'w:tc') cells.push({})
      else if (name === 'w:tcW' && cells.length && (attrs['w:type'] ?? 'dxa') === 'dxa') cells.at(-1)!.width = Number(attrs['w:w']) || undefined
      else if (name === 'w:sdt') controls.push({ textOnly: false, drop: [] })
      else if (STALE.has(name) && names.at(-2) === 'w:sdtPr') stale.push(parser.startIndex)
      else if (name === 'w:text' && names.at(-2) === 'w:sdtPr' && controls.length) controls.at(-1)!.textOnly = true
      else if (name === 'w:rFonts' && names.at(-3) === 'w:r') {
        const font = Object.fromEntries((['ascii', 'hAnsi', 'eastAsia', 'cs'] as const).flatMap((k) => (attrs[`w:${k}`] ? [[k, attrs[`w:${k}`]!]] : [])))
        if (Object.keys(font).length) look = { ...look, font }
      } else if (name === 'w:sz' && names.at(-3) === 'w:r') look = { ...look, size: Number(attrs['w:val']) || undefined }
      else if (name === 'w:t' && paragraph && !deleted) {
        const open = parser.startIndex
        piece = { open, openEnd: parser.endIndex, preserve: attrs['xml:space'] === 'preserve', start: parser.endIndex + 1, look, controls: [...controls] }
      } else if (paragraph && BREAKS[name] && names.at(-2) === 'w:r') {
        paragraph.text += BREAKS[name]
        paragraph.chars.push(null)
      }
      if (paragraph && OTHER.has(name)) paragraph.other = true
    },
    onclosetag(name) {
      names.pop()
      if (STALE.has(name) && names.at(-1) === 'w:sdtPr') controls.at(-1)?.drop.push({ from: stale.pop()!, to: parser.endIndex + 1 })
      else if (name === 'w:del' || name === 'w:moveFrom') deleted--
      else if (name === 'w:t' && piece) {
        decodeInto(paragraphs.at(-1)!, piece, xml, piece.start, parser.startIndex)
        piece = null
      } else if (name === 'w:p') close(paragraphs.pop()!)
      else if (name === 'w:tc') cells.pop()
      else if (name === 'w:sdt') controls.pop()
      else if (name === 'w:tr') {
        const row = rows.pop()!
        row.to = parser.endIndex + 1
        if (row.lists.size) scan.rows.push(row)
      }
    }
  }, { xmlMode: true, decodeEntities: false })
  parser.write(xml)
  parser.end()
  return scan
}

/** 되풀이한 줄에는 문서에서 하나뿐이어야 하는 표시를 남기지 않는다 */
const unique = (row: string, drawing: () => number): string =>
  row
    .replace(/ w14:(?:paraId|textId)="[^"]*"/g, '')
    .replace(/<w:(?:bookmarkStart|bookmarkEnd|commentRangeStart|commentRangeEnd|commentReference)\b[^>]*\/>/g, '')
    .replace(/(<wp:docPr\b[^>]*?\bid=")\d+"/g, (_, head: string) => `${head}${drawing()}"`)
    .replace(/<w:sdtPr>.*?<\/w:sdtPr>/gs, (pr) => pr.replace(/<w:id\b[^>]*\/>/g, ''))

export interface Filling {
  /** 되풀이할 줄의 수 */
  count(lists: readonly string[]): number
  /** 문서 전체에서 겹치지 않는 번호 */
  next(): number
  /** 되풀이한 줄의 빈칸에 바로 적을 XML. `<w:t>` 안에 들어간다. 없으면 번호표를 넣는다 */
  write(blank: Blank, item: number): string | undefined
}

/**
 * 빈칸을 번호표나 글로 바꾼 XML을 만든다. 목록 빈칸이 든 가장 안쪽 표 줄은 `count`만큼 되풀이한다.
 * 줄마다 번호표를 두면 채우는 시간이 줄 수의 제곱으로 늘어나므로, 되풀이한 줄의 글은 여기서 바로 적는다.
 */
export function markPart(xml: string, scan: Scan, fill: Filling): { xml: string; marks: Mark[] } {
  const marks: Mark[] = []
  const edits = [...scan.edits].sort((a, b) => a.from - b.from || a.to - b.to)
  // 안에 다른 되풀이 줄이 있는 줄은 되풀이하지 않는다
  const repeated = scan.rows.filter((r) => !scan.rows.some((x) => x.from > r.from && x.to < r.to)).sort((a, b) => a.from - b.from)
  let drawing = 100_000
  const apply = (from: number, to: number, item?: number): string => {
    let out = ''
    let at = from
    for (const e of edits) {
      if (e.from < from || e.to > to) continue
      let text = e.text
      if (e.blank) {
        const written = item === undefined ? undefined : fill.write(e.blank, item)
        if (written === undefined) {
          const key = markKey(fill.next())
          marks.push({ ...e.blank, key, ...(item !== undefined && e.blank.list && { item }) })
          text = `${MARK_START}${key}${MARK_END}`
        } else text = written
      }
      out += xml.slice(at, e.from) + text
      at = e.to
    }
    return out + xml.slice(at, to)
  }
  let out = ''
  let at = 0
  for (const row of repeated) {
    out += apply(at, row.from)
    const n = Math.max(1, fill.count([...row.lists]))
    for (let i = 0; i < n; i++) {
      const copy = apply(row.from, row.to, i)
      out += i ? unique(copy, () => drawing++) : copy
    }
    at = row.to
  }
  return { xml: out + apply(at, xml.length), marks }
}
