// @vitest-environment happy-dom
import { expect, test, vi } from 'vitest'

vi.hoisted(() => { (globalThis as unknown as { snotion: unknown }).snotion = { platform: 'darwin', on: () => () => {} } })
import { headOf } from '../../../src/renderer/src/features/editor/LinkPreview'

test('미리 보기는 앞부분만, 줄 가운데에서 자르지 않고 그린다', () => {
  expect(headOf('  짧은 글\n')).toBe('짧은 글')
  expect(headOf('첫 줄\n둘째 줄\n셋째 줄', 7)).toBe('첫 줄')
  expect(headOf('첫 줄\n둘째 줄\n셋째 줄', 8)).toBe('첫 줄\n둘째 줄')
  expect(headOf('가'.repeat(20), 8)).toBe('가'.repeat(8))
})
