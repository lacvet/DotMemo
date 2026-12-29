/** 찾은 빈칸에 값을 넣어 새 문서를 만든다. `docx`의 patchDocument를 부르는 곳은 이 파일뿐이다 */
import { type FileChild, type ParagraphChild, patchDocument, PatchType, Table, Paragraph, TextRun } from 'docx'
import { ZipFile } from 'yazl'
import { blankKey } from '../../../../shared/form/names'
import type { FormFill, FormRow, FormValue, ListField } from '../../../../shared/form/types'
import { DocxParts, type ToPng } from '../../export/docx-parts'
import { type HRoot, isEl } from '../../export/hast'
import type { Part } from '../guard'
import { type Mark, MARK_END, MARK_START, markPart } from './blanks'
import type { OpenForm } from './open'
import { clean, plainText, split } from './plain'

export interface FillHost {
  /** 본문 조각의 Markdown → HTML 트리 */
  body(markdown: string): Promise<HRoot>
  toPng: ToPng
}
/** 표 칸의 안쪽 여백(dxa) */
const CELL_PADDING = 220
type Patch = { type: typeof PatchType.PARAGRAPH; children: ParagraphChild[] } | { type: typeof PatchType.DOCUMENT; children: FileChild[] }

const lines = (text: string): Patch => ({ type: PatchType.PARAGRAPH, children: split(text).map((t, i) => new TextRun({ text: t, ...(i && { break: 1 }) })) })
/** `<w:t>` 안에 바로 적는 글. 따옴표까지 바꿔, 되풀이한 줄을 다듬는 식이 글을 건드리지 않게 한다 */
const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }
const inline = (text: string): string => split(text).map((t) => t.replace(/[&<>"]/g, (c) => ESCAPES[c]!)).join('</w:t><w:br/><w:t xml:space="preserve">')

function zipOf(parts: readonly Part[]): Promise<Buffer> {
  const zip = new ZipFile()
  for (const p of parts) zip.addBuffer(p.data, p.name)
  zip.end()
  return new Promise((done, fail) => {
    const chunks: Buffer[] = []
    zip.outputStream.on('data', (c: Buffer) => chunks.push(c)).on('end', () => done(Buffer.concat(chunks))).on('error', fail)
  })
}

async function patchOf(mark: Mark, value: FormValue, parts: DocxParts, host: FillHost, width: number | undefined): Promise<Patch> {
  if ('text' in value) return lines(value.text)
  if (mark.plain) return lines(await plainText(value.markdown, (m) => host.body(m)))
  const body = await host.body(clean(value.markdown))
  const room = mark.width ? Math.max(1000, mark.width - CELL_PADDING) : width
  const { font, size } = mark.look
  parts.restyle({ headings: 'bold', footnotes: 'inline', ...(room && { width: room }), ...((font || size) && { run: { ...(font && { font }), ...(size && { size }) } }) })
  await parts.collectNotes(body)
  const blocks = body.children.filter((c) => c.type !== 'comment' && (c.type !== 'text' || c.value.trim()))
  if (!blocks.length) return lines('')
  // 문단 하나는 양식의 문단을 그대로 두고 글만 넣는다. 정렬과 글머리표가 남는다
  const only = blocks.length === 1 ? blocks[0]! : null
  if (only && isEl(only, 'p')) {
    parts.restyle({ headings: 'bold', footnotes: 'inline', ...(room && { width: room }) })
    return { type: PatchType.PARAGRAPH, children: await parts.inline(only.children, {}) }
  }
  const children = (await parts.blocks(body.children, { indent: 0 })).filter((c) => c instanceof Paragraph || c instanceof Table)
  return { type: PatchType.DOCUMENT, children }
}

export async function fillForm(form: OpenForm, req: Pick<FormFill, 'values' | 'lists'>, host: FillHost): Promise<Buffer> {
  const values = new Map(Object.entries(req.values).map(([name, v]) => [blankKey(name), v]))
  const lists = new Map<string, readonly FormRow[]>(Object.entries(req.lists).map(([name, rows]) => [blankKey(name), rows]))
  const rowsOf = (list: string): readonly FormRow[] => lists.get(blankKey(list)) ?? []
  const field = (name: ListField, row: FormRow | undefined, i: number): string => (row ? (row[name] ?? (name === 'no' ? String(i + 1) : '')) : '')
  let serial = 0
  const marks: Mark[] = []
  const xml = new Map<string, string>()
  for (const part of form.scans) {
    if (!part.scan.blanks.length) continue
    const out = markPart(part.xml, part.scan, {
      count: (heads) => Math.max(...heads.map((h) => rowsOf(h).length)),
      next: () => ++serial,
      write(blank, item) {
        if (blank.list) return inline(field(blank.field!, rowsOf(blank.list)[item], item))
        const value = values.get(blankKey(blank.name)) ?? { text: '' }
        return 'text' in value ? inline(value.text) : undefined
      }
    })
    xml.set(part.name, out.xml)
    marks.push(...out.marks)
  }
  const data = await zipOf(form.parts.map((p) => {
    if (p.name === '[Content_Types].xml') return { name: p.name, data: Buffer.from(p.data.toString('utf8').replace('wordprocessingml.template.main+xml', 'wordprocessingml.document.main+xml')) }
    const marked = xml.get(p.name)
    return marked === undefined ? p : { name: p.name, data: Buffer.from(marked) }
  }))

  const parts = new DocxParts(host.toPng)
  const patches: Record<string, Patch> = {}
  for (const mark of marks) {
    // 여기 오는 목록 빈칸은 되풀이하지 않는 자리의 것뿐이다. 모든 줄을 줄 바꿈으로 잇는다
    if (mark.list) patches[mark.key] = lines(rowsOf(mark.list).map((row, i) => field(mark.field!, row, i)).join('\n'))
    else patches[mark.key] = await patchOf(mark, values.get(blankKey(mark.name)) ?? { text: '' }, parts, host, form.width)
    // 빈칸이 많아도 화면이 멈추지 않게 가끔 다른 일에 차례를 준다
    if (Number(mark.key.slice(1)) % 100 === 0) await new Promise((r) => setImmediate(r))
  }
  return patchDocument({
    outputType: 'nodebuffer', data, patches, keepOriginalStyles: true, recursive: false,
    placeholderDelimiters: { start: MARK_START, end: MARK_END }, numbering: { config: parts.listStyles() }
  })
}
