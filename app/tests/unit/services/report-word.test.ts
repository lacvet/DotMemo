/** 정리와 보고서를 Word에서 쓸 때 제목, 목록, 표가 남는가. 앱이 저장하고 복사할 때와 같은 길(Exporter)로 만든다 */
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { ZipReader } from '../../../src/main/services/data/zip'
import { Exporter, type ExportHost } from '../../../src/main/services/export/entry-files'
import { report } from '../../../src/main/services/stats/report'
import { review } from '../../../src/main/services/stats/review'
import { REVIEW_PARTS, reviewMarkdown } from '../../../src/shared/review'
import { openCore, put, tempDir } from './helpers'

const host: ExportHost = { pdf: async (h) => Buffer.from(h), png: async () => [], mermaid: async () => null, toPng: async () => null }
/** 문단마다 [스타일, 목록의 단계, 글]. 표는 칸의 글을 줄마다 모은다 */
async function word(x: Exporter, md: string, title: string): Promise<{ paragraphs: string[][]; rows: string[][]; xml: string }> {
  const file = put(join(tempDir(), 'a.docx'), (await x.markdown(md, 'docx', title, 'default'))[0] as Buffer)
  const zip = await ZipReader.open(file)
  const xml = (await zip.read(zip.entries.find((e) => e.name === 'word/document.xml')!)).toString('utf8')
  zip.close()
  const text = (s: string): string => [...s.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map((m) => m[1]).join('')
  const rows = [...xml.matchAll(/<w:tr>.*?<\/w:tr>/gs)].map((r) => [...r[0].matchAll(/<w:tc>.*?<\/w:tc>/gs)].map((c) => text(c[0])))
  const paragraphs = [...xml.replace(/<w:tbl>.*?<\/w:tbl>/gs, '').matchAll(/<w:p>.*?<\/w:p>/gs)]
    .map((p) => [/<w:pStyle w:val="(\w+)"/.exec(p[0])?.[1] ?? '', /<w:ilvl w:val="(\d)"/.exec(p[0])?.[1] ?? '', text(p[0])]).filter((p) => p[2])
  return { paragraphs, rows, xml }
}
const setup = async () => {
  const c = await openCore()
  const p = c.projects.create({ name: '새 포장' })
  c.entries.create({ title: '포장 회의', entryDate: '2026-11-03', startTime: '10:00', projectId: p.id, content: '## 결정 사항\n- 상자는 5*3 cm와 6*4 cm로 한다.' })
  c.entries.create({ title: '메모', entryDate: '2026-12-22', projectId: p.id, content: '- [x] 도면 받기 ✅ 2026-12-22' })
  return { c, x: new Exporter(c, host) }
}

it('정리: Word 파일에 제목 1~3, 글머리표, 머리글이 있는 표가 들어간다', async () => {
  const { c, x } = await setup()
  const md = reviewMarkdown(review(c.db, '2026-10-01', '2026-12-31'), {
    kind: 'quarter', label: '2026년 4분기', parts: REVIEW_PARTS.map((k) => k.id), months: true, blank: true, open: () => true, lines: (_p, _k, l) => ({ shown: [...l], hidden: 0 })
  })
  const { paragraphs, rows, xml } = await word(x, md, '분기 정리 2026년 4분기')
  expect(paragraphs).toEqual([
    ['Heading1', '', '분기 정리 -- 2026년 4분기'], ['', '', '끝낸 일 1, 정한 것 1, 회의 1'],
    ['Heading2', '', '새 포장'], ['', '', '끝낸 일 1, 정한 것 1, 회의 1'],
    ['Heading3', '', '정한 것 1'], ['ListParagraph', '0', '상자는 5*3 cm와 6*4 cm로 한다. (11/3)'],
    ['Heading3', '', '끝낸 일 1'], ['ListParagraph', '0', '도면 받기 (12/22)'],
    ['Heading3', '', '회의 1'], ['ListParagraph', '0', '포장 회의 (11/3)'], ['Heading3', '', '달라진 점']
  ])
  expect(rows).toEqual([['달', '정한 것', '끝낸 일', '회의'], ['10월', '0', '0', '0'], ['11월', '1', '0', '1'], ['12월', '0', '1', '0']])
  expect(xml.match(/<w:tblHeader\/>/g)).toHaveLength(1)

  // 복사한 글도 Word가 제목, 목록, 표로 읽는 태그로 나간다
  const { html, text } = await x.copy(md)
  expect(html).toMatch(/^<h1>분기 정리 -- 2026년 4분기<\/h1>\n<p>끝낸 일 1, 정한 것 1, 회의 1<\/p>\n<table border="1"/)
  expect(html).toContain('<h3>정한 것 1</h3>\n<ul>\n<li>상자는 5*3 cm와 6*4 cm로 한다. (11/3)</li>\n</ul>')
  expect(html).toContain('<th align="right">끝낸 일</th>')
  expect(html).toContain('<td>11월</td>\n<td align="right">1</td>')
  expect(text).toContain('- 상자는 5*3 cm와 6*4 cm로 한다. (11/3)')
  expect(text).toContain('11월\t1\t0\t1')
})

it('보고서의 Word 파일은 보고서 이름으로 시작한다. 제목이 없는 기록은 전처럼 ‘제목 없음’이다', async () => {
  const { c, x } = await setup()
  const { paragraphs } = await word(x, report(c.db, 'weekly', '2026-12-23', {}, '2026-12-23'), '주간 보고서 2026-12-21')
  expect(paragraphs[0]).toEqual(['Heading1', '', '주간 보고서 -- 2026-12-21 ~ 2026-12-27'])
  expect((await word(x, '첫 줄', '가상 보고')).paragraphs).toEqual([['Title', '', '가상 보고'], ['', '', '첫 줄']])
  const e = c.entries.create({ title: '', entryDate: '2026-12-22', content: '글' })
  const files: Buffer[] = []
  await x.run({ entryIds: [e.id], format: 'docx' } as never, async (f) => void files.push(f.data as Buffer))
  const zip = await ZipReader.open(put(join(tempDir(), 'b.docx'), files[0]!))
  expect((await zip.read(zip.entries.find((f) => f.name === 'word/document.xml')!)).toString('utf8')).toContain('제목 없음')
  zip.close()
})
