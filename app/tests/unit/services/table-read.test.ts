/** 표 가져오기가 읽는 일. 파일은 모두 지어낸 것이다 */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { TableImport } from '../../../src/main/services/table-import'
import { readTable } from '../../../src/main/services/office/table-read'
import type { Runner } from '../../../src/main/services/jobs'
import type { TableFile, TableProblem } from '../../../src/shared/tables'
import { openCore, tempDir } from './helpers'
import { officeFile, row, textCell, xlsx } from './office-docs'

const table = async (path: string, sheet?: number): Promise<TableFile> => {
  const out = await readTable(path, sheet)
  if ('problem' in out) throw new Error(out.problem)
  return out
}
const problem = async (path: string): Promise<TableProblem | undefined> => ((await readTable(path)) as { problem?: TableProblem }).problem
const cells = (t: TableFile): string[][] => t.rows.map((r) => r.cells)
const text = (n: number, ...values: string[]): string => row(n, ...values.map((v, i) => textCell(`${'ABCDEFGH'[i]}${n}`, v)))
/** 시트 하나의 XML을 그대로 넣은 파일 */
const raw = (dir: string, sheet: string, name = 'raw.xlsx'): Promise<string> => officeFile(dir, name, {
  'xl/workbook.xml': '<workbook xmlns:r="r"><sheets><sheet name="표" sheetId="1" r:id="rId1"/></sheets></workbook>',
  'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId1" Type="http://x/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
  'xl/worksheets/sheet1.xml': sheet
})

describe('Excel', () => {
  it('시트를 고르고, 숨긴 시트는 끝에 둔다', async () => {
    const dir = tempDir()
    const path = await xlsx(dir, [
      { name: '숨김', rows: text(1, '비밀'), state: 'hidden' },
      { name: '거래처', rows: text(1, '이름', '단가') + row(2, textCell('A2', '가나'), '<c r="B2"><v>1200</v></c>') },
      { name: '둘째', rows: text(1, '다른 표') }
    ])
    const first = await table(path)
    expect(first.sheets).toEqual([{ name: '거래처', hidden: false }, { name: '둘째', hidden: false }, { name: '숨김', hidden: true }])
    expect([first.at, first.name, first.total, cells(first)]).toEqual([0, 'a.xlsx', 2, [['이름', '단가'], ['가나', '1200']]])
    expect([cells(await table(path, 1)), cells(await table(path, 2))]).toEqual([[['다른 표']], [['비밀']]])
    expect((await table(path, 9)).at).toBe(0)
  })
  it('빈 열은 빼고, 숨긴 줄·열과 합친 칸, 값이 없는 수식을 알린다', async () => {
    const path = await raw(tempDir(), `<worksheet><cols><col min="4" max="5" hidden="1"/></cols><sheetData>
      <row r="1"><c r="A1" t="inlineStr"><is><t>가</t></is></c><c r="D1" t="inlineStr"><is><t>나</t></is></c></row>
      <row r="3" hidden="1"><c r="A3"><v>5</v></c></row>
      <row r="4"><c r="A4"><f>A3*2</f></c><c r="D4" t="str"><f>"x"</f><v>x</v></c></row>
      <row r="1048576"><c r="XFD1048576" s="1"/></row>
    </sheetData><mergeCells><mergeCell ref="A1:A1048576"/></mergeCells></worksheet>`)
    const t = await table(path)
    expect(t).toMatchObject({ cols: [1, 4], hiddenCols: [4], merges: ['A1:A1048576'], noValue: 1, total: 3, more: false })
    expect(t.rows.map((r) => [r.r, r.hidden, r.cells])).toEqual([[1, false, ['가', '나']], [3, true, ['5', '']], [4, false, ['', 'x']]])
  })
  it('칸과 줄의 자리가 없거나 이름 공간의 앞글자가 달라도 읽는다. 칸 안의 줄 바꿈은 남긴다', async () => {
    const path = await raw(tempDir(), '<ss:worksheet xmlns:ss="x"><ss:dimension ref="A1"/><ss:sheetData><ss:row><ss:c t="inlineStr"><ss:is><ss:t>한 줄_x000D_\n두 줄</ss:t></ss:is></ss:c><ss:c><ss:v>2</ss:v></ss:c></ss:row><ss:row><ss:c><ss:v>3</ss:v></ss:c></ss:row></ss:sheetData></ss:worksheet>')
    const t = await table(path)
    expect(t.rows.map((r) => [r.r, r.cells])).toEqual([[1, ['한 줄\n두 줄', '2']], [2, ['3', '']]])
  })
  it('줄과 열의 한도: 2,020줄까지만 담고 모두 센다. 열이 100개를 넘으면 읽지 않는다', async () => {
    const dir = tempDir()
    const many = await xlsx(dir, [{ name: '표', rows: Array.from({ length: 2500 }, (_, i) => text(i + 1, `줄 ${i + 1}`)).join('') }])
    expect(await table(many)).toMatchObject({ total: 2500, more: true, rows: { length: 2020 } })
    const wide = (n: number): string => row(1, ...Array.from({ length: n }, () => '<c t="inlineStr"><is><t>a</t></is></c>'))
    expect((await table(await raw(dir, `<worksheet><sheetData>${wide(100)}</sheetData></worksheet>`, 'w.xlsx'))).cols).toHaveLength(100)
    expect(await problem(await raw(dir, `<worksheet><sheetData>${wide(101)}</sheetData></worksheet>`, 'x.xlsx'))).toBe('big')
  })
  it('읽지 않는 파일: 문서 형식 선언, 압축 폭탄, 글이 너무 많음, 암호와 예전 형식, 깨진 파일, 없는 파일', async () => {
    const dir = tempDir()
    expect(await problem(await raw(dir, '<!DOCTYPE x [<!ENTITY a "aaaa">]><worksheet><sheetData><row><c t="str"><v>&a;</v></c></row></sheetData></worksheet>', 'd.xlsx'))).toBe('unreadable')
    expect(await problem(await raw(dir, `<worksheet><sheetData/>${' '.repeat(60 * 1024 ** 2)}</worksheet>`, 'bomb.xlsx'))).toMatch(/big|unreadable/)
    const long = Array.from({ length: 700 }, (_, i) => text(i + 1, `${i} ${'가나다라마바사아'.repeat(4000)}`)).join('')
    expect(await problem(await xlsx(dir, [{ name: '표', rows: long }], {}, 'long.xlsx'))).toBe('big')
    const put = (name: string, bytes: Buffer | string): string => { writeFileSync(join(dir, name), bytes); return join(dir, name) }
    expect(await problem(put('locked.xlsx', Buffer.from('d0cf11e0a1b11ae1', 'hex')))).toBe('encrypted')
    expect(await problem(put('old.xls', 'x'))).toBe('encrypted')
    expect(await problem(put('broken.xlsx', 'PK 아님'))).toBe('unreadable')
    expect(await problem(put('a.txt', 'x'))).toBe('unreadable')
    expect(await problem(join(dir, '없음.xlsx'))).toBe('missing')
  }, 60_000)
})

