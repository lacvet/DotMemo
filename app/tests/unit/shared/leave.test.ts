import { describe, expect, test } from 'vitest'
import { asGiven, FIRST_START, givenId, isStart, joinLeave, leaveDates, leaveId, leaveYear, readLeave, START_ID, yearOf } from '../../../src/shared/leave'
import type { LeaveRow } from '../../../src/shared/types'

const row = (id: string, leave: LeaveRow): { id: string; name: string; config: { leave: LeaveRow } } => ({ id, name: '연차', config: { leave } })
const day = (date: string, kind = 'day', memo = ''): ReturnType<typeof row> => row(leaveId(date), { date, kind, memo })

describe('3월 1일부터 1년', () => {
  test('2월 말일까지는 앞 해에 든다', () => {
    expect(yearOf('2026-03-01', FIRST_START)).toBe(2026)
    expect(yearOf('2026-02-28', FIRST_START)).toBe(2025)
    expect(yearOf('2026-12-31', '01-01')).toBe(2026)
  })
  test('쓴 것과 쓰기로 한 것을 나누고, 앞뒤 해의 것은 세지 않는다', () => {
    const book = readLeave([day('2026-02-28'), day('2026-03-01'), day('2026-07-10', 'am'), day('2026-12-28', 'quarter'), day('2027-01-04'), day('2027-02-28', 'pm'), day('2027-03-01'), row(givenId(2026), { year: 2026, given: 15 })])
    expect(leaveYear(book, 2026, '2026-12-28')).toMatchObject({ from: '2026-03-01', to: '2027-02-28', used: 1.75, planned: 1.5, given: 15, left: 11.75 })
    expect(leaveYear(book, 2025, '2026-12-28')).toMatchObject({ used: 1, planned: 0, given: null, left: null })
  })
  test('윤년에는 2월 29일까지 센다', () => {
    const y = leaveYear(readLeave([day('2028-02-29')]), 2027, '2028-03-05')
    expect(y).toMatchObject({ to: '2028-02-29', used: 1 })
  })
  test('더 썼으면 남은 개수가 0 아래로 내려간다', () => {
    const book = readLeave([day('2026-03-02'), row(givenId(2026), { year: 2026, given: 0.5 })])
    expect(leaveYear(book, 2026, '2026-04-01').left).toBe(-0.5)
  })
  test('기준일을 바꾸면 해가 다시 나뉜다', () => {
    const book = readLeave([day('2026-02-10'), day('2026-03-10'), row(START_ID, { start: '01-01' })])
    expect(leaveYear(book, 2026, '2026-12-28')).toMatchObject({ from: '2026-01-01', to: '2026-12-31', used: 2 })
  })
})
test('읽을 수 없는 행은 버리고, 모르는 종류는 하루로 센다', () => {
  const book = readLeave([row('x', { date: '2026-02-30' }), row('y', {}), row(START_ID, { start: '02-29' }), row('z', { year: 2026, given: -1 }), day('2026-05-04', 'later')])
  expect(book.days).toEqual([{ id: leaveId('2026-05-04'), date: '2026-05-04', kind: 'day', memo: '' }])
  expect(book.start).toBe('03-01')
  expect(book.given.size).toBe(0)
})
test('기간에서 쉬는 날을 뺀다', () => {
  const weekend = (d: string): boolean => [0, 6].includes(new Date(d).getUTCDay())
  expect(leaveDates('2026-12-24', '2026-12-29', weekend)).toEqual(['2026-12-24', '2026-12-25', '2026-12-28', '2026-12-29'])
  expect(leaveDates('2026-12-29', '2026-12-24', weekend)).toEqual([])
  expect(leaveDates('2026-01-01', '2026-12-31', () => false)).toHaveLength(60)
})
test('받은 개수는 반반차까지 받는다', () => {
  expect([asGiven(15), asGiven(15.6), asGiven(-1), asGiven(Number.NaN), asGiven('15')]).toEqual([15, 15.5, null, null, null])
  expect([isStart('03-01'), isStart('02-29'), isStart('3-1')]).toEqual([true, false, false])
})
test('하루씩 이어진 날만 하나의 띠로 잇는다', () => {
  const j = joinLeave(readLeave([day('2026-12-29', 'day', '여행'), day('2026-12-30', 'day', '여행'), day('2026-12-31'), day('2027-01-04', 'am'), day('2027-01-05')]).days)
  expect(j.get('2026-12-29')).toEqual({ prev: false, next: true, same: false })
  expect(j.get('2026-12-30')).toEqual({ prev: true, next: true, same: true })
  expect(j.get('2026-12-31')).toEqual({ prev: true, next: false, same: false })
  expect(j.has('2027-01-04')).toBe(false)
  expect(j.get('2027-01-05')).toEqual({ prev: false, next: false, same: false })
})
