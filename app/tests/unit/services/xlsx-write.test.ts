/** 표를 .xlsx로 쓰기: 수식이 되지 않는 것, 번호와 날짜, 글자, 시트 이름, 파일의 짜임 */
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { cellOf, cutCount, fitsExcel, isSheet, MAX_CELL, maskSheet, type OutCell, type SheetOut, sheetName, textSheet } from '../../../src/shared/office/sheet'
import { ZipReader } from '../../../src/main/services/data/zip'
import { FACES } from '../../../src/main/services/export/faces'
import { readDocument, type Part } from '../../../src/main/services/file-search/read'
import { column, writeXlsx } from '../../../src/main/services/office/xlsx-write'
import { tempDir } from './helpers'

const sheet = (rows: OutCell[][], head = ['가'], name = '표'): SheetOut => ({ name, head, rows })

async function parts(s: SheetOut, face = FACES.ko): Promise<{ file: string; all: Record<string, string> }> {
  const file = join(tempDir(), 'a.xlsx')
  await writeXlsx(file, s, face, '표')
  const zip = await ZipReader.open(file)
  const all: Record<string, string> = {}
  for (const e of zip.entries) all[e.name] = (await zip.read(e)).toString('utf8')
  zip.close()
  return { file, all }
}
/** 열고 닫는 태그가 짝이 맞는지. 글 속의 `<`는 모두 `&lt;`라 태그만 남는다 */
function wellFormed(xml: string): boolean {
  const open: string[] = []
  for (const m of xml.replace(/^<\?xml[^>]*\?>/, '').matchAll(/<(\/?)([\w:]+)((?:\s+[\w:]+="[^"<]*")*)\s*(\/?)>|</g)) {
    if (m[2] === undefined) return false
    if (m[1]) { if (open.pop() !== m[2]) return false }
    else if (!m[4]) open.push(m[2])
  }
  return !open.length
}
const cellAt = (all: Record<string, string>, ref: string): string => new RegExp(`<c r="${ref}"[^>]*?(/>|>.*?</c>)`, 's').exec(all['xl/worksheets/sheet1.xml']!)?.[0] ?? ''
const styleOf = (all: Record<string, string>, ref: string): string => {
  const n = Number(/ s="(\d+)"/.exec(cellAt(all, ref))?.[1] ?? 0)
  return [...all['xl/styles.xml']!.matchAll(/<cellXfs[^>]*>(.*)<\/cellXfs>/gs)][0]![1]!.match(/<xf [^>]*?(\/>|>.*?<\/xf>)/g)![n]!
}

describe('xlsx 쓰기', () => {
  it('수식처럼 시작하는 글은 글 칸이고, 고쳐 써도 수식이 되지 않게 표시한다', async () => {
    const bad = ['=1+1', '+82-10', '-5', '@SUM(A1)', '＝1+1', '＋1', '－1', '＠A', '\tx', '=HYPERLINK("http://x","y")']
    const { all } = await parts({ name: '=이름', head: ['=머리'], rows: bad.map((x) => [x]) })
    const xml = all['xl/worksheets/sheet1.xml']!
    expect(xml).not.toContain('<f>')
    for (const [i] of bad.entries()) {
      expect(cellAt(all, `A${i + 2}`)).toContain('t="inlineStr"')
      expect(styleOf(all, `A${i + 2}`)).toMatch(/numFmtId="49".*quotePrefix="1"/)
    }
    expect(styleOf(all, 'A1')).toMatch(/fontId="1".*quotePrefix="1"/)
    expect(cellAt(all, 'A2')).toContain('>=1+1</t>')
    // 보통 글은 글 모양이되 따옴표 표시는 없다
    expect(styleOf((await parts(sheet([['육각 볼트']]))).all, 'A2')).not.toContain('quotePrefix')
  })
  it('앞자리 0과 긴 번호는 글 그대로, 숫자와 퍼센트는 값이다', async () => {
    const { all } = await parts(sheet([['00123', '1234567890123456789', 1200, 123456789012, -2.5, { percent: 40 }, { percent: 12.5 }, Number.NaN, null]], ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i']))
    expect(cellAt(all, 'A2')).toContain('>00123</t>')
    expect(cellAt(all, 'B2')).toContain('>1234567890123456789</t>')
    expect(cellAt(all, 'C2')).toBe('<c r="C2"><v>1200</v></c>')
    expect(styleOf(all, 'D2')).toContain('numFmtId="1"')
    expect(cellAt(all, 'E2')).toContain('<v>-2.5</v>')
    expect([cellAt(all, 'F2'), styleOf(all, 'F2')].join()).toMatch(/<v>0\.4<\/v>.*numFmtId="9"/)
    expect([cellAt(all, 'G2'), styleOf(all, 'G2')].join()).toMatch(/<v>0\.125<\/v>.*numFmtId="10"/)
    expect(cellAt(all, 'H2')).toContain('>NaN</t>')
    expect(cellAt(all, 'I2')).toBe('')
    expect(all['xl/worksheets/sheet1.xml']).toContain('<ignoredError sqref="A1:I2" numberStoredAsText="1"/>')
  })
  it('날짜는 1900년 기준의 수이고, Excel이 잘못 세는 날과 없는 날은 글이다', async () => {
    const days = ['2024-02-29', '1900-03-01', '1900-02-28', '1899-12-31', '2026-02-30', '2026-12-26']
    const { all } = await parts(sheet(days.map((day) => [{ day }])))
    expect([2, 3].map((r) => cellAt(all, `A${r}`).replace(/.*<v>(\d+)<\/v>.*/, '$1'))).toEqual(['45351', '61'])
    expect(styleOf(all, 'A2')).toContain('numFmtId="164"')
    for (const [r, day] of [[4, '1900-02-28'], [5, '1899-12-31'], [6, '2026-02-30']] as const) expect(cellAt(all, `A${r}`)).toContain(`>${day}</t>`)
    expect(cellAt(all, 'A7')).toContain('<v>46382</v>')
  })
  it('줄 바꿈, 앞뒤 빈칸, 이모지, 제어 문자, _x0041_, 긴 글', async () => {
    const long = `${'가'.repeat(MAX_CELL - 1)}😀끝`
    const values = ['첫 줄\r\n둘째 줄', '  앞뒤 빈칸  ', '🙂 <태그> & "따옴표"', '제\u0000어\u000b문\ud800자', '_x0041_ 그대로', long]
    const { all } = await parts(sheet(values.map((v) => [v])))
    expect(cellAt(all, 'A2')).toContain('<t xml:space="preserve">첫 줄\n둘째 줄</t>')
    expect(styleOf(all, 'A2')).toContain('wrapText="1"')
    expect(cellAt(all, 'A3')).toContain('>  앞뒤 빈칸  </t>')
    expect(cellAt(all, 'A4')).toContain('>🙂 &lt;태그&gt; &amp; &quot;따옴표&quot;</t>')
    expect(cellAt(all, 'A5')).toContain('>제어문자</t>')
    expect(cellAt(all, 'A6')).toContain('>_x005F_x0041_ 그대로</t>')
    // 서로게이트 짝의 가운데에서 자르지 않는다
    expect(cellAt(all, 'A7')).toContain(`>${'가'.repeat(MAX_CELL - 1)}</t>`)
    expect(cutCount(sheet(values.map((v) => [v])))).toBe(1)
  })
  it('시트 이름 여덟 가지', () => {
    const names = ['a/b\\c?d*e:f[g]h', "'따옴표'", '', 'History', 'history', '가'.repeat(40), `${'a'.repeat(30)}😀`, '  \u0001 ']
    expect(names.map((n) => sheetName(n, '표'))).toEqual(['a_b_c_d_e_f_g_h', '따옴표', '표', '표', '표', '가'.repeat(31), 'a'.repeat(30), '표'])
  })
  it('XML이 모두 닫히고, 관계와 내용 종류가 가리키는 파일이 다 있으며, 글쓴이를 남기지 않는다', async () => {
    const { all } = await parts(sheet([['<a> & b', 1]], ['품목', '수량'], '단가 "표"'))
    expect(Object.keys(all).sort()).toEqual(['[Content_Types].xml', '_rels/.rels', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml', 'xl/workbook.xml', 'xl/worksheets/sheet1.xml'])
    for (const [name, xml] of Object.entries(all)) expect(wellFormed(xml), name).toBe(true)
    const named = [...all['[Content_Types].xml']!.matchAll(/PartName="\/([^"]+)"/g)].map((m) => m[1]!)
    const linked = [...all['_rels/.rels']!.matchAll(/Target="([^"]+)"/g)].map((m) => m[1]!).concat([...all['xl/_rels/workbook.xml.rels']!.matchAll(/Target="([^"]+)"/g)].map((m) => `xl/${m[1]}`))
    for (const part of [...named, ...linked]) expect(all[part], part).toBeDefined()
    expect(all['xl/worksheets/sheet1.xml']).toContain('state="frozen"')
    expect(all['xl/worksheets/sheet1.xml']).toContain('<autoFilter ref="A1:B2"/>')
    expect(all['xl/styles.xml']).toContain('<name val="Malgun Gothic"/><charset val="129"/>')
    expect((await parts(sheet([]), FACES.en)).all['xl/styles.xml']).toContain('<name val="Segoe UI"/></font>')
  })
  it('앱의 읽기로 되읽으면 값이 같다', async () => {
    const { file } = await parts(sheet([['00123', 1200, { day: '2026-12-26' }, '=1+1']], ['번호', '수량', '날짜', '식'], '단가표'))
    const got: Part[] = []
    await readDocument('xlsx', file, (p) => { got.push(p); return true })
    expect(got.map((p) => [p.name, p.text])).toEqual([['단가표', '번호\t수량\t날짜\t식\n00123\t1200\t2026-12-26\t=1+1']])
  })
  it('2만 줄 × 12칸을 1초 안에 쓴다', async () => {
    const rows = Array.from({ length: 20_000 }, (_, i): OutCell[] => [`품목 ${i}`, i, { day: '2026-12-26' }, '글', i * 1.5, { percent: i % 100 }, null, '=x', '00123', i, '비고', '끝'])
    const at = performance.now()
    await writeXlsx(join(tempDir(), 'big.xlsx'), sheet(rows, Array.from({ length: 12 }, (_, i) => `열 ${i}`)), FACES.ko, '표')
    expect(performance.now() - at).toBeLessThan(process.env['CI'] ? 3000 : 1000)
  })
})

describe('표의 모양', () => {
  it('열 이름은 A, Z, AA, XFD', () => expect([0, 25, 26, 16_383].map(column)).toEqual(['A', 'Z', 'AA', 'XFD']))
  it('글의 표는 날짜와 정수만 값으로 넣고, 가린 칸은 글로 바꾼다', () => {
    expect(['2026-12-26', '0', '120', '00123', '1234567890123456', '-5', '1,200', '40%', ''].map(cellOf)).toEqual([{ day: '2026-12-26' }, 0, 120, '00123', '1234567890123456', '-5', '1,200', '40%', ''])
    expect(textSheet('t', [['a', 'b'], ['1', '가']])).toEqual({ name: 't', head: ['a', 'b'], rows: [[1, '가']] })
    const before = [['전화', '수량'], ['010-1234-5678', '3'], ['없음', '4']]
    const after = [['전화', '수량'], ['010-****-5678', '3'], ['없음', '4']]
    expect(maskSheet({ name: 't', head: before[0]!, rows: [['010-1234-5678', 3], ['없음', 4]] }, before, after).rows).toEqual([['010-****-5678', 3], ['없음', 4]])
    // 열 이름에서 가린 것도 파일에 그대로 남지 않는다
    expect(maskSheet({ name: 't', head: ['담당 900101-1234567'], rows: [[1]] }, [['담당 900101-1234567'], ['1']], [['담당 900101-XXXXXXX'], ['1']])).toEqual({ name: 't', head: ['담당 900101-XXXXXXX'], rows: [[1]] })
  })
  it('화면에서 온 값의 모양과 한도를 본다', () => {
    expect(isSheet(sheet([[1, 2]], ['a', 'b']))).toBe(true)
    for (const x of [null, {}, { name: 1, head: ['a'], rows: [] }, sheet([], []), sheet([[1, 2]]), sheet([[{ x: 1 } as never]]), sheet([[true as never]])]) expect(isSheet(x)).toBe(false)
    expect(fitsExcel(sheet([]))).toBe(true)
    expect(fitsExcel({ name: 't', head: ['a'], rows: { length: 1_048_576 } as never })).toBe(false)
  })
})
