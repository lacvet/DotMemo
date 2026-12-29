import { describe, expect, it } from 'vitest'
import { csvOf, csvText, viewCells, viewRows } from '../../../src/renderer/src/features/views/model/csv'
import { buildFields, type Field, type ValueMap } from '../../../src/renderer/src/features/views/model/fields'
import { isGrid, parseCell, parseNumber, parseSheetDate, parseTsv, planPaste } from '../../../src/renderer/src/features/views/model/sheet'
import { summarize, summaryKinds, summaryOf, summaryText } from '../../../src/renderer/src/features/views/model/summary'
import { def, entry, project, tag } from './helpers'

const defs = [
  def('num', 'number'), def('sel', 'select', [{ id: 'a', label: '가', color: '#111' }]), def('multi', 'multiSelect', [{ id: 'x', label: '빨강', color: '#111' }]),
  def('end', 'date'), def('ok', 'checkbox'), def('memo', 'text'), def('site', 'url')
]
const map = new Map(buildFields([project('p1', '업무'), project('p2', '회의', 'p1'), project('p3', '개인'), project('p4', '회의', 'p3'), project('p5', '연구', 'p3')], [tag('업무'), tag('개인')], defs).map((f) => [f.key, f]))
const F = (k: string): Field => map.get(k)!
const none = (): string => { throw new Error('선택지를 만들면 안 된다') }

describe('계산 줄', () => {
  const rows = [entry({ id: 'a', wordCount: 10, taskTotal: 4, taskDone: 1, entryDate: '2025-01-05' }), entry({ id: 'b', title: '나', wordCount: 5, entryDate: '2026-03-01' }), entry({ id: 'c', title: '다', wordCount: 0 })]
  const v: ValueMap = { a: { num: 0.1, ok: true }, b: { num: 0.2, ok: true, end: '2026-12-31' }, c: { memo: '메모' } }
  const text = (kind: Parameters<typeof summarize>[0], key: string, list = rows): string => summaryText(kind, F(key), summarize(kind, F(key), list, v))
  it('개수와 채워진 수, 빈 수', () => {
    expect([text('count', 'title'), text('filled', 'title'), text('empty', 'title')]).toEqual(['3', '2', '1'])
    expect([text('filled', 'prop:ok'), text('empty', 'prop:ok'), text('checked', 'prop:ok')]).toEqual(['2', '1', '67%'])
  })
  it('숫자는 빈 값을 빼고 계산한다', () => {
    expect([text('sum', 'prop:num'), text('avg', 'prop:num'), text('min', 'prop:num'), text('max', 'prop:num')]).toEqual(['0.3', '0.15', '0.1', '0.2'])
    expect([text('sum', 'wordCount'), text('avg', 'wordCount'), text('min', 'wordCount'), text('avg', 'tasks')]).toEqual(['15', '5', '0', '25%'])
    expect([text('sum', 'prop:num', []), text('checked', 'prop:ok', []), text('count', 'title', [])]).toEqual(['–', '–', '0'])
  })
  it('날짜는 가장 이른 날과 늦은 날', () => {
    expect(summarize('earliest', F('entryDate'), rows, v)).toBe('2025-01-05')
    expect(summarize('latest', F('prop:end'), rows, v)).toBe('2026-12-31')
    expect(text('earliest', 'entryDate')).toBe('2025. 1. 5.')
  })
  it('하나라도 남으면 100%로 보이지 않는다', () => {
    const many = Array.from({ length: 1000 }, (_, i) => entry({ isFavorite: i > 0 }))
    expect(text('checked', 'favorite', many)).toBe('99%')
  })
  it('맞지 않거나 모르는 저장 값은 무시한다', () => {
    expect(summaryKinds(F('title'))[1]).toEqual([])
    expect(summaryOf(F('title'), { title: 'sum' })).toBeNull()
    expect(summaryOf(F('prop:num'), { 'prop:num': 'median' as never })).toBeNull()
    expect(summaryOf(F('prop:num'), undefined)).toBeNull()
    expect(summaryOf(F('prop:num'), { 'prop:num': 'sum' })).toBe('sum')
  })
  it('1만 줄, 열 8개를 빠르게 계산한다', () => {
    const many = Array.from({ length: 10_000 }, (_, i) => entry({ id: `m${i}`, wordCount: i }))
    const t = performance.now()
    for (const [k, f] of [['sum', 'wordCount'], ['avg', 'wordCount'], ['latest', 'updatedAt'], ['earliest', 'entryDate'], ['filled', 'title'], ['checked', 'favorite'], ['filled', 'tags'], ['empty', 'project']] as const) summarize(k, F(f), many, {})
    expect(performance.now() - t).toBeLessThan(200)
  })
})

