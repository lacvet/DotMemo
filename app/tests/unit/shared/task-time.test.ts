import { describe, expect, test } from 'vitest'
import { showTitle, titleDate } from '../../../src/shared/day-title'
import { parseQuickTask } from '../../../src/shared/quick-task'
import { repeatRule } from '../../../src/shared/repeat'
import { nextDue } from '../../../src/shared/task-repeat'
import { PUBLIC_DAYS } from '../../../src/shared/workdays'
import { freeMinutes, layoutBlocks, personKey, personLabel, personName, spanLabel, taskParts, withPerson, withTime } from '../../../src/shared/task-time'

const TODAY = '2026-12-23' // 수요일

describe('할 일의 시간', () => {
  test('글 끝의 시간과 반복 규칙을 나눈다', () => {
    expect(taskParts('업체 전화 14:00')).toMatchObject({ name: '업체 전화', person: null, start: 840, end: null, rule: null })
    expect(taskParts('주간 회의 9:30-10:00 (매주 금)')).toMatchObject({ name: '주간 회의', person: null, start: 570, end: 600, rule: '매주 금' })
    expect(taskParts('업체 전화')).toMatchObject({ name: '업체 전화', person: null, start: null, end: null, rule: null })
  })
  test.each(['화면 비율 16:9', '14:00', '회의 15:00-14:00', '회의 25:00', '2:00 회의실 예약'])('시간이 아닌 글은 그대로 둔다: %s', (t) => expect(taskParts(t)).toMatchObject({ name: t, start: null }))
  test('시간을 넣고 바꾸고 빼도 나머지 글자는 같다', () => {
    expect(withTime('업체 전화', 840)).toBe('업체 전화 14:00')
    expect(withTime('업체 전화 14:00', 900, 990)).toBe('업체 전화 15:00-16:30')
    expect(withTime('주간 회의 9:30 (매주 금)', null)).toBe('주간 회의 (매주 금)')
    expect(withTime('주간 회의 (매주 금)', 570)).toBe('주간 회의 09:30 (매주 금)')
  })
  test('시간이 있어도 반복 규칙을 읽는다', () => {
    expect(repeatRule('주간 회의 09:30 (매주 금)')).toBe('매주 금')
    expect(nextDue('주간 회의 09:30 (매주 금)', '2026-12-18', PUBLIC_DAYS, TODAY)).toBe('2026-12-25')
  })
  test('길이와 빈 시간을 센다', () => {
    expect([spanLabel(90), spanLabel(60), spanLabel(20), spanLabel(0)]).toEqual(['1시간 30분', '1시간', '20분', '0분'])
    expect(freeMinutes([{ start: 600, end: 660 }, { start: 630, end: 720 }], 540, 1080)).toBe(60 + 360)
    expect(freeMinutes([{ start: 500, end: 1200 }], 540, 1080)).toBe(0)
    expect(freeMinutes([], 1100, 1080)).toBe(0)
    expect(freeMinutes([{ start: 300, end: 360 }], 540, 1080)).toBe(540)
  })
  test('겹치는 일은 나란히, 떨어진 일은 온 폭으로 둔다', () => {
    const at = (item: string, start: number, end: number): { item: string; start: number; end: number } => ({ item, start, end })
    const got = layoutBlocks([at('c', 660, 720), at('a', 540, 660), at('b', 600, 630), at('d', 700, 760)])
    expect(got.map((b) => [b.item, b.col, b.cols])).toEqual([['a', 0, 2], ['b', 1, 2], ['c', 0, 2], ['d', 1, 2]])
    expect(layoutBlocks([])).toEqual([])
  })
})

