/** 시험에 쓰는 지어낸 Office 문서와 PDF */
import { createHash } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { writeZip } from '../../../src/main/services/data/zip'

export async function officeFile(dir: string, name: string, parts: Record<string, string>): Promise<string> {
  const path = join(dir, name)
  await writeZip(path, Object.entries(parts).map(([part, data]) => ({ name: part, data })), null)
  return path
}

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
const rels = (list: [id: string, type: string, target: string][]): string =>
  `<Relationships>${list.map(([id, type, target]) => `<Relationship Id="${id}" Type="http://x/${type}" Target="${target}"/>`).join('')}</Relationships>`

/* ----- Word ----- */
export const run = (text: string): string => `<w:r><w:t xml:space="preserve">${esc(text)}</w:t></w:r>`
export const para = (...inner: string[]): string => `<w:p><w:pPr><w:tabs><w:tab w:val="left"/></w:tabs></w:pPr>${inner.join('')}</w:p>`
export const story = (root: string, body: string): string => `<?xml version="1.0"?><w:${root} xmlns:w="x" xmlns:mc="y">${body}</w:${root}>`
export const docx = (dir: string, body: string, more: Record<string, string> = {}, name = 'a.docx'): Promise<string> =>
  officeFile(dir, name, { 'word/document.xml': story('document', `<w:body>${body}</w:body>`), ...more })

/* ----- PowerPoint ----- */
export const shapes = (...paragraphs: string[]): string => `<p:sld xmlns:a="a" xmlns:p="p">${paragraphs.map((t) => `<a:p><a:r><a:t>${esc(t)}</a:t></a:r></a:p>`).join('')}</p:sld>`
/** slides: 파일 번호 순서. order: 발표 차례(파일 번호) */
export function pptx(dir: string, slides: { text: string[]; memo?: string }[], order: number[]): Promise<string> {
  const parts: Record<string, string> = {
    'ppt/presentation.xml': `<p:presentation xmlns:p="p" xmlns:r="r"><p:sldIdLst>${order.map((n, i) => `<p:sldId id="${256 + i}" r:id="rId${n}"/>`).join('')}</p:sldIdLst></p:presentation>`,
    'ppt/_rels/presentation.xml.rels': rels(slides.map((_, i) => [`rId${i + 1}`, 'slide', `slides/slide${i + 1}.xml`]))
  }
  slides.forEach((s, i) => {
    parts[`ppt/slides/slide${i + 1}.xml`] = shapes(...s.text).replace('</p:sld>', '<a:p><a:fld type="slidenum"><a:t>99</a:t></a:fld></a:p></p:sld>')
    if (s.memo === undefined) return
    parts[`ppt/slides/_rels/slide${i + 1}.xml.rels`] = rels([['rId1', 'notesSlide', `../notesSlides/notesSlide${i + 1}.xml`]])
    parts[`ppt/notesSlides/notesSlide${i + 1}.xml`] = shapes(s.memo)
  })
  return officeFile(dir, 'a.pptx', parts)
}

/* ----- Excel ----- */
export interface SheetSpec { name: string; rows: string; state?: 'hidden' | 'veryHidden'; merges?: string[] }
export const textCell = (ref: string, text: string): string => `<c r="${ref}" t="inlineStr"><is><t>${esc(text)}</t></is></c>`
export const row = (n: number, ...cells: string[]): string => `<row r="${n}">${cells.join('')}</row>`
export function xlsx(dir: string, sheets: SheetSpec[], more: { shared?: string[]; styles?: string; locked?: boolean; from1904?: boolean } = {}, name = 'a.xlsx'): Promise<string> {
  const parts: Record<string, string> = {
    'xl/workbook.xml':
      `<workbook xmlns:r="r">${more.from1904 ? '<workbookPr date1904="1"/>' : ''}${more.locked ? '<workbookProtection lockStructure="1"/>' : ''}<sheets>` +
      sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"${s.state ? ` state="${s.state}"` : ''}/>`).join('') + '</sheets></workbook>',
    'xl/_rels/workbook.xml.rels': rels(sheets.map((_, i) => [`rId${i + 1}`, 'worksheet', i ? `worksheets/sheet${i + 1}.xml` : '/xl/worksheets/sheet1.xml']))
  }
  sheets.forEach((s, i) => (parts[`xl/worksheets/sheet${i + 1}.xml`] = `<x:worksheet xmlns:x="x"><x:sheetData>${s.rows}</x:sheetData>${s.merges ? `<x:mergeCells>${s.merges.map((ref) => `<x:mergeCell ref="${ref}"/>`).join('')}</x:mergeCells>` : ''}</x:worksheet>`))
  if (more.shared) parts['xl/sharedStrings.xml'] = `<sst>${more.shared.join('')}</sst>`
  if (more.styles) parts['xl/styles.xml'] = more.styles
  return officeFile(dir, name, parts)
}

