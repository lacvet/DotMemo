import { expect, test } from 'vitest'
import { dueRows, share } from '../../../src/renderer/src/features/views/model/band'

const t = (dueDate: string | null, isDone = false) => ({ dueDate, isDone })
const days = (list: (string | null)[]): (string | null)[] => dueRows(list.map((d) => t(d)), '2026-12-25').map((x) => x.dueDate)
test('지난 일을 앞에 놓고 가까운 일을 뒤에 놓는다', () => {
  expect(days(['2026-12-28', '2026-12-20', '2026-12-25'])).toEqual(['2026-12-20', '2026-12-25', '2026-12-28'])
  expect(days(['2026-12-28', null, '2026-12-26', '2027-01-02', '2026-12-30'])).toEqual(['2026-12-26', '2026-12-28', '2026-12-30'])
})
test('지난 일이 많아도 다음 마감 한 줄은 남긴다', () => {
  expect(days(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-29'])).toEqual(['2026-12-01', '2026-12-02', '2026-12-29'])
  expect(days(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'])).toEqual(['2026-12-01', '2026-12-02', '2026-12-03'])
  expect(days([])).toEqual([])
})
test('끝낸 만큼은 남은 일과 더해 센다', () => {
  expect(share([{ taskDone: 2 }, { taskDone: 0 }, { taskDone: 3 }], 5)).toEqual({ done: 5, total: 10 })
  expect(share([], 0)).toEqual({ done: 0, total: 0 })
})
