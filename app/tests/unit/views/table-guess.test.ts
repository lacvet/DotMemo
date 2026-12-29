/** 열 맞추기, 종류 짐작, 계획. 자료는 지어낸 것이다 */
import { describe, expect, it } from 'vitest'
import { type Column, guess, retarget, type Target, typeOf } from '../../../src/renderer/src/features/table-import/guess'
import { buildPlan, type Choices, columnLetter, columnName, dataRows, headRow, skippedAbove, wholePlan } from '../../../src/renderer/src/features/table-import/plan'
import type { TableFile } from '../../../src/shared/tables'
import type { PropertyDef } from '../../../src/shared/types'

const column = (name: string | null, ...values: string[]): Column => ({ name, values, hidden: false })
const many = <T>(n: number, make: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => make(i))
const prop = (id: string, name: string, type: PropertyDef['type'], options: string[] = []): PropertyDef =>
  ({ id, name, type, projectId: 'p1', sortOrder: 0, options: options.map((label, i) => ({ id: `${id}-${i}`, label, color: 'gray' })) })

/** 첫 줄부터의 줄. 빈 줄은 담지 않는다 */
function file(lines: string[][], over: Partial<TableFile> = {}): TableFile {
  const width = Math.max(...lines.map((l) => l.length))
  return {
    name: '거래처 목록.xlsx', sheets: [{ name: '표', hidden: false }], at: 0, cols: many(width, (i) => String(i + 1)).map(Number),
    rows: lines.flatMap((cells, i) => (cells.some(Boolean) ? [{ r: i + 1, hidden: false, cells: Array.from({ length: width }, (_, c) => cells[c] ?? '') }] : [])),
    total: lines.filter((l) => l.some(Boolean)).length, hiddenCols: [], merges: [], noValue: 0, more: false, ...over
  }
}
let ids = 0
const choices = (f: TableFile, targets: Target[], over: Partial<Choices> = {}): Choices => ({
  file: f, head: 1, targets, includeHidden: false, skipSame: true, project: '', props: [], existing: [], today: '2026-12-26', newId: () => `id${++ids}`, ...over
})

describe('종류 짐작', () => {
  it('날짜, 예·아니요, 숫자, 선택, 링크, 글', () => {
    expect(typeOf(['2026-01-03', '2026-02-04 10:00', ''])).toBe('date')
    expect(typeOf(['예', '아니요', '예'])).toBe('checkbox')
    expect(typeOf(['1,250,000', '12%', '-3', '₩900'])).toBe('number')
    expect(typeOf(many(30, (i) => ['용역', '부품', '포장'][i % 3]!))).toBe('select')
    expect(typeOf(['https://a.example/x', 'http://b.example'])).toBe('url')
    expect(typeOf(['가람', '나루', '다온'])).toBe('text')
    expect(typeOf([])).toBe('text')
  })
  it('95% 이상이 맞으면 그 종류다', () => {
    expect(typeOf([...many(19, (i) => String(i + 2)), '미정'])).toBe('number')
    expect(typeOf([...many(18, (i) => String(i + 2)), '미정', '?'])).toBe('text')
  })
  it('앞자리가 0인 번호와 15자리를 넘는 번호는 숫자로 보지 않는다', () => {
    expect(typeOf(['00123', '456', '789'])).toBe('text')
    expect(typeOf(['1234567890123456', '2', '3'])).toBe('text')
    expect(typeOf(['0.5', '0', '12'])).toBe('number')
  })
})