describe('붙여넣은 글 읽기', () => {
  it('탭과 줄로 나누고 끝의 줄바꿈 하나는 버린다', () => {
    expect(parseTsv('a\tb\r\nc\t\r\n')).toEqual([['a', 'b'], ['c', '']])
    expect(parseTsv('a\n\nb')).toEqual([['a'], [''], ['b']])
    expect(parseTsv('한 칸')).toEqual([['한 칸']])
  })
  it('따옴표 안의 탭, 줄바꿈, 따옴표', () => {
    expect(parseTsv('"첫 줄\r\n둘째 줄"\t"탭\t안"\t"그는 ""네"" 했다"\nx\ty\tz')).toEqual([['첫 줄\n둘째 줄', '탭\t안', '그는 "네" 했다'], ['x', 'y', 'z']])
  })
  it('칸을 감싸지 않은 따옴표는 글자로 둔다', () => {
    expect(parseTsv('"가" 안\t5"\n"열린 따옴표\t나')).toEqual([['"가" 안', '5"'], ['"열린 따옴표', '나']])
  })
  it('값 하나인지 구분한다', () => {
    expect([isGrid('값'), isGrid('값\r\n'), isGrid('a\tb'), isGrid('a\nb'), isGrid('"a\nb"')]).toEqual([false, false, true, true, true])
  })
  it('숫자', () => {
    expect(['1,234,567.5', '12%', '-3', '+4', '(1,200)', '₩5,000', '1,200원', '.5', '1.2E+3', ' 7 ', '−8', '１２'].map(parseNumber)).toEqual([1234567.5, 12, -3, 4, -1200, 5000, 1200, 0.5, 1200, 7, -8, 12])
    expect(['1,23', '12개', '', '-', '1.2.3', 'e5', '1 2', '2026-12-22', 'Infinity'].map(parseNumber)).toEqual(Array(9).fill(null))
  })
  it('날짜', () => {
    for (const x of ['2026-12-22', '2026.12.22', '2026. 12. 22.', '2026/12/22', '2026년 12월 22일', '2026년 12월 22일 화요일', '2026-12-22(화)', '20261222', '2026-12-22 14:30', '2026-12-22T14:30:00.000Z', '2026. 12. 22. 오후 2:30:00', '2026년 12월 22일'.normalize('NFD')]) expect([x, parseSheetDate(x)]).toEqual([x, '2026-12-22'])
    expect(parseSheetDate('2026/1/5')).toBe('2026-01-05')
    expect(['2026-02-30', '2026-13-01', '12/22', '12월 22일', '12/22/2026', '2026-12-22 회의', ''].map(parseSheetDate)).toEqual(Array(7).fill(null))
  })
  it('체크박스', () => {
    const b = (x: string) => parseCell(x, F('prop:ok'), none)
    expect(['예', 'TRUE', 'O', 'o', '1', 'Y'].map(b)).toEqual(Array(6).fill(true))
    expect(['아니오', '아니요', 'False', 'X', '0', ''].map(b)).toEqual(Array(6).fill(false))
    expect(b('아마도')).toBeUndefined()
  })
  it('선택지는 이름으로 찾고 사용자 속성만 새로 만든다', () => {
    expect(parseCell('완료', F('status'), none)).toBe('Done')
    expect(parseCell('done', F('status'), none)).toBe('Done')
    expect(parseCell('없는 상태', F('status'), none)).toBeUndefined()
    expect(parseCell('업무, #개인', F('tags'), none)).toEqual(['업무', '개인'])
    expect(parseCell('업무, 새 태그', F('tags'), none)).toBeUndefined()
    expect(parseCell('가', F('prop:sel'), none)).toBe('a')
    expect(parseCell('나', F('prop:sel'), (d, l) => `${d.id}+${l}`)).toBe('sel+나')
    expect(parseCell('빨강, 파랑, 빨강', F('prop:multi'), (_, l) => `+${l}`)).toEqual(['x', '+파랑'])
    expect(parseCell(`빨강, ${'긴'.repeat(101)}`, F('prop:multi'), none)).toBeUndefined()
  })
  it('프로젝트는 전체 경로나 하나뿐인 이름으로 찾는다', () => {
    expect(['업무 / 회의', '연구', '회의', '없음'].map((x) => parseCell(x, F('project'), none))).toEqual(['p2', 'p5', undefined, undefined])
  })
  it('빈 칸은 비울 수 있는 속성만 비운다', () => {
    expect(['prop:num', 'project', 'title', 'status', 'entryDate', 'favorite'].map((k) => parseCell(' ', F(k), none))).toEqual([null, null, undefined, undefined, undefined, undefined])
  })
  it('제목은 한 줄로, 글자 속성은 줄바꿈을 지킨다', () => {
    expect(parseCell('가\r\n나', F('title'), none)).toBe('가 나')
    expect(parseCell('가\r\n나', F('prop:memo'), none)).toBe('가\n나')
  })
})

