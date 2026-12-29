import { expect, it } from 'vitest'
import { columnWidths } from '../../../src/main/services/export/docx-widths'

const sum = (a: number[]): number => a.reduce((x, y) => x + y, 0)
it('짧은 열은 한 줄에 들어갈 만큼 주고 남은 폭은 긴 열이 나눈다', () => {
  const w = columnWidths([40, 4, 7, 7, 7, 40], 8504)
  // ‘끝낸 일’은 반각 일곱 글자다
  for (const x of w.slice(2, 5)) expect(x).toBeGreaterThanOrEqual(7 * 120 + 240)
  expect(w[0]).toBeGreaterThan(w[2]!)
  expect(sum(w)).toBeLessThanOrEqual(8504)
  expect(sum(w)).toBeGreaterThan(8490)
})
it('짧은 열만 있어도 표를 꽉 채우고, 열이 많으면 글자 수로 나눈다', () => {
  expect(columnWidths([10, 10], 8000)).toEqual([4000, 4000])
  const many = columnWidths(Array.from({ length: 12 }, () => 20), 3000)
  expect(many).toEqual(Array.from({ length: 12 }, () => 250))
  expect(columnWidths([0], 3000)).toEqual([3000])
})
it('폭이 조금 모자라면 긴 열부터 줄이고 짧은 열은 지킨다', () => {
  // Project, Status, Finished tasks, Still to do, Overdue, Next due
  const w = columnWidths([40, 6, 14, 11, 7, 40], 8504)
  expect(w[1]).toBeGreaterThanOrEqual(6 * 120 + 240)
  expect(w[4]).toBeGreaterThanOrEqual(7 * 120 + 240)
  expect(sum(w)).toBeLessThanOrEqual(8504)
})
