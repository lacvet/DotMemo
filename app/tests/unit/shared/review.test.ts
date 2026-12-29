import { describe, expect, it, test } from 'vitest'
import { bareName, byMonth, countOf, type Found, mergeLines, monthsOf, onlyMonth, pickId, pickLines, pickName, REVIEW_PARTS, reviewMarkdown, reviewRows, SAVED_REPORT, whenOf } from '../../../src/shared/review'
import type { Review, ReviewLine } from '../../../src/shared/types'

test.each([
  ['주간 보고 12/21', '2026-12-22', '주간 보고'],
  ['주간 보고 2026-12-21', '2026-12-21', '주간 보고'],
  ['주간 보고 12월 21일(월)', '2026-12-21', '주간 보고'],
  ['주간 보고 (12/21)', '2026-12-21', '주간 보고'],
  ['주간 보고_20261221', '2026-12-21', '주간 보고'],
  ['12/21 주간 보고', '2026-12-21', '주간 보고'],
  ['[12.21] 주간 보고', '2026-12-21', '주간 보고'],
  ['26.12.21 주간 보고', '2026-12-21', '주간 보고'],
  ['12월 3주차 주간 보고', '2026-12-21', '주간 보고'],
  ['주간 보고 51주차', '2026-12-21', '주간 보고'],
  ['11월 비용 정산', '2026-12-03', '비용 정산'],
  ['주간 회의 2026-12-21 (2)', '2026-12-21', '주간 회의'],
  ['연말 정산 1/2', '2026-12-30', '연말 정산'],
  // 날짜가 아닌 숫자
  ['버전 5.7', '2026-12-21', '버전 5.7'],
  ['1/4 인치 나사 검토', '2026-06-01', '1/4 인치 나사 검토'],
  ['비율 3/4', '2026-12-21', '비율 3/4'],
  ['도면 2026-02-30', '2026-02-28', '도면 2026-02-30'],
  ['부품 20261399', '2026-12-21', '부품 20261399'],
  ['12월 21일', '2026-12-21', '12월 21일'],
  ['3월', '2026-03-01', '3월'],
  ['보고', '2026-12-21', '보고']
])('%s (%s) → %s', (text, on, want) => expect(bareName(text, on)).toBe(want))

const f = (text: string, date: string, entryId = date): Found => ({ text, date, entryId })
describe('묶기', () => {
  it('날짜만 다른 이름을 한 줄로 묶고, 같은 날 두 곳에 적은 일은 한 번으로 센다', () => {
    const l = mergeLines([f('주간 보고 12/14', '2026-12-14'), f('주간 보고 12/21', '2026-12-21'), f('주간  보고', '2026-11-30'), f('주간 보고 12/21', '2026-12-21', 'b'), f('견적서', '2026-12-01')])
    expect(l).toEqual([
      { key: '주간 보고', text: '주간 보고', dates: ['2026-11-30', '2026-12-14', '2026-12-21'], entryId: '2026-12-21' },
      { key: '견적서', text: '견적서', dates: ['2026-12-01'], entryId: '2026-12-01' }
    ])
    expect(l.map(whenOf)).toEqual(['11월–12월', '12/1'])
  })
  it('한 번뿐이면 적은 이름 그대로 두고, 같은 이름만 되풀이해도 이름을 바꾸지 않는다', () => {
    expect(mergeLines([f('3월 실적 보고', '2026-03-31')])[0]!.text).toBe('3월 실적 보고')
    expect(mergeLines([f('1분기 결산', '2026-03-30'), f('1분기 결산', '2026-03-31')])[0]).toMatchObject({ text: '1분기 결산', dates: ['2026-03-30', '2026-03-31'] })
  })
  it('정한 것은 처음 적은 것만 남긴다', () => {
    expect(mergeLines([f('두 가지 색으로 낸다', '2026-08-10'), f('두 가지 색으로 낸다', '2026-07-01')], true)).toEqual([{ key: '두 가지 색으로 낸다', text: '두 가지 색으로 낸다', dates: ['2026-07-01'], entryId: '2026-07-01' }])
  })
})

