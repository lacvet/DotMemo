// Word 양식과 Excel 표: 설치한 앱에서 양식의 빈칸을 읽고, 표를 읽어 기록으로 만들고, 되돌린다. 저장 창이 뜨는 일(채워 저장하기)은 하지 않는다. 글은 지어낸 것이다
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

export const title = 'Word 양식과 Excel 표'

const head = '<?xml version="1.0" encoding="UTF-8"?>'
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const rels = (items) => `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${items}</Relationships>`
const types = (parts) => `${head}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${parts}</Types>`

/** Office 파일 하나. 묶는 일은 macOS의 zip이 한다 */
function office(folder, file, parts) {
  for (const [name, data] of Object.entries(parts)) {
    mkdirSync(dirname(join(folder, name)), { recursive: true })
    writeFileSync(join(folder, name), data)
  }
  execFileSync('/usr/bin/zip', ['-qr', '-X', file, '.'], { cwd: folder })
}
const word = (lines) => ({
  '[Content_Types].xml': types('<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'),
  '_rels/.rels': rels(`<Relationship Id="rId1" Type="${REL}/officeDocument" Target="word/document.xml"/>`),
  'word/_rels/document.xml.rels': rels(''),
  'word/document.xml': `${head}<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${lines.map((t) => `<w:p><w:r><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`).join('')}<w:sectPr/></w:body></w:document>`
})
const cell = (at, v) => (typeof v === 'number' ? `<c r="${at}"><v>${v}</v></c>` : `<c r="${at}" t="inlineStr"><is><t>${v}</t></is></c>`)
const excel = (rows) => ({
  '[Content_Types].xml': types('<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'),
  '_rels/.rels': rels(`<Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/>`),
  'xl/_rels/workbook.xml.rels': rels(`<Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/>`),
  'xl/workbook.xml': `${head}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${REL}"><sheets><sheet name="거래처" sheetId="1" r:id="rId1"/></sheets></workbook>`,
  'xl/worksheets/sheet1.xml': `${head}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rows.map((r, i) => `<row r="${i + 1}">${r.map((v, c) => cell(`${'ABC'[c]}${i + 1}`, v)).join('')}</row>`).join('')}</sheetData></worksheet>`
})

export default async function check(kit, t) {
  const A = kit.dir('a')
  const out = kit.folder('files')
  const form = join(out, '회의록 양식.docx'), book = join(out, '거래처.xlsx')
  office(kit.folder('word'), form, word(['회의: {{제목}}', '정한 것: {{결정 사항}}']))
  office(kit.folder('excel'), book, excel([['거래처', '분류', '단가'], ['가람 정밀', '부품', 1250], ['나루 포장', '포장', 900], ['다온 부품', '부품', 1100]]))
  // 앱의 파일 창으로 고른 적이 있는 양식처럼 적어 둔다
  writeFileSync(join(A, '.profile/forms.json'), JSON.stringify([form]))
  const before = readFileSync(form)

  await kit.run('new', A, async (w, s) => {
    const info = await w.evaluate((p) => window.snotion.forms.inspect(p), form)
    t.eq('양식의 빈칸', info.blanks?.map((b) => b.name) ?? info, ['제목', '결정 사항'])
    t.eq('글만 받는 자리의 글', await w.evaluate(() => window.snotion.forms.plain('- **견적서** 양식을 합친다')), '- 견적서 양식을 합친다')
    t.ok('고르지 않은 양식은 거절', await w.evaluate((p) => window.snotion.forms.inspect(p).then(() => false, () => true), join(out, '다른 양식.docx')))
    t.ok('양식은 그대로', readFileSync(form).equals(before))

    const read = await w.evaluate((p) => window.snotion.tables.read(p), book)
    t.eq('읽은 표', read.rows?.map((r) => r.cells.join(' ')) ?? read, ['거래처 분류 단가', '가람 정밀 부품 1250', '나루 포장 포장 900', '다온 부품 부품 1100'])
    const count = () => w.evaluate(() => window.snotion.entries.list({ sort: 'entryDate' }).then((x) => x.length))
    const had = await count()
    const made = await w.evaluate((rows) => window.snotion.tables.create({
      file: '거래처.xlsx', project: { name: '거래처' }, options: [], columns: ['price'],
      defs: [{ key: 'price', name: '단가', type: 'number', options: [] }],
      rows: rows.map((r) => ({ data: { title: r.cells[0] }, props: [{ key: 'price', value: Number(r.cells[2]) }] }))
    }), read.rows.slice(1))
    t.eq('만든 기록', [made.entries, await count() - had], [3, 3])
    const undone = await w.evaluate((id) => window.snotion.tables.undo(id), made.undo)
    t.eq('되돌린 기록', [undone.entries, undone.kept, await count() - had], [3, [], 0])
    t.eq('밖으로 연 소켓', kit.sockets(s).outside, [])
  })
}
