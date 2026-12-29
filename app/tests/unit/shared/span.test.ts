import { describe, expect, test } from 'vitest'
import { bandKey, fit, lanes, placed, runs } from '../../../src/renderer/src/features/views/model/lanes'
import { isDay, readSpans, shiftSpan, type Span, SPAN_COLORS, spanDays, spansOn } from '../../../src/shared/span'
import type { SpanRow } from '../../../src/shared/types'

const row = (id: string, span: SpanRow | undefined, name = id): { id: string; name: string; config: { span?: SpanRow } } => ({ id, name, config: { span } })
const span = (id: string, from: string, to: string): Span => ({ id, title: id, from, to, color: SPAN_COLORS[0]!.value, memo: '' })
const week = ['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']
const never = (): boolean => false

describe('읽기', () => {
  test('먼저 시작한 것, 긴 것이 앞이다', () => {
    const list = readSpans([row('b', { from: '2026-12-28', to: '2026-12-29' }), row('c', { from: '2026-12-28', to: '2026-12-31' }), row('a', { from: '2026-12-01', to: '2026-12-02' })])
    expect(list.map((x) => x.id)).toEqual(['a', 'c', 'b'])
  })
  test('읽을 수 없는 행은 버리고, 뒤집힌 날짜는 바로잡고, 모르는 색은 첫 색으로 둔다', () => {
    const list = readSpans([row('x', undefined), row('y', { from: '2026-02-30', to: '2026-03-01' }), row('z', { from: '2026-12-28' }), row('ok', { from: '2026-12-30', to: '2026-12-28', color: 'red', memo: ' 숙소 ' })])
    expect(list).toEqual([{ ...span('ok', '2026-12-28', '2026-12-30'), memo: '숙소' }])
  })
  test('없는 날과 비운 날짜는 받지 않는다', () => {
    expect(['2028-02-29', '2026-12-31'].every(isDay)).toBe(true)
    expect(['2026-02-29', '2026-13-01', '', '20261228', null].some(isDay)).toBe(false)
  })
})
test('마지막 날까지 든다', () => {
  const s = span('a', '2026-12-30', '2027-01-02')
  expect(spanDays(s)).toBe(4)
  expect(spanDays(span('b', '2026-12-30', '2026-12-30'))).toBe(1)
  expect(['2026-12-29', '2026-12-30', '2027-01-02', '2027-01-03'].map((d) => spansOn([s], d).length)).toEqual([0, 1, 1, 0])
})
test('옮겨도 길이는 그대로다. 달과 해가 바뀌어도 같다', () => {
  expect(shiftSpan(span('a', '2028-02-27', '2028-02-29'), 2)).toMatchObject({ from: '2028-02-29', to: '2028-03-02' })
  expect(shiftSpan(span('a', '2027-01-01', '2027-01-03'), -7)).toMatchObject({ from: '2026-12-25', to: '2026-12-27' })
})

describe('띠의 자리', () => {
  test('겹치면 아랫줄로, 비면 윗줄을 다시 쓴다', () => {
    const list = [span('a', '2026-12-20', '2026-12-29'), span('b', '2026-12-28', '2026-12-31'), span('c', '2026-12-30', '2027-01-05')]
    expect([...lanes(week, list, never)]).toEqual([['a', 0], ['b', 1], ['c', 0]])
  })
  test('연차가 하루라도 있으면 그 주의 띠 전체가 한 줄 내려간다', () => {
    expect(lanes(week, [span('a', '2026-12-28', '2026-12-31')], (d) => d === '2026-12-30').get('a')).toBe(1)
    expect(lanes(week, [span('a', '2026-12-28', '2026-12-29')], (d) => d === '2026-12-30').get('a')).toBe(0)
  })
  test('이 줄에 들지 않는 일정은 자리를 받지 않는다', () => {
    expect(lanes(week, [span('a', '2026-12-01', '2026-12-26')], never).size).toBe(0)
  })
  test('날마다 줄 차례로 준다', () => {
    const list = [span('a', '2026-12-27', '2026-12-28'), span('b', '2026-12-28', '2026-12-31'), span('c', '2026-12-29', '2026-12-29')]
    const at = placed(week, list, never)
    expect(at.get('2026-12-29')!.map((x) => [x.span.id, x.lane])).toEqual([['c', 0], ['b', 1]])
    expect(at.get('2027-01-01')).toEqual([])
  })
})
describe('칸에 들어가는 만큼', () => {
  const plain = (n: number) => Array.from({ length: n }, (_, i) => ({ key: `e${i}` }))
  const band = (id: string, lane: number) => ({ key: id, band: { id, lane } })
  test('띠가 없으면 예전과 같다. 넘치면 마지막 줄을 비운다', () => {
    expect(fit(plain(3), 3)).toEqual({ shown: 3, skips: [0, 0, 0], rows: 3 })
    expect(fit(plain(4), 3).shown).toBe(2)
    expect(fit(plain(2), 1).shown).toBe(0)
    expect(fit([], 3)).toEqual({ shown: 0, skips: [], rows: 0 })
  })
  test('윗줄이 비면 그만큼 내려놓고, 비운 줄도 센다', () => {
    expect(fit([band('a', 1), ...plain(1)], 3)).toEqual({ shown: 2, skips: [1, 0], rows: 3 })
    expect(fit([band('a', 1), ...plain(2)], 3)).toEqual({ shown: 1, skips: [1, 0, 0], rows: 4 })
    expect(fit([band('a', 0), band('b', 2)], 4).skips).toEqual([0, 1])
  })
})
describe('이름을 적을 칸', () => {
  const cell = (s: Span, d: string) => ({ key: bandKey(s, d), band: { id: s.id, lane: 0 } })
  const a = span('a', '2026-12-28', '2026-12-31')
  test('첫 칸에 이어진 칸의 수와 함께 적는다', () => {
    expect([...runs(week, (d) => spansOn([a], d).map((s) => cell(s, d)))]).toEqual([['s:a:2026-12-28', 4]])
  })
  test('가운데 칸에서 가려지면 다시 보이는 칸에 또 적는다', () => {
    expect([...runs(week, (d) => (d === '2026-12-29' ? [] : spansOn([a], d).map((s) => cell(s, d))))]).toEqual([['s:a:2026-12-28', 1], ['s:a:2026-12-30', 2]])
  })
})
