import { expect, test } from 'vitest'
import { findNames, plainSnippet } from '../../../src/renderer/src/features/shell/match'
import { same, tr } from '../../../src/shared/i18n'

const LIST = ['오늘', '달력', '할 일', '정한 것', '보고서', '파일', '그래프', '통계', '휴지통', '모든 기록', '즐겨찾기', '보관함', '미분류', '설정'].map((label) => ({ label: same(label) }))
const names = (q: string): string[] => findNames(LIST, q).map((x) => `${tr(x.item.label)}${x.exact ? '!' : ''}`)
test('화면 이름을 그대로 적으면 그 화면, 앞부분이나 초성이면 후보로 준다', () => {
  expect(names('달력')).toEqual(['달력!'])
  expect(names('할일')).toEqual(['할 일!'])
  expect(names('모든기록')).toEqual(['모든 기록!'])
  expect(names('보고')).toEqual(['보고서'])
  expect(names('ㄷㄹ')).toEqual(['달력'])
  expect(names('설정')).toEqual(['설정!'])
})
test('드문드문 맞는 말, 화면 이름이 든 긴 말과 빈 칸은 화면으로 가지 않는다', () => {
  for (const q of ['', ' ', '모록', '달력 만들기', '통계 자료 모으기', '휴가']) expect(names(q)).toEqual([])
})
test('찾은 문장에서 할 일의 날짜 표시를 뗀다. 숫자를 찾았으면 그대로 둔다', () => {
  expect(plainSnippet('자료 요청하기 >2026-11-19 다음 줄 📅 2026-12-24', ['자료'])).toBe('자료 요청하기 다음 줄')
  expect(plainSnippet('값이 a>2026-11-19b이다', ['값'])).toBe('값이 a>2026-11-19b이다')
  expect(plainSnippet('자료 요청하기 >2026-11-19', ['11-19'])).toBe('자료 요청하기 >2026-11-19')
})
