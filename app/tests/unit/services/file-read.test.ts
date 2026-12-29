/** 첨부 문서에서 글 읽기 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { type DocumentKind, MAX_CHARS, type Part, ReadFailure, readDocument } from '../../../src/main/services/file-search/read'
import { tempDir } from './helpers'
import { docx, officeFile, para, pdf, pptx, row, run, story, textCell, xlsx } from './office-docs'

let dir: string
beforeAll(() => { dir = tempDir() })

async function read(kind: DocumentKind, file: string, max?: number): Promise<{ parts: Part[]; cut: boolean; chars: number }> {
  const parts: Part[] = []
  const result = await readDocument(kind, file, (p) => parts.push(p) > 0, max)
  return { parts, ...result }
}
const why = async (kind: DocumentKind, file: string): Promise<string> =>
  read(kind, file).then(() => 'read', (e) => (e instanceof ReadFailure ? e.why : String(e)))
const all = (parts: Part[], place: Part['place']): string => parts.filter((p) => p.place === place).map((p) => p.text).join('\n')

describe('Word', () => {
  it('문단, 표, 머리글, 바닥글, 각주, 메모를 자리와 함께 읽는다', async () => {
    const table = `<w:tbl><w:tr><w:tc>${para(run('품목'))}</w:tc><w:tc>${para(run('단가'))}</w:tc></w:tr></w:tbl>`
    const file = await docx(dir, para(run('견적'), run('서 '), '<w:r><w:tab/></w:r>', run('검토'), '<w:r><w:br/></w:r>', run('끝')) + table, {
      'word/header1.xml': story('hdr', para(run('대외비'))), 'word/header2.xml': story('hdr', para(run('대외비'))),
      'word/footer1.xml': story('ftr', para(run('쪽 아래'))), 'word/footnotes.xml': story('footnotes', `<w:footnote>${para(run('각주 글'))}</w:footnote>`),
      'word/comments.xml': story('comments', `<w:comment>${para(run('확인 바람'))}</w:comment>`)
    })
    const { parts, cut } = await read('docx', file)
    expect(all(parts, 'body')).toBe('견적서  검토 끝\n품목\n단가')
    expect([all(parts, 'header'), all(parts, 'footer'), all(parts, 'note'), all(parts, 'comment')]).toEqual(['대외비', '쪽 아래', '각주 글', '확인 바람'])
    expect(cut).toBe(false)
  })
  it('지운 글은 빼고 글상자는 한 번만 읽는다', async () => {
    const box = (t: string): string => `<w:r><w:drawing><w:txbxContent>${para(run(t))}</w:txbxContent></w:drawing></w:r>`
    const file = await docx(dir,
      para(run('남은 글 '), '<w:del><w:r><w:delText>지운 글</w:delText></w:r></w:del>', `<w:moveFrom>${run('옮기기 전')}</w:moveFrom>`,
        `<mc:AlternateContent><mc:Choice>${box('상자 글')}</mc:Choice><mc:Fallback>${box('상자 글')}</mc:Fallback></mc:AlternateContent>`, run('뒤')))
    expect(all((await read('docx', file)).parts, 'body')).toBe('상자 글\n남은 글 뒤')
  })
  it('줄 바꿈이 없는 큰 문단도 조각으로 나눠 준다', async () => {
    const { parts } = await read('docx', await docx(dir, para(...Array.from({ length: 100 }, () => run('가'.repeat(1000))))))
    expect(parts.length).toBeGreaterThan(20)
    expect(Math.max(...parts.map((p) => p.text.length))).toBeLessThanOrEqual(4001)
  })
})

describe('PowerPoint', () => {
  it('발표 차례대로 번호를 매기고 발표자 메모는 따로 둔다', async () => {
    const file = await pptx(dir, [{ text: ['둘째 장'], memo: '말할 것' }, { text: ['첫째 장', '아랫줄'] }], [2, 1])
    const { parts } = await read('pptx', file)
    expect(parts).toEqual([
      { place: 'slide', no: 1, text: '첫째 장\n아랫줄' }, { place: 'slide', no: 2, text: '둘째 장' }, { place: 'memo', no: 2, text: '말할 것' }
    ])
  })
})

describe('Excel', () => {
  const styles = '<styleSheet><numFmts><numFmt numFmtId="164" formatCode="yyyy&quot;년&quot; m&quot;월&quot;"/><numFmt numFmtId="165" formatCode="#,##0&quot;days&quot;"/></numFmts>' +
    '<cellStyleXfs><xf numFmtId="14"/></cellStyleXfs><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/><xf numFmtId="164"/><xf numFmtId="165"/><xf numFmtId="20"/></cellXfs></styleSheet>'
  it('시트 이름과 행 번호를 남기고 빈 행은 건너뛴다', async () => {
    const file = await xlsx(dir, [{ name: '단가표', rows: row(1, textCell('A1', '품목'), textCell('B1', '줄\n바꿈')) + row(2) + row(128, '<c r="A128" t="s"><v>0</v></c>', '<c r="B128"><v>1234000</v></c>') }],
      { shared: ['<si><r><t>볼</t></r><r><t>트</t></r><rPh><t>ぼると</t></rPh></si>'] })
    const { parts } = await read('xlsx', file)
    expect(parts).toEqual([{ place: 'sheet', name: '단가표', text: '품목\t줄 바꿈\n볼트\t1234000', rows: [1, 128] }])
  })
  it('사이의 빈 칸은 탭으로 남겨 칸을 맞추고, 뒤쪽 빈 칸은 뺀다', async () => {
    const rows = row(1, textCell('A1', 'a'), textCell('B1', 'b'), textCell('C1', 'c')) + row(2, textCell('C2', 'c'), '<c r="F2"/>') +
      row(3, textCell('A3', 'a'), '<c r="B3"/>', textCell('C3', 'c')) + row(4, textCell('A4', 'a'), textCell('XFD4', 'far'))
    const { parts } = await read('xlsx', await xlsx(dir, [{ name: 'S', rows }]))
    expect(parts[0]!.text.split('\n')).toEqual(['a\tb\tc', '\t\tc', 'a\t\tc', `a${'\t'.repeat(31)}far`])
  })
  it('날짜, 시각, 소수, 수식의 저장된 값', async () => {
    const cells = '<c s="1"><v>46382</v></c><c s="2"><v>46382</v></c><c s="3"><v>5</v></c><c s="4"><v>0.5625</v></c><c><v>0.30000000000000004</v></c><c t="str"><f>A1&amp;"x"</f><v>합계x</v></c><c><f>SUM(A1)</f><v>7</v></c><c t="b"><v>1</v></c><c t="e"><v>#N/A</v></c>'
    const { parts } = await read('xlsx', await xlsx(dir, [{ name: 'S', rows: row(1, cells) }], { styles }))
    expect(parts[0]!.text.split('\t')).toEqual(['2026-12-26', '2026-12-26', '5', '13:30', '0.3', '합계x', '7', 'TRUE', '#N/A'])
    const early = await read('xlsx', await xlsx(dir, [{ name: 'S', rows: row(1, '<c s="1"><v>44920</v></c>') }], { styles, from1904: true }, 'b.xlsx'))
    expect(early.parts[0]!.text).toBe('2026-12-26')
  })
  it('숨긴 시트는 읽고 표시한다. 구조를 잠가 숨긴 시트와 veryHidden은 읽지 않는다', async () => {
    const sheets = [{ name: '보임', rows: row(1, textCell('A1', 'a')) }, { name: '숨김', rows: row(1, textCell('A1', 'b')), state: 'hidden' as const }, { name: '깊이', rows: row(1, textCell('A1', 'c')), state: 'veryHidden' as const }]
    const open = await read('xlsx', await xlsx(dir, sheets))
    expect(open.parts.map((p) => [p.name, p.hidden ?? false])).toEqual([['보임', false], ['숨김', true]])
    const locked = await read('xlsx', await xlsx(dir, sheets, { locked: true }, 'locked.xlsx'))
    expect(locked.parts.map((p) => p.name)).toEqual(['보임'])
  })
  it('200만 자에서 멈추고 앞부분만 읽었다고 알린다', async () => {
    const rows = Array.from({ length: 3000 }, (_, i) => row(i + 1, textCell('A1', '가'.repeat(1000)))).join('')
    const { parts, cut, chars } = await read('xlsx', await xlsx(dir, [{ name: 'S', rows }, { name: 'T', rows }], {}, 'huge.xlsx'))
    expect([cut, chars]).toEqual([true, MAX_CHARS])
    expect(parts.every((p) => p.name === 'S' && p.rows!.length === p.text.split('\n').length)).toBe(true)
  })
  it('6만 행 시트 둘을 읽는 동안 메모리가 400MB를 넘지 않는다', { timeout: 120_000 }, async () => {
    const sheetRows = (): string => Array.from({ length: 60_000 }, (_, i) => row(i + 1, ...Array.from({ length: 12 }, (_, c) => `<c r="${String.fromCharCode(65 + c)}${i + 1}"><v>${i * 12 + c}</v></c>`))).join('')
    const file = await xlsx(dir, [{ name: '1', rows: sheetRows() }, { name: '2', rows: sheetRows() }], {}, 'big.xlsx')
    const before = process.memoryUsage().rss
    let peak = before
    let count = 0
    await readDocument('xlsx', file, () => {
      if (count++ % 50 === 0) peak = Math.max(peak, process.memoryUsage().rss)
      return true
    }, Number.POSITIVE_INFINITY)
    expect(count).toBeGreaterThan(100)
    expect(peak - before).toBeLessThan(400 * 1024 * 1024)
  })
})

describe('PDF', () => {
  it('쪽 번호와 함께 읽고 글 없는 쪽은 건너뛴다', async () => {
    const { parts } = await read('pdf', pdf(dir, { pages: [['first page', 'second line'], [], ['third (page)']] }))
    expect(parts).toEqual([{ place: 'page', no: 1, text: 'first page\nsecond line' }, { place: 'page', no: 3, text: 'third (page)' }])
  })
  it('옛 한글 부호로 적은 PDF를 읽는다', async () => {
    // EUC-KR: 견 b0df 적 c0fb 서 bcad
    const { parts } = await read('pdf', pdf(dir, { korean: true, pages: [['b0dfc0fbbcad']] }, 'ko.pdf'))
    expect(parts.map((p) => p.text)).toEqual(['견적서'])
  })
  it('암호, 복사 금지, 스캔, 깨진 파일', async () => {
    expect(await why('pdf', pdf(dir, { pages: [['x']], password: 'secret' }, 'locked.pdf'))).toBe('locked')
    expect(await why('pdf', pdf(dir, { pages: [['x']], noCopy: true }, 'sealed.pdf'))).toBe('sealed')
    expect((await read('pdf', pdf(dir, { pages: [[], []] }, 'scan.pdf'))).parts).toEqual([])
    const whole = readFileSync(pdf(dir, { pages: [['cut off']] }, 'whole.pdf'))
    writeFileSync(join(dir, 'half.pdf'), whole.subarray(0, 40))
    writeFileSync(join(dir, 'not.pdf'), '회사 문서 보안이 걸린 파일')
    writeFileSync(join(dir, 'none.pdf'), '')
    expect(await Promise.all(['half.pdf', 'not.pdf', 'none.pdf'].map((n) => why('pdf', join(dir, n))))).toEqual(['broken', 'broken', 'broken'])
  })
})

describe('글 파일', () => {
  it('UTF-8과 CP949를 읽는다', async () => {
    writeFileSync(join(dir, 'u.txt'), '﻿첫 줄\r\n둘째 줄')
    writeFileSync(join(dir, 'k.csv'), Buffer.from('b0dfc0fbbcad', 'hex'))
    expect((await read('plain', join(dir, 'u.txt'))).parts).toEqual([{ place: 'body', text: '첫 줄\n둘째 줄' }])
    expect((await read('plain', join(dir, 'k.csv'))).parts[0]!.text).toBe('견적서')
  })
  it('8MB를 넘으면 앞부분만', async () => {
    writeFileSync(join(dir, 'long.log'), 'line of log\n'.repeat(800_000))
    const { cut, chars } = await read('plain', join(dir, 'long.log'), Number.POSITIVE_INFINITY)
    expect(cut).toBe(true)
    expect(chars).toBeGreaterThan(8_000_000)
  })
})

describe('읽지 못하는 것', () => {
  it('예전 형식, 암호를 건 Office 파일, 확장자만 docx인 파일, 잘린 파일', async () => {
    const compound = Buffer.concat([Buffer.from('d0cf11e0a1b11ae1', 'hex'), Buffer.alloc(512)])
    writeFileSync(join(dir, 'locked.docx'), compound)
    writeFileSync(join(dir, 'old.xls'), compound)
    writeFileSync(join(dir, 'fake.docx'), '그냥 글')
    const whole = readFileSync(await docx(dir, para(run('x'.repeat(5000))), {}, 'whole.docx'))
    writeFileSync(join(dir, 'half.docx'), whole.subarray(0, whole.length / 2))
    expect(await why('docx', join(dir, 'locked.docx'))).toBe('locked')
    expect(await why('xlsx', join(dir, 'old.xls'))).toBe('old')
    expect(await why('docx', join(dir, 'fake.docx'))).toBe('broken')
    expect(await why('docx', join(dir, 'half.docx'))).toBe('broken')
    expect(await why('pptx', await officeFile(dir, 'empty.pptx', { 'other.xml': '<a/>' }))).toBe('broken')
    expect(await why('xlsx', await officeFile(dir, 'empty.xlsx', { 'other.xml': '<a/>' }))).toBe('broken')
  })
  it('받는 쪽이 그만두면 더 읽지 않는다', async () => {
    let count = 0
    await readDocument('pdf', pdf(dir, { pages: [['a'], ['b'], ['c']] }, 'stop.pdf'), () => ++count < 2)
    expect(count).toBe(2)
  })
})

describe('녹음 글과 자막', () => {
  it('VTT와 SRT에서 글만 읽고, 줄마다 시작하는 초를 둔다', async () => {
    const vtt = join(dir, 'a.vtt')
    writeFileSync(vtt, 'WEBVTT\n\nNOTE\nmodel: x\n\n00:00:01.500 --> 00:00:03.000\n<v 화자>견적서를\n보냅니다\n\n01:00:05.000 --> 01:00:06.000\n다음 주\n')
    expect((await read('cue', vtt)).parts).toEqual([{ place: 'time', text: '견적서를\n보냅니다\n다음 주', rows: [1, 1, 3605] }])
    const srt = join(dir, 'a.srt')
    writeFileSync(srt, '\uFEFF1\r\n00:00:02,000 --> 00:00:03,000\r\n안녕\r\n\r\n2\r\n01:00,000 --> 01:01,000\r\n둘\r\n')
    expect((await read('cue', srt)).parts).toEqual([{ place: 'time', text: '안녕\n둘', rows: [2, 60] }])
  })
})