const line = (date: string, key = date): ReviewLine => ({ key, text: key, dates: [date], entryId: '' })
const none = (): boolean => false
describe('보일 줄 고르기', () => {
  it('한 달에 몰아서 한 일이 다른 달을 밀어내지 않는다', () => {
    const busy = Array.from({ length: 60 }, (_, i) => line('2026-03-10', `3월 ${i}`))
    const { shown, hidden } = pickLines([line('2026-01-05'), ...busy, line('2026-07-01'), line('2026-11-20'), line('2026-12-01')], 5, none)
    expect(shown.map((l) => l.dates[0]!.slice(5, 7))).toEqual(['01', '03', '07', '11', '12'])
    expect(hidden).toBe(59)
  })
  it('달이 줄 수보다 많으면 고르게 건너뛰고, 적으면 달마다 더 뽑는다', () => {
    const year = Array.from({ length: 12 }, (_, i) => line(`2026-${String(i + 1).padStart(2, '0')}-01`))
    expect(pickLines(year, 5, none).shown.map((l) => Number(l.dates[0]!.slice(5, 7)))).toEqual([2, 4, 7, 9, 11])
    const two = [1, 2, 3, 4].flatMap((d) => [line(`2026-01-0${d}`), line(`2026-02-0${d}`)]).sort((a, b) => (a.key < b.key ? -1 : 1))
    expect(pickLines(two, 5, none).shown.map((l) => l.key)).toHaveLength(5)
    expect(new Set(pickLines(two, 4, none).shown.map((l) => l.key))).toEqual(new Set(['2026-01-01', '2026-01-02', '2026-02-01', '2026-02-02']))
  })
  it('꼽은 것은 줄 수를 넘어도 모두 맨 앞에 보인다', () => {
    const list = Array.from({ length: 9 }, (_, i) => line(`2026-0${i + 1}-01`))
    const mine = (l: ReviewLine): boolean => Number(l.dates[0]!.slice(5, 7)) >= 4
    expect(pickLines(list, 5, mine)).toMatchObject({ hidden: 3, shown: list.slice(3) })
    expect(pickLines(list, 0, (l) => l === list[8])).toEqual({ hidden: 0, shown: [list[8], ...list.slice(0, 8)] })
    const { shown, hidden } = pickLines(list, 5, (l) => l === list[8])
    expect([shown[0], shown.length, hidden]).toEqual([list[8], 5, 4])
  })
})

