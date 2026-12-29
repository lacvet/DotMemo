/** HTML 트리 → Word 문서. 본문의 조각은 docx-parts.ts가 만든다 */
import { lang } from '../../../shared/i18n'
import { Bookmark, Document, type FileChild, HeadingLevel, type IFontAttributesProperties, Packer, PageBreak, Paragraph, TextRun } from 'docx'
import { DocxParts, type ToPng } from './docx-parts'
import { FACES } from './faces'
import { koreanDate, type RenderedEntry } from './html'

export type { Raster, ToPng } from './docx-parts'

export class DocxBuilder {
  private parts: DocxParts
  private face = FACES[lang()]
  private font: IFontAttributesProperties = { ascii: this.face.west, hAnsi: this.face.west, eastAsia: this.face.east, cs: this.face.west }
  constructor(toPng: ToPng) {
    this.parts = new DocxParts(toPng)
  }

  async build(entries: RenderedEntry[], title: string): Promise<Buffer> {
    const children: FileChild[] = []
    for (const [i, e] of entries.entries()) {
      if (i) children.push(new Paragraph({ children: [new PageBreak()] }))
      await this.parts.collectNotes(e.body)
      // 보고서는 본문의 첫 줄이 제목이라 title이 비어 있다(entry-files.ts의 markdown). 제목이 없는 기록은 '제목 없음'으로 온다
      if (e.title) {
        const head = new TextRun({ text: e.title })
        children.push(new Paragraph({ heading: HeadingLevel.TITLE, children: entries.length > 1 ? [new Bookmark({ id: `entry-${e.id}`.slice(0, 40), children: [head] })] : [head] }))
      }
      if (e.date) children.push(new Paragraph({ style: 'Meta', children: [new TextRun(koreanDate(e.date))] }))
      children.push(...(await this.parts.blocks(e.body.children, { indent: 0 })))
    }
    const doc = new Document({
      title, creator: 'DotMemo', lastModifiedBy: 'DotMemo',
      features: { updateFields: false },
      footnotes: this.parts.footnotes,
      numbering: { config: this.parts.listStyles() },
      styles: {
        default: {
          document: { run: { font: this.font, size: 21, language: { value: this.face.tag, eastAsia: this.face.tag } }, paragraph: { spacing: { after: 120, line: 320 } } },
          title: { run: { font: this.font, size: 40, bold: true, color: '0F3460' }, paragraph: { spacing: { after: 60 } } },
          ...Object.fromEntries(([['heading1', 34], ['heading2', 28], ['heading3', 24], ['heading4', 22], ['heading5', 21], ['heading6', 21]] as const).map(([k, size]) => [k, { run: { font: this.font, size, bold: true, color: '0F3460' }, paragraph: { spacing: { before: 280, after: 100 }, keepNext: true } }])),
          hyperlink: { run: { color: '2563EB', underline: {} } },
          footnoteText: { run: { size: 18 } }
        },
        paragraphStyles: [{ id: 'Meta', name: 'Meta', basedOn: 'Normal', run: { color: '888888', size: 18 }, paragraph: { spacing: { after: 320 } } }]
      },
      sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1418, bottom: 1418, left: 1701, right: 1701 } } }, children }]
    })
    return Packer.toBuffer(doc)
  }
}
