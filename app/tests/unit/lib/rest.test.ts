import { expect, test } from 'vitest'
import { firstRows } from '../../../src/renderer/src/lib/rest'

test('앞의 묶음부터 채우고, 남은 자리가 없는 묶음은 비워 둔다', () => {
  expect(firstRows([10, 50, 5], 40)).toEqual([10, 30, 0])
  expect(firstRows([3, 4], 40)).toEqual([3, 4])
  expect(firstRows([], 40)).toEqual([])
})