describe('열 맞추기', () => {
  it('열 이름이 기본 항목이나 있는 속성과 같으면 그것이다. 빈칸과 대소문자를 보지 않는다', () => {
    const columns = [column(' Status ', 'Done'), column('제 목', '가'), column('월단가', '1'), column('상태', 'Done'), column('본문', '글'), column('body', '글')]
    expect(guess(columns, [prop('a', '월 단가', 'number')], true)).toEqual(['status', 'title', 'prop:a', 'new:text', 'content', 'content'])
  })
  it('제목이 없으면 글이 든 열 가운데 서로 다른 값이 가장 많은 첫 열이다. 번호와 날짜는 제목이 아니다', () => {
    const columns = [column('번호', '1', '2', '3'), column('계약일', '2026-01-01', '2026-01-02', '2026-01-03'), column('담당', '김가온', '김가온', '이나래'), column('거래처', '가람', '나루', '다온'), column('품목', 'a', 'b', 'c')]
    expect(guess(columns, [], true)).toEqual(['new:number', 'new:date', 'new:text', 'title', 'new:text'])
  })
  it('빈 열과 숨긴 열은 넣지 않는다. 미분류에는 새 속성을 만들지 않는다', () => {
    const columns = [column('이름', '가'), column('빈 열', '', ''), { ...column('제목', 'x'), hidden: true }]
    expect(guess(columns, [], true)).toEqual(['title', 'skip', 'skip'])
  })
  it('미분류에서 짐작하지 못한 열은 본문이다. 값이 없거나 숨긴 열은 넣지 않는다', () => {
    const columns = [column('이름', '가'), column('값', '1'), column('상태', 'Done'), column('빈 열', ''), { ...column('메모', 'x'), hidden: true }, column('상태', 'Done')]
    expect(guess(columns, [], false)).toEqual(['title', 'content', 'status', 'skip', 'skip', 'content'])
  })
  it('이름이 같은 열이 둘이면 앞의 것만 맞추고 뒤는 새 속성이다', () => {
    expect(guess([column('제목', '가'), column('담당', 'a'), column('담당', 'b')], [prop('a', '담당', 'text')], true)).toEqual(['title', 'prop:a', 'new:text'])
  })
  it('제목은 늘 하나다. 다른 열에 주면 앞의 것은 새 속성이 되고, 제목 열을 옮기면 다른 열이 제목이 된다', () => {
    const columns = [column('a', '가', '나'), column('b', '다', '라'), column('c', '1', '2')]
    const start: Target[] = ['title', 'new:text', 'new:number']
    expect(retarget(start, columns, 1, 'title', true)).toEqual(['new:text', 'title', 'new:number'])
    expect(retarget(start, columns, 0, 'skip', true)).toEqual(['skip', 'title', 'new:number'])
    expect(retarget(start, columns, 0, 'content', true)).toEqual(['content', 'title', 'new:number'])
    // 될 열이 없으면 그대로 둔다
    expect(retarget(['title', 'skip'], [column('a', '가'), column('b')], 0, 'skip', true)).toEqual(['title', 'skip'])
    expect(retarget(['title', 'status', 'new:text'], columns, 2, 'status', false)).toEqual(['title', 'content', 'status'])
    // 밀려난 열에 값이 없거나 숨긴 열이면 넣지 않는다
    const bare = [column('a', '가'), column('b', ''), { ...column('c', 'x'), hidden: true }, column('d', '1')]
    expect(retarget(['title', 'status', 'skip', 'skip'], bare, 3, 'status', false)).toEqual(['title', 'skip', 'skip', 'status'])
    expect(retarget(['title', 'skip', 'status', 'skip'], bare, 3, 'status', false)).toEqual(['title', 'skip', 'skip', 'status'])
  })
})