const R: Review = {
  from: '2026-10-01', to: '2026-12-31', projects: [
    { id: 'a', name: '신제품', color: '#000', decisions: [line('2026-10-05', '색은 두 가지')], meetings: [], done: [{ key: '주간 보고', text: '주간 보고', dates: ['2026-10-02', '2026-11-06', '2026-12-04'], entryId: '' }, line('2026-11-10', '도면'), line('2026-12-10', '시험')] },
    { id: null, name: '미분류', color: '', decisions: [], meetings: [line('2026-12-01', '전체 회의')], done: [] }
  ]
}
describe('밖으로 내는 글', () => {
  const shape = { kind: 'quarter' as const, label: '2026년 4분기', parts: REVIEW_PARTS.map((p) => p.id), months: true, blank: false, open: () => true, lines: (_p: string | null, _k: string, l: readonly ReviewLine[]) => pickLines(l, 2, none) }
  it('보이는 줄과 남은 수를 적는다', () => {
    expect(reviewMarkdown(R, shape)).toBe(`# 분기 정리 -- 2026년 4분기

끝낸 일 5, 정한 것 1, 회의 1

| 달 | 정한 것 | 끝낸 일 | 회의 |
|---|--:|--:|--:|
| 10월 | 1 | 1 | 0 |
| 11월 | 0 | 2 | 0 |
| 12월 | 0 | 2 | 1 |

## 신제품

끝낸 일 5, 정한 것 1

### 정한 것 1
- 색은 두 가지 (10/5)

### 끝낸 일 5
- 주간 보고 (3번, 10월–12월)
- 시험 (12/10)
- 그 밖에 1줄

## 미분류

회의 1

### 회의 1
- 전체 회의 (12/1)
`)
  })
  it('접은 프로젝트는 이름과 수만, 뺀 종류는 넣지 않고, 빈 줄은 켤 때만 넣는다', () => {
    const md = reviewMarkdown(R, { ...shape, parts: ['done'], months: false, blank: true, open: (id) => id === 'a', lines: (_p, _k, l) => ({ shown: [...l], hidden: 0 }) })
    expect(md).toBe('# 분기 정리 -- 2026년 4분기\n\n끝낸 일 5\n\n## 신제품\n\n끝낸 일 5\n\n### 끝낸 일 5\n- 주간 보고 (3번, 10월–12월)\n- 도면 (11/10)\n- 시험 (12/10)\n\n### 달라진 점\n- \n')
    expect(reviewMarkdown(R, { ...shape, open: () => false })).not.toContain('###')
  })
  it('표로 복사하면 접고 줄인 것까지 한 줄씩, 고른 종류만 넣는다', () => {
    expect(reviewRows(R, ['meetings', 'done', 'decisions'])).toEqual([
      ['프로젝트', '종류', '내용', '날짜', '마지막 날짜', '횟수'],
      ['신제품', '정한 것', '색은 두 가지', '2026-10-05', '', '1'],
      ['신제품', '끝낸 일', '주간 보고', '2026-10-02', '2026-12-04', '3'], ['신제품', '끝낸 일', '도면', '2026-11-10', '', '1'], ['신제품', '끝낸 일', '시험', '2026-12-10', '', '1'],
      ['미분류', '회의', '전체 회의', '2026-12-01', '', '1']
    ])
    expect(reviewRows(R, ['meetings'])).toHaveLength(2)
    expect(reviewRows(R, [])).toHaveLength(1)
  })
  it('기록으로 남긴 글을 알아본다', () => {
    for (const h of ['# 주간 보고서 -- 2026', '# 월간 보고서 -- ', '# 분기 정리 -- ', '# 반기 정리 -- ', '# 연간 정리 -- 2026년']) expect(SAVED_REPORT.test(h)).toBe(true)
    for (const h of ['# 연간 정리', '# 분기 보고서 -- ', '연간 정리 -- 2026년']) expect(SAVED_REPORT.test(h)).toBe(false)
  })
})

it('한 달만 보면 그 달의 것만 남는다', () => {
  const m = onlyMonth(R, '2026-11')
  expect(m.projects.map((p) => [p.name, countOf(p.done)])).toEqual([['신제품', 2]])
  expect(onlyMonth(R, null)).toBe(R)
  expect(m.projects[0]!.done.map((l) => l.text)).toEqual(['주간 보고', '도면'])
  expect(monthsOf(R)).toEqual(['2026-10', '2026-11', '2026-12'])
  expect(monthsOf({ ...R, from: '2025-11-01', to: '2026-02-28' })).toEqual(['2025-11', '2025-12', '2026-01', '2026-02'])
  expect([...byMonth(R.projects[0]!.done)]).toEqual([['2026-10', 1], ['2026-11', 2], ['2026-12', 2]])
})
it('꼽은 것의 id는 짧고 겹치지 않는다', () => {
  const ids = Array.from({ length: 20_000 }, (_, i) => pickId(pickName('2026', i % 3 ? 'p' : null, 'done', `할 일 ${i}`)))
  expect(new Set(ids).size).toBe(ids.length)
  expect(ids.every((x) => /^v5-pick:2026:[0-9a-z]{1,12}$/.test(x))).toBe(true)
  expect(pickId('2026|-|done|가')).toBe(pickId('2026|-|done|가'))
})
