/** 본보기 양식: 앱이 아는 이름을 적어 둔 회의록과 주간 업무 보고. 화면의 언어로 만든다 */
import { AlignmentType, BorderStyle, Document, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from 'docx'
import { LIST_FIELDS } from '../../../../shared/form/names'
import type { ListField, SampleKind } from '../../../../shared/form/types'
import { lang, tr } from '../../../../shared/i18n'
import { MEETING_BODY } from '../../../../shared/meeting'
import { FACES } from '../../export/faces'

const WIDTH = 11906 - 2 * 1134
const slot = (name: string): string => `{{${name}}}`
const line = { style: BorderStyle.SINGLE, size: 4, color: '808080' }

function cell(text: string, width: number, head = false): TableCell {
  return new TableCell({
    width: { size: width, type: WidthType.DXA },
    ...(head && { shading: { fill: 'F2F2F2', type: 'clear', color: 'auto' } }),
    margins: { top: 60, bottom: 60, left: 110, right: 110 },
    children: [new Paragraph({ children: [new TextRun({ text, bold: head })], spacing: { after: 0 } })]
  })
}
function table(widths: number[], rows: { texts: string[]; head: boolean[] }[]): Table {
  return new Table({
    width: { size: WIDTH, type: WidthType.DXA }, columnWidths: widths,
    borders: { top: line, bottom: line, left: line, right: line, insideHorizontal: line, insideVertical: line },
    rows: rows.map((r) => new TableRow({ children: r.texts.map((t, i) => cell(t, widths[i]!, r.head[i])) }))
  })
}
const pairs = (rows: [string, string][]): Table => table([1800, WIDTH - 1800], rows.map((r) => ({ texts: r, head: [true, false] })))
const title = (text: string): Paragraph => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 240 }, children: [new TextRun({ text, bold: true, size: 32 })] })
const section = (name: string): Paragraph[] => [
  new Paragraph({ spacing: { before: 240, after: 80 }, keepNext: true, children: [new TextRun({ text: name, bold: true })] }),
  new Paragraph(slot(name))
]

function meeting(): (Paragraph | Table)[] {
  // 새 회의의 본문과 같은 이름을 써야 그대로 채워진다
  const body = tr(MEETING_BODY)
  const who = body.split('\n')[0]!.split(':')[0]!.trim()
  const [discussion = '', decisions = '', tasks = ''] = [...body.matchAll(/^## (.+)$/gm)].map((m) => m[1]!.trim())
  const fields: ListField[] = ['no', 'text', 'person', 'due']
  return [
    title(tr('회의록')),
    pairs([[tr('회의명'), slot(tr('제목'))], [tr('일시'), slot(tr('날짜'))], [tr('참석'), slot(who)]]),
    ...section(discussion),
    ...section(decisions),
    new Paragraph({ spacing: { before: 240, after: 80 }, keepNext: true, children: [new TextRun({ text: tasks, bold: true })] }),
    table([900, WIDTH - 900 - 1500 - 1500, 1500, 1500], [
      { texts: fields.map((f) => LIST_FIELDS[f][lang()]), head: [true, true, true, true] },
      { texts: fields.map((f) => slot(`${tasks}.${LIST_FIELDS[f][lang()]}`)), head: [] }
    ]),
    new Paragraph('')
  ]
}
const weekly = (): (Paragraph | Table)[] => [
  title(tr('주간 업무 보고')),
  pairs([[tr('기간'), slot(tr('기간'))], [tr('작성자'), slot(tr('작성자'))]]),
  ...section(tr('금주 실적')),
  ...section(tr('차주 계획')),
  ...section(tr('이슈'))
]

export function sampleForm(kind: SampleKind): Promise<Buffer> {
  const face = FACES[lang()]
  const font = { ascii: face.west, hAnsi: face.west, eastAsia: face.east, cs: face.west }
  return Packer.toBuffer(new Document({
    creator: 'DotMemo', lastModifiedBy: 'DotMemo',
    styles: { default: { document: { run: { font, size: 20, language: { value: face.tag, eastAsia: face.tag } }, paragraph: { spacing: { after: 80 } } } } },
    sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } }, children: kind === 'meeting' ? meeting() : weekly() }]
  }))
}