describe('CSV와 TSV', () => {
  it('한글 Excel의 CP949와 탭을 읽고, 빈 줄이 있어도 줄 번호가 맞는다', async () => {
    const dir = tempDir()
    writeFileSync(join(dir, 'a.csv'), '﻿이름,메모\r\n\r\n가,"둘,\n셋"\r\n')
    const csv = await table(join(dir, 'a.csv'))
    expect(csv.sheets).toEqual([{ name: 'a.csv', hidden: false }])
    expect(csv.rows.map((r) => [r.r, r.cells])).toEqual([[1, ['이름', '메모']], [3, ['가', '둘,\n셋']]])
    writeFileSync(join(dir, 'b.csv'), Buffer.from('c0ccb8a72cb0aa0d0a', 'hex'))
    expect(cells(await table(join(dir, 'b.csv')))).toEqual([['이름', '값']])
    writeFileSync(join(dir, 'c.tsv'), 'a\tb\n1\t00123\n')
    expect(cells(await table(join(dir, 'c.tsv')))).toEqual([['a', 'b'], ['1', '00123']])
    writeFileSync(join(dir, 'd.csv'), Buffer.from('504b0304aaaa', 'hex'))
    expect(await problem(join(dir, 'd.csv'))).toBe('unreadable')
  })
})

describe('작업자에게 맡기기', () => {
  it('30초를 넘기거나 메모리가 모자라면 작업자를 멈추고 너무 크다고 한다', async () => {
    const core = await openCore()
    const service = (runner: Runner): TableImport => new TableImport({ core, reader: () => runner, progress: () => {} })
    vi.useFakeTimers()
    let stop!: (e: Error) => void
    const stuck: Runner = { run: () => new Promise((_, reject) => (stop = reject)), stop: async () => stop(new Error('stopped')) }
    const slow = service(stuck).read('/a.xlsx')
    await vi.advanceTimersByTimeAsync(30_000)
    expect(await slow).toEqual({ problem: 'big' })
    vi.useRealTimers()
    const full: Runner = { run: async () => { throw Object.assign(new Error('x'), { code: 'ERR_WORKER_OUT_OF_MEMORY' }) }, stop: async () => {} }
    expect(await service(full).read('/a.xlsx')).toEqual({ problem: 'big' })
  })
})