describe('붙여넣기 계획', () => {
  const a = entry({ id: 'a', title: '가' })
  const b = entry({ id: 'b', title: '나' })
  const cols = ['title', 'status', 'updatedAt', 'prop:sel'].map(F)
  let n = 0
  const id = (): string => `new${++n}`
  it('기존 줄은 바꾸고 넘치는 줄은 새로 만든다. 읽기 전용과 넘치는 열은 센다', () => {
    n = 0
    const p = planPaste([['가', '완료', '2026-01-01', '다', '넘침'], ['나2', '몰라', '', '다'], ['라', '대기', '', ''], ['', '', '', '']], [a, b], cols, {}, id)
    expect(p.edits.map((x) => [x.entry.id, x.changes])).toEqual([
      ['a', [{ patch: { status: 'Done' } }, { prop: { id: 'sel', value: 'new1' } }]],
      ['b', [{ patch: { title: '나2' } }, { prop: { id: 'sel', value: 'new1' } }]]
    ])
    expect(p.creates).toEqual([[{ patch: { title: '라' } }, { patch: { status: 'Waiting' } }]])
    expect(p.options.map((o) => [o.def.id, o.added])).toEqual([['sel', [{ id: 'new1', label: '다' }]]])
    expect([p.cells, p.skipped]).toEqual([7, 3])
  })
  it('같은 기록이 두 줄에 있으면 먼저 붙인 값을 지킨다', () => {
    const p = planPaste([['하나'], ['둘'], ['하나']], [a, a, a], cols, {}, id)
    expect(p.edits[0]!.changes).toEqual([{ patch: { title: '하나' } }])
    expect([p.cells, p.skipped]).toEqual([1, 1])
  })
})

describe('CSV', () => {
  it('쉼표·따옴표·줄바꿈을 감싸고 CRLF로 끝낸다', () => {
    const e = entry({ id: 'a', title: '회의, "주간"', status: 'Done', projectId: 'p2', tags: [tag('업무'), tag('개인')], taskTotal: 4, taskDone: 3, isFavorite: true })
    const v: ValueMap = { a: { num: -1234.5, memo: '첫 줄\r\n둘째 줄', sel: 'a' } }
    const cols = ['title', 'status', 'project', 'tags', 'entryDate', 'tasks', 'favorite', 'prop:num', 'prop:memo', 'prop:sel', 'prop:end'].map(F)
    expect(csvOf(viewRows([e], cols, v))).toBe('제목,상태,프로젝트,태그,날짜,할 일 진행률,즐겨찾기,num,memo,sel,end\r\n"회의, ""주간""",완료,업무 / 회의,"업무, 개인",2026-12-22,75%,예,-1234.5,"첫 줄\n둘째 줄",가,\r\n')
  })
  it('Excel의 칸은 같은 열과 순서이고, 숫자, 날짜, 퍼센트는 값이다', () => {
    const e = entry({ id: 'a', title: '00123', status: 'Done', projectId: 'p2', tags: [tag('업무'), tag('개인')], taskTotal: 5, taskDone: 2, isFavorite: false, wordCount: 1200 })
    const v: ValueMap = { a: { num: 34.5, end: '2026-12-31', memo: '=1+1', sel: 'a', multi: ['x'], ok: true } }
    const cols = ['title', 'status', 'project', 'tags', 'entryDate', 'tasks', 'favorite', 'wordCount', 'prop:num', 'prop:end', 'prop:memo', 'prop:sel', 'prop:multi', 'prop:ok', 'prop:site'].map(F)
    const sheet = viewCells([e], cols, v, '표')
    expect(sheet.head).toEqual(viewRows([e], cols, v)[0])
    expect(sheet.rows).toEqual([['00123', '완료', '업무 / 회의', '업무, 개인', { day: '2026-12-22' }, { percent: 40 }, '아니요', 1200, 34.5, { day: '2026-12-31' }, '=1+1', '가', '빨강', '예', null]])
    expect(viewCells([entry({ id: 'b' })], [F('prop:num')], { b: { num: 1234567890123456 } }, '표').rows).toEqual([['1234567890123456']])
  })
  it('수식으로 읽힐 글은 막고 숫자는 그대로 둔다', () => {
    expect(['=1+1', '+82-10-1234', '-항목', '@SUM(A1)', '\t=1', '=A,"B"'].map(csvText)).toEqual(["'=1+1", "'+82-10-1234", "'-항목", "'@SUM(A1)", "'\t=1", `"'=A,""B"""`])
    expect(['-5', '+3.2', '-.5', 'a=b', '5-3', '-1e+21'].map(csvText)).toEqual(['-5', '+3.2', '-.5', 'a=b', '5-3', '-1e+21'])
  })
})
