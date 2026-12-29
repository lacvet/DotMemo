import { expect, test } from 'vitest'
import { sortDropped } from '../../src/renderer/src/features/settings/import-drop'

test('놓은 것에 문서가 있으면 문서만, 없으면 첫 번째를 데이터로 살펴본다', () => {
  expect(sortDropped(['/a/회의.md', '/a/수량.CSV', '/a/그림.png'])).toEqual({ docs: ['/a/회의.md', '/a/수량.CSV'], data: null, skipped: 1 })
  expect(sortDropped(['C:\\백업\\SNotion_20260408.zip'])).toEqual({ docs: [], data: 'C:\\백업\\SNotion_20260408.zip', skipped: 0 })
  // 이름에 점이 있는 폴더를 문서로 잘못 보지 않는다
  expect(sortDropped(['/data.md/snotion'])).toEqual({ docs: [], data: '/data.md/snotion', skipped: 0 })
  expect(sortDropped([])).toEqual({ docs: [], data: null, skipped: 0 })
})