describe('열 이름과 줄', () => {
  it('앞 20줄에서 칸이 가장 많은 첫 줄이 열 이름이다. 머리글이 두 줄인 표', () => {
    const f = file([['2026년 거래처'], [], ['번호', '거래처', '단가'], ['1', '가', '10'], ['2', '나', '20']])
    expect(headRow(f.rows, f.merges)).toBe(3)
    const two = file([['', '연락처', ''], ['거래처', '전화', '담당'], ['가', '02', '김']], { merges: ['B1:C1', 'A1:A2'] })
    expect(headRow(two.rows, two.merges)).toBe(2)
    const merged = file([['거래처', '연락처', ''], ['', '전화', '담당'], ['가', '02', '김']], { merges: ['B1:C1', 'A1:A2'] })
    expect([0, 1, 2].map((i) => columnName(merged, 2, i))).toEqual(['거래처', '전화', '담당'])
    expect([columnName(f, null, 0), columnLetter(27), columnLetter(702)]).toEqual(['A열', 'AA', 'ZZ'])
  })
  const head = (lines: string[][], merges: string[] = []): number | null => headRow(file(lines, { merges }).rows, merges)
  it('열 이름 줄에 빈칸이 있어도 첫 자료 줄을 열 이름으로 삼지 않는다', () => {
    expect(head([['', '이름', '수량'], ['1', '상자', '3'], ['2', '테이프', '12'], ['3', '끈', '5']])).toBe(1)
    expect(head([['거래처', '단가', ''], ['', '원', '비고'], ['가람', '100', 'a'], ['나루', '200', 'b']])).toBe(1)
    expect(head([['', '이름', '', '분류'], ['1', '상자', '3', '포장']])).toBe(1)
    const lines = [['구분', '일정', '', '비고'], ['', '설계', '검수', ''], ['가람', '2026-01-02', '2026-01-09', 'a'], ['나루', '2026-02-02', '2026-02-09', 'b']]
    expect(head(lines, ['A1:A2', 'B1:C1', 'D1:D2'])).toBe(2)
    const table = file(lines, { merges: ['A1:A2', 'B1:C1', 'D1:D2'] })
    expect([0, 1, 2, 3].map((i) => columnName(table, 2, i))).toEqual(['구분', '설계', '검수', '비고'])
    expect(dataRows(table, 2, false).map((r) => r.cells[0])).toEqual(['가람', '나루'])
  })
  it('작성일 줄은 건너뛰고, 열 이름이 연도여도 그 줄이다', () => {
    expect(head([['2026년 거래처 목록'], ['작성일', '2026-12-26'], ['번호', '거래처', '담당', '단가'], ['1', '가람', '이나래', '10']])).toBe(3)
    expect(head([['품목', '2024', '2025'], ['나사', '10', '12'], ['끈', '3', '4']])).toBe(1)
    expect(head([['품목별 수량'], ['품목', '2024', '2025'], ['나사', '10', '12']])).toBe(2)
  })
  it('세로로만 합친 자료, 가로로만 합친 머리, 숫자가 있는 아래 줄은 내려가지 않는다', () => {
    expect(head([['분류', '품목', '비고'], ['부품', '나사', '가'], ['', '끈', '나']], ['A1:A2'])).toBe(1)
    expect(head([['분류', '품목', '비고'], ['부품', '나사', '가']], ['B1:C1'])).toBe(1)
    expect(head([['분류', '일정', ''], ['', '2026-01-01', '2026-01-02'], ['부품', '가', '나']], ['A1:A2', 'B1:C1'])).toBe(1)
    // 두 줄보다 깊이 합친 것은 자료일 수 있다
    expect(head([['분류', '일정', ''], ['', '가', '나'], ['', '다', '라'], ['', '마', '바']], ['A1:A4', 'B1:C1'])).toBe(1)
  })
  it('열이 하나나 둘인 표', () => {
    expect(head([['이름'], ['가'], ['나']])).toBe(1)
    expect(head([['거래처 목록'], ['이름', '전화'], ['가', '02'], ['나', '']])).toBe(2)
    // 두 열 표에서 첫 열 이름이 빈 줄은 제목이 아니다
    expect(head([['', '전화'], ['가', '02-000-0000']])).toBe(1)
    expect(head([['이름', '수량'], ['상자', '3']])).toBe(1)
    expect(head([])).toBeNull()
  })
  it('열 이름 위의 줄 가운데 두 칸이 넘는 것을 센다. 제목 한 칸과 두 줄 열 이름의 위 줄은 세지 않는다', () => {
    const f = file([['제목'], ['작성일', '2026-12-26', ''], ['번호', '거래처', '단가'], ['1', '가', '10'], ['2', '나', '20']])
    expect([skippedAbove(f, 3), skippedAbove(f, 5), skippedAbove(f, 2), skippedAbove(f, null)]).toEqual([0 + 1, 3, 0, 0])
    const two = file([['거래처', '연락처', ''], ['', '전화', '담당'], ['가', '02', '김']], { merges: ['B1:C1', 'A1:A2'] })
    expect([skippedAbove(two, 2), skippedAbove(two, 3)]).toEqual([0, 2])
  })
  it('세로로 합친 칸은 아래 줄에도 채우고 가로는 채우지 않는다. 시트 끝까지 합쳐도 읽은 줄까지만이다', () => {
    const f = file([['분류', '품목', '비고'], ['부품', '나사', '같음'], ['', '못'], ['', '끈'], ['포장', '상자']], { merges: ['A2:A4', 'B2:C2', 'C2:C1048576'] })
    expect(dataRows(f, 1, false).map((r) => r.cells)).toEqual([['부품', '나사', '같음'], ['부품', '못', '같음'], ['부품', '끈', '같음'], ['포장', '상자', '같음']])
  })
  it('숨긴 줄은 넣기로 했을 때만', () => {
    const f = file([['이름'], ['가'], ['나']])
    f.rows[1]!.hidden = true
    expect([dataRows(f, 1, false).length, dataRows(f, 1, true).length]).toEqual([1, 2])
  })
})

