import { expect, test } from 'vitest'
import { holidayOf, holidaysOf } from '../../../src/shared/holidays'

const list = (y: number, word: string): string[] => [...holidaysOf(y)].filter(([, n]) => n.includes(word)).map(([d]) => d.slice(5)).sort()

test('음력 명절을 양력으로 바꾼다', () => {
  expect([2024, 2025, 2026, 2027, 2028].map((y) => [...holidaysOf(y)].find(([, n]) => n.split(' · ').includes('설날'))![0])).toEqual(['2024-02-10', '2025-01-29', '2026-02-17', '2027-02-07', '2028-01-27'])
  expect([2024, 2025, 2026, 2027, 2028].map((y) => [...holidaysOf(y)].find(([, n]) => n.split(' · ').includes('추석'))![0])).toEqual(['2024-09-17', '2025-10-06', '2026-09-25', '2027-09-15', '2028-10-03'])
})
test('실제로 쉬었던 대체공휴일과 같다', () => {
  expect(list(2023, '대체')).toEqual(['01-24', '05-29'])
  expect(list(2024, '대체')).toEqual(['02-12', '05-06'])
  expect(list(2025, '대체')).toEqual(['03-03', '05-06', '10-08'])
})
test('2027년은 우주항공청이 발표한 숫자와 같다: 공휴일 72일, 토요일과 겹치는 날 5일', () => {
  const days = new Set([...holidaysOf(2027).keys()])
  expect([...days].filter((d) => new Date(d).getUTCDay() === 6)).toHaveLength(5)
  for (let t = Date.UTC(2027, 0, 1); t < Date.UTC(2028, 0, 1); t += 864e5) if (new Date(t).getUTCDay() === 0) days.add(new Date(t).toISOString().slice(0, 10))
  expect(days.size).toBe(72)
  expect(holidayOf('2027-05-03')).toBe('대체공휴일(노동절)')
})
test('노동절과 제헌절은 2026년부터 공휴일이다', () => {
  expect(holidayOf('2025-05-01')).toBeUndefined()
  expect(holidayOf('2026-05-01')).toBe('노동절')
  expect(holidayOf('2026-07-17')).toBe('제헌절')
})
test('추석과 개천절이 겹치면 하루를 더 쉰다', () => expect(list(2028, '대체')).toEqual(['10-05']))
