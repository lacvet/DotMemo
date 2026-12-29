import { expect, it } from 'vitest'
import { wordsOf } from '../../../src/renderer/src/features/shell/input'

it('검색어에서 조건을 빼고 찾을 말만 넘긴다', () => {
  expect(wordsOf('회의 자료')).toBe('회의 자료')
  expect(wordsOf('프로젝트:"패널 개발" 태그:업무 "정확한 문구" -제외 -"뺄 말" after:2026-01-01')).toBe('정확한 문구')
  expect(wordsOf('http://a.kr -3도')).toBe('http://a.kr -3도')
  expect(wordsOf('태그:업무')).toBe('')
})