/* ----- PDF ----- */
const PAD = Buffer.from('28bf4e5e4e758a4164004e56fffa01082e2e00b6d0683e802f0ca9fe6453697a', 'hex')
const md5 = (...parts: Buffer[]): Buffer => createHash('md5').update(Buffer.concat(parts)).digest()
function rc4(key: Buffer, data: Buffer): Buffer {
  const s = Array.from({ length: 256 }, (_, i) => i)
  for (let i = 0, j = 0; i < 256; i++) {
    j = (j + s[i]! + key[i % key.length]!) & 255
    ;[s[i], s[j]] = [s[j]!, s[i]!]
  }
  let i = 0
  let j = 0
  return Buffer.from(data.map((byte) => {
    i = (i + 1) & 255
    j = (j + s[i]!) & 255
    ;[s[i], s[j]] = [s[j]!, s[i]!]
    return byte ^ s[(s[i]! + s[j]!) & 255]!
  }))
}

export interface PdfSpec {
  /** 쪽마다 적을 줄. 빈 배열은 글 없는(스캔한) 쪽 */
  pages: string[][]
  /** 옛 한글 부호(KSC-EUC-H)로 적는다. 줄은 EUC-KR 바이트의 16진수다 */
  korean?: boolean
  /** 열 때 묻는 암호 */
  password?: string
  /** 글 복사를 막는다 */
  noCopy?: boolean
}

export function pdf(dir: string, spec: PdfSpec, name = 'a.pdf'): string {
  const objects: Buffer[] = []
  const add = (body: string | Buffer): number => objects.push(Buffer.from(body))
  add('<</Type/Catalog/Pages 2 0 R>>')
  add('')
  if (spec.korean) {
    add('<</Type/Font/Subtype/Type0/BaseFont/HYGoThic-Medium/Encoding/KSC-EUC-H/DescendantFonts[4 0 R]>>')
    add('<</Type/Font/Subtype/CIDFontType0/BaseFont/HYGoThic-Medium/CIDSystemInfo<</Registry(Adobe)/Ordering(Korea1)/Supplement 1>>/FontDescriptor 5 0 R>>')
    add('<</Type/FontDescriptor/FontName/HYGoThic-Medium/Flags 6/FontBBox[0 -200 1000 900]/ItalicAngle 0/Ascent 800/Descent -200/CapHeight 700/StemV 80>>')
  } else add('<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>')

  const secured = spec.password !== undefined || spec.noCopy
  const id = md5(Buffer.from(name))
  const pad = (s: string): Buffer => Buffer.concat([Buffer.from(s, 'latin1'), PAD]).subarray(0, 32)
  const owner = rc4(md5(pad('owner')).subarray(0, 5), pad(spec.password ?? ''))
  const permissions = spec.noCopy ? -4 & ~16 : -4
  const p = Buffer.alloc(4)
  p.writeInt32LE(permissions)
  const key = md5(pad(spec.password ?? ''), owner, p, id).subarray(0, 5)

  const kids: number[] = []
  for (const lines of spec.pages) {
    const text = lines.map((l, i) => `BT /F 12 Tf 50 ${750 - i * 20} Td ${spec.korean ? `<${l}>` : `(${l.replace(/[\\()]/g, '\\$&')})`} Tj ET`).join('\n')
    let stream: Buffer = Buffer.from(lines.length ? text : '50 50 100 100 re f', 'latin1')
    const number = objects.length + 1
    if (secured) stream = rc4(md5(key, Buffer.from([number & 255, number >> 8, 0, 0, 0])).subarray(0, 10), stream)
    add(Buffer.concat([Buffer.from(`<</Length ${stream.length}>>\nstream\n`), stream, Buffer.from('\nendstream')]))
    kids.push(add(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Resources<</Font<</F 3 0 R>>>>/Contents ${number} 0 R>>`))
  }
  objects[1] = Buffer.from(`<</Type/Pages/Count ${kids.length}/Kids[${kids.map((k) => `${k} 0 R`).join(' ')}]>>`)
  const encrypt = secured ? add(`<</Filter/Standard/V 1/R 2/P ${permissions}/O<${owner.toString('hex')}>/U<${rc4(key, PAD).toString('hex')}>>>`) : 0

  const chunks: Buffer[] = [Buffer.from('%PDF-1.6\n')]
  const offsets: number[] = []
  let at = chunks[0]!.length
  objects.forEach((body, i) => {
    const one = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`), body, Buffer.from('\nendobj\n')])
    offsets.push(at)
    at += one.length
    chunks.push(one)
  })
  const xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`
  const trailer = `trailer\n<</Size ${objects.length + 1}/Root 1 0 R${encrypt ? `/Encrypt ${encrypt} 0 R/ID[<${id.toString('hex')}><${id.toString('hex')}>]` : ''}>>\nstartxref\n${at}\n%%EOF\n`
  const path = join(dir, name)
  writeFileSync(path, Buffer.concat([...chunks, Buffer.from(xref + trailer)]))
  return path
}