describe('계획', () => {
  const table = file([['거래처', '분류', '계약일', '월 단가', '상태', '태그', '메모', '비고'], ['가람', '부품', '2026-01-03', '1,250,000', 'Done', '#거래, 중요', '첫 줄', '끝'], ['나루', '포장', '미정', '모름', '몰라', '', '', ''], ['', '', '', '', '', '', '', ''], ['다온', '부품', '', '900', '', '', '', '']])
  const targets: Target[] = ['title', 'new:select', 'entryDate', 'new:number', 'status', 'tags', 'content', 'content']

  it('값을 종류에 맞게 바꾸고, 맞지 않는 칸은 비우거나 오늘 날짜로 넣는다', () => {
    const plan = buildPlan(choices(table, targets))
    const { request } = plan
    expect(request.project).toEqual({ name: '거래처 목록' })
    expect(request.defs.map((d) => [d.name, d.type, d.options.map((o) => o.label)])).toEqual([['분류', 'select', ['부품', '포장']], ['월 단가', 'number', []]])
    const [kind] = request.defs
    expect(request.rows[0]).toEqual({
      data: { title: '가람', entryDate: '2026-01-03', status: 'Done', tags: ['거래', '중요'], content: '메모: 첫 줄\n비고: 끝' },
      props: [{ key: 'new1', value: kind!.options[0]!.id }, { key: 'new3', value: 1250000 }]
    })
    expect(request.rows[1]).toEqual({ data: { title: '나루', entryDate: '2026-12-26' }, props: [{ key: 'new1', value: kind!.options[1]!.id }] })
    expect(request.rows[2]!.data).toEqual({ title: '다온', entryDate: '2026-12-26' })
    expect(plan).toMatchObject({ count: 3, rows: 3, over: null, same: 0, newNames: ['분류', '월 단가'] })
    expect(plan.dated).toEqual([{ name: '계약일', refs: ['C3'] }])
    expect(plan.emptied).toEqual([{ name: '월 단가', refs: ['D3'] }, { name: '상태', refs: ['E3'] }])
    expect([...plan.bad]).toEqual(['3:2', '3:3', '3:4'])
    expect(request.columns).toEqual(['new1', 'entryDate', 'new3', 'status', 'tags'])
  })
  it('있는 속성에는 없는 선택지만 더하고, 여러 값도 받는다. 같은 이름의 새 속성은 번호를 붙인다', () => {
    const f = file([['제목', '분류', '분류'], ['가', '부품, 용역', 'x']])
    const props = [prop('m', '분류', 'multiSelect', ['부품'])]
    const plan = buildPlan(choices(f, ['title', 'prop:m', 'new:text'], { project: 'p1', props }))
    expect(plan.request.project).toEqual({ id: 'p1' })
    expect(plan.request.options.map((o) => [o.defId, o.add.map((x) => x.label)])).toEqual([['m', ['용역']]])
    expect(plan.request.rows[0]!.props[0]!.value).toEqual(['m-0', plan.request.options[0]!.add[0]!.id])
    expect(plan.request.defs.map((d) => d.name)).toEqual(['분류 2'])
    expect(plan.request.columns).toEqual(['m', 'new2'])
    expect(buildPlan(choices(f, ['title', 'skip', 'skip'], { project: 'none' })).request.project).toEqual({ id: null })
  })
  it('같은 기록은 있는 프로젝트에서만, 날짜 열이 있으면 제목과 날짜로, 없으면 제목으로 본다', () => {
    const f = file([['제목', '날짜'], ['가', '2026-01-01'], ['가', '2026-01-02'], ['나', '2026-01-01'], ['나', '2026-01-01']])
    const existing = [{ title: '가', entryDate: '2026-01-01' }, { title: '나', entryDate: '2025-01-01' }]
    const dated = buildPlan(choices(f, ['title', 'entryDate'], { project: 'p1', existing }))
    // 파일 안에서 같은 줄끼리는 건너뛰지 않는다
    expect([dated.same, dated.count]).toEqual([1, 3])
    const titled = buildPlan(choices(f, ['title', 'skip'], { project: 'p1', existing }))
    expect([titled.same, titled.count]).toEqual([4, 0])
    expect([buildPlan(choices(f, ['title', 'skip'], { project: 'p1', existing, skipSame: false })).count, buildPlan(choices(f, ['title', 'entryDate'], { existing })).same]).toEqual([4, 0])
  })
  it('보관한 기록도 같은 기록이다. 보관한 기록에만 같은 것이 있는 줄은 따로 센다', () => {
    const f = file([['제목', '날짜'], ['가', '2026-01-01'], ['나', '2026-01-01'], ['다', '2026-01-01']])
    const existing = [
      { title: '가', entryDate: '2026-01-01', isArchived: true }, { title: '나', entryDate: '2026-01-01', isArchived: true },
      { title: '나', entryDate: '2026-01-01', isArchived: false }
    ]
    const dated = buildPlan(choices(f, ['title', 'entryDate'], { project: 'p1', existing }))
    expect([dated.same, dated.archived, dated.count]).toEqual([2, 1, 1])
    const titled = buildPlan(choices(f, ['title', 'skip'], { project: 'p1', existing, skipSame: false }))
    expect([titled.same, titled.archived, titled.count]).toEqual([2, 1, 3])
  })
  it('날짜가 비었거나 읽지 못해 오늘로 넣는 줄은 제목만 견준다. 빈 줄의 수를 따로 센다', () => {
    // 어제 가져와 빈 날짜가 어제가 된 기록을 오늘 다시 가져온다
    const f = file([['제목', '날짜'], ['가', ''], ['나', '미정'], ['다', '2026-01-02'], ['라', '']])
    const existing = ['가', '나', '다'].map((title) => ({ title, entryDate: '2026-12-25' }))
    const plan = buildPlan(choices(f, ['title', 'entryDate'], { project: 'p1', existing }))
    expect([plan.same, plan.count, plan.blankDates]).toEqual([2, 2, 1])
    expect(plan.request.rows.map((r) => r.data.title)).toEqual(['다', '라'])
    expect(plan.dated).toEqual([])
    const all = buildPlan(choices(f, ['title', 'entryDate'], { project: 'p1', existing, skipSame: false }))
    expect([all.count, all.blankDates, all.dated.map((d) => d.refs)]).toEqual([4, 2, [['B3']]])
    // 날짜 열을 고르지 않았으면 세지 않는다
    expect(buildPlan(choices(f, ['title', 'skip'])).blankDates).toBe(0)
  })
  it('2,000줄을 넘으면 앞만 넣고 표의 줄 수를 알린다. 빈 선택지는 만들지 않는다', () => {
    const f = file([['제목', '분류'], ...many(2005, (i) => [`줄 ${i}`, i < 2000 ? 'a' : 'b'])])
    const plan = buildPlan(choices(f, ['title', 'new:select']))
    expect([plan.count, plan.over, plan.request.defs[0]!.options.map((o) => o.label)]).toEqual([2000, 2005, ['a']])
    expect(buildPlan(choices({ ...f, more: true, total: 9001 }, ['title', 'skip'])).over).toBe(9000)
  })
  it('표 하나로: 숨긴 열을 빼고, 1,000줄을 넘으면 앞만 넣고 첨부한다. 날짜로 시작하는 이름은 그날이다', () => {
    const f = file([['이름', '숨김', '값'], ['가|나', 'x', '1']], { name: '2026-04-13_거래처.csv', hiddenCols: [2] })
    const req = wholePlan({ file: f, head: 1, includeHidden: false, project: '', today: '2026-12-26' })
    expect(req).toMatchObject({ whole: { attach: false }, project: { name: '2026-04-13_거래처' }, rows: [{ data: { title: '거래처', entryDate: '2026-04-13' } }] })
    expect(req.rows[0]!.data.content).toBe('| 이름 | 값 |\n| --- | --- |\n| 가\\|나 | 1 |')
    const long = wholePlan({ file: file([['n'], ...many(1001, (i) => [String(i)])]), head: 1, includeHidden: false, project: 'none', today: '2026-12-26' })
    expect(long.whole).toEqual({ attach: true })
    expect(long.rows[0]!.data.content!.split('\n')).toContain('> 전체 1001행 중 앞의 1000행입니다. 원본 파일은 첨부에 있습니다.')
  })
})