describe('할 일을 맡긴 사람', () => {
  test('시간 앞뒤 어디에 적어도 읽는다', () => {
    expect(taskParts('업체 전화 @정서연')).toMatchObject({ name: '업체 전화', person: '정서연', start: null, end: null, rule: null })
    expect(taskParts('업체 전화 @정서연 14:00-15:00 (매주 금)')).toMatchObject({ name: '업체 전화', person: '정서연', start: 840, end: 900, rule: '매주 금' })
    expect(taskParts('업체 전화 14:00 @정서연')).toMatchObject({ name: '업체 전화', person: '정서연', start: 840 })
    expect(taskParts('메일 @kim.lee')).toMatchObject({ name: '메일', person: 'kim.lee' })
  })
  test.each(['@정서연', '메일 a@b.com', '@정서연 에게 전화', '회의 @ 3층', '문의 @2층', '할 일@정서연'])('사람이 아닌 글은 그대로 둔다: %s', (t) => expect(taskParts(t)).toMatchObject({ name: t, person: null }))
  test('사람을 넣고 바꾸고 빼도 나머지는 같다', () => {
    expect(withPerson('업체 전화 14:00 (매주 금)', '정서연')).toBe('업체 전화 @정서연 14:00 (매주 금)')
    expect(withPerson('업체 전화 @정서연 14:00', '박도윤')).toBe('업체 전화 @박도윤 14:00')
    expect(withPerson('업체 전화 @정서연 14:00', null)).toBe('업체 전화 14:00')
    expect(withTime('업체 전화 @정서연 14:00', null)).toBe('업체 전화 @정서연')
    expect(repeatRule('업체 전화 @정서연 (매주 금)')).toBe('매주 금')
  })
  test('이름을 다듬는다', () => {
    expect([personName('@정서연'), personName(' 김 대리 '), personName('kim'), personName(''), personName('@'), personName('3팀'), personName('a,b')]).toEqual(['정서연', '김_대리', 'kim', null, null, null, null])
  })
  test('띄어 쓴 이름은 _로 적고 띄어 보인다. 아이디의 _는 그대로다', () => {
    expect(taskParts('자료 요청 @김_대리 14:00 (매주 금)')).toMatchObject({ name: '자료 요청', person: '김_대리', start: 840, end: null, rule: '매주 금' })
    expect(withPerson('자료 요청 14:00', personName('김  대리'))).toBe('자료 요청 @김_대리 14:00')
    expect(['김_대리', '정서연', 'kim_sj', '개발1팀_김_대리'].map(personLabel)).toEqual(['김 대리', '정서연', 'kim_sj', '개발1팀 김 대리'])
    expect(new Set(['김 대리', '김대리', '김_대리', '@김 대리 '].map(personKey))).toEqual(new Set(['김대리']))
  })
  test.each<[string, string, string | null]>([
    ['내일 14시 업체 전화 @정서연', '업체 전화 @정서연 14:00', '2026-12-24'],
    ['@정서연 내일 업체 전화', '업체 전화 @정서연', '2026-12-24'],
    ['@정서연에게 견적 받기 금요일까지', '견적 받기 @정서연', '2026-12-25'],
    ['업체 전화 @박도윤 14:00', '업체 전화 @박도윤 14:00', null],
    ['@김_대리에게 자료 요청 내일 14시', '자료 요청 @김_대리 14:00', '2026-12-24'],
    ['@정서연', '@정서연', null]
  ])('한 줄로 적기: %s', (input, text, due) => expect(parseQuickTask(input, TODAY)).toEqual({ text, due }))
})

describe('한 줄에서 날짜와 시간을 함께 읽는다', () => {
  test.each<[string, string, string | null]>([
    ['오후 3시 반-5시 도면 검토', '도면 검토 15:30-17:00', null],
    ['내일 9시부터 11시까지 교육', '교육 09:00-11:00', '2026-12-24'],
    ['회의 10시~2시', '회의 10:00-14:00', null],
    ['점검 11시-12시 반', '점검 11:00-12:30', null],
    ['내일 14시 업체 전화', '업체 전화 14:00', '2026-12-24'],
    ['업체 전화 내일 14시', '업체 전화 14:00', '2026-12-24'],
    ['업체 전화 14:00', '업체 전화 14:00', null],
    ['오후 2시 반 업체 전화', '업체 전화 14:30', null],
    ['2시에 업체 전화', '업체 전화 14:00', null],
    ['오전 9시 아침 회의', '아침 회의 09:00', null],
    ['금요일까지 견적서', '견적서', '2026-12-25'],
    ['금요일 10:00-11:30 고객 회의', '고객 회의 10:00-11:30', '2026-12-25'],
    ['매주 금요일 14시 주간 보고', '주간 보고 14:00 (매주 금)', '2026-12-25'],
    ['3시까지 자료 보내기', '자료 보내기 15:00', null],
    ['2시간 교육 듣기', '2시간 교육 듣기', null],
    ['내일 25시 확인', '25시 확인', '2026-12-24'],
    ['14시', '14시', null]
  ])('%s', (input, text, due) => expect(parseQuickTask(input, TODAY)).toEqual({ text, due }))
})

describe('날짜 제목', () => {
  test('날짜뿐인 제목만 바꿔 보인다', () => {
    expect(showTitle('2026년 12월 23일', 2026)).toBe('12월 23일 (수)')
    expect(showTitle('2026-12-23', 2026)).toBe('12월 23일 (수)')
    expect(showTitle('2025년 01월 05일', 2026)).toBe('2025년 1월 5일 (일)')
    expect(showTitle('2026-12-23 주간 회의', 2026)).toBe('2026-12-23 주간 회의')
    expect(showTitle('  ', 2026)).toBe('제목 없음')
    expect(titleDate('2026-02-30')).toBeNull()
    expect(titleDate('2026-12-23 (수)')).toBe('2026-12-23')
  })
})
