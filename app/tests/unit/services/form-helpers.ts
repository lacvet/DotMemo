/** 양식 시험: 손으로 적은 XML로 .docx를 만들고, 만든 문서를 되읽는다 */
import { join } from 'node:path'
import { expect } from 'vitest'
import { ZipReader } from '../../../src/main/services/data/zip'
import { type FillHost, fillForm } from '../../../src/main/services/office/form/fill'
import { openForm } from '../../../src/main/services/office/form/open'
import { render, type RenderContext } from '../../../src/main/services/export/markdown'
import { writeZip } from '../../../src/main/services/data/zip'
import type { FormFill } from '../../../src/shared/form/types'
import { PNG, put, tempDir } from './helpers'

export const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"'
const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
export const r = (text: string, rPr = ''): string => `<w:r>${rPr && `<w:rPr>${rPr}</w:rPr>`}<w:t xml:space="preserve">${esc(text)}</w:t></w:r>`
export const p = (...runs: string[]): string => `<w:p>${runs.join('')}</w:p>`
export const tc = (content: string, width = 3000): string => `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/></w:tcPr>${content}</w:tc>`
export const tr = (...cells: string[]): string => `<w:tr>${cells.join('')}</w:tr>`
export const tbl = (...rows: string[]): string => `<w:tbl><w:tblPr/><w:tblGrid/>${rows.join('')}</w:tbl>`
export const documentXml = (body: string): string => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${W}><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:left="1134" w:right="1134"/></w:sectPr></w:body></w:document>`

const TYPES = (main: string, extra: string[]): string => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.${main}.main+xml"/>${extra.join('')}</Types>`
const RELS = (items: string[]): string => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${items.join('')}</Relationships>`
const rel = (id: string, type: string, target: string): string => `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${target}"/>`

export interface Made { body: string; header?: string; footer?: string; template?: boolean; extra?: Record<string, string>; name?: string }

export async function makeForm(o: Made): Promise<string> {
  const file = join(tempDir(), o.name ?? (o.template ? '양식.dotx' : '양식.docx'))
  const parts: Record<string, string> = {}
  const overrides: string[] = []
  const links: string[] = []
  for (const [kind, tag, content] of [['header', 'hdr', o.header], ['footer', 'ftr', o.footer]] as const) {
    if (content === undefined) continue
    parts[`word/${kind}1.xml`] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:${tag} ${W}>${content}</w:${tag}>`
    overrides.push(`<Override PartName="/word/${kind}1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.${kind}+xml"/>`)
    links.push(rel(kind, kind, `${kind}1.xml`))
  }
  Object.assign(parts, {
    '[Content_Types].xml': TYPES(o.template ? 'template' : 'document', overrides),
    '_rels/.rels': RELS([rel('rId1', 'officeDocument', 'word/document.xml')]),
    'word/_rels/document.xml.rels': RELS(links),
    'word/document.xml': documentXml(o.body),
    ...o.extra
  })
  await writeZip(file, Object.entries(parts).map(([name, data]) => ({ name, data })), null)
  return file
}

export async function partsOf(docx: Buffer | string): Promise<Record<string, string>> {
  const file = typeof docx === 'string' ? docx : put(join(tempDir(), 'a.docx'), docx)
  const zip = await ZipReader.open(file)
  const all: Record<string, string> = {}
  for (const e of zip.entries) all[e.name] = (await zip.read(e)).toString('utf8')
  zip.close()
  return all
}

/** 열고 닫는 태그가 짝이 맞는지. 글 속의 `<`는 모두 `&lt;`라 태그만 남는다 */
export function wellFormed(xml: string): boolean {
  const open: string[] = []
  for (const m of xml.replace(/<\?[^>]*\?>/g, '').matchAll(/<(\/?)([\w:.-]+)((?:\s+[\w:.-]+="[^"<]*")*)\s*(\/?)>|</g)) {
    if (m[2] === undefined) return false
    if (m[1]) { if (open.pop() !== m[2]) return false }
    else if (!m[4]) open.push(m[2])
  }
  return !open.length
}

const ctx: RenderContext = { image: () => ({ mime: 'image/png', data: PNG }), wiki: () => undefined, block: () => null }
export const host: FillHost = { body: (md) => render(md, ctx), toPng: async () => null }

/** 채운 문서의 파일들. XML이 모두 닫혔고 번호표가 남지 않았는지 함께 본다 */
export async function filled(path: string, req: Partial<Pick<FormFill, 'values' | 'lists'>>): Promise<Record<string, string>> {
  const all = await partsOf(await fillForm(await openForm(path), { values: {}, lists: {}, ...req }, host))
  for (const [name, xml] of Object.entries(all)) {
    if (!/\.(xml|rels)$/.test(name)) continue
    expect(wellFormed(xml), name).toBe(true)
    expect(xml, name).not.toMatch(/[\ue000\ue001]b\d/)
  }
  return all
}

/** 문단마다의 글 */
export const paragraphs = (xml: string): string[] =>
  [...xml.matchAll(/<w:p(?:\s[^>]*)?>.*?<\/w:p>|<w:p(?:\s[^>]*)?\/>/gs)].map((m) =>
    [...m[0].matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>|<w:br\/>/g)].map((t) => t[1] ?? '\n').join('').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'))
