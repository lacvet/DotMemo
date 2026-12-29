import { describe, expect, test } from 'vitest'
import { SHIFTS, type Shift } from '../../../src/shared/repeat'
import { putDone, readDone } from '../../../src/shared/task-done'
import { firstDue, nextDue, repeatLabel } from '../../../src/shared/task-repeat'
import { taskParts, withPerson, withShift, withTime } from '../../../src/shared/task-time'
import type { DayOffRow } from '../../../src/shared/types'
import { holidayGroups, holidayKey, PUBLIC_DAYS, readDaysOff, workDays } from '../../../src/shared/workdays'

const row = (name: string, dayOff: DayOffRow) => ({ id: `x:${name}`, name, config: { dayOff } })
const cal = (...rows: ReturnType<typeof row>[]) => workDays(readDaysOff(rows))

describe('영업일 달력', () => {
  test('토·일과 공휴일을 쉬고, 이름은 공휴일에만 있다', () => {
    expect(['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-28'].map(PUBLIC_DAYS.isOff)).toEqual([false, true, true, false])
    expect(PUBLIC_DAYS.markOf('2026-12-25')).toEqual({ name: '성탄절', off: true, company: false })
    expect(PUBLIC_DAYS.markOf('2026-12-26')).toBeNull()
    expect([PUBLIC_DAYS.toWork('2027-02-08', -1), PUBLIC_DAYS.toWork('2027-02-08', 1), PUBLIC_DAYS.toWork('2027-02-10', 1)]).toEqual(['2027-02-05', '2027-02-10', '2027-02-10'])
  })
  test('하루, 기간, 해마다 쉬는 날', () => {
    const c = cal(row('선거일', { from: '2027-03-03' }), row('여름휴가', { from: '2027-08-02', to: '2027-08-06' }), row('창립기념일', { from: '2026-04-15', yearly: true }))
    expect(c.markOf('2027-03-03')).toEqual({ name: '선거일', off: true, company: true })
    expect(['2027-08-01', '2027-08-02', '2027-08-06', '2027-08-07'].map((d) => c.markOf(d)?.name)).toEqual([undefined, '여름휴가', '여름휴가', undefined])
    expect(['2025-04-15', '2026-04-15', '2031-04-15'].map((d) => !!c.markOf(d))).toEqual([false, true, true])
    expect(c.markOf('2028-03-03')).toBeNull()
  })
  test('공휴일과 겹치면 이름을 함께 적고, 해를 넘기는 기간도 센다', () => {
    const c = cal(row('겨울휴가', { from: '2026-12-28', to: '2027-01-04', yearly: true }), row('성탄절', { from: '2026-12-25' }))
    expect(c.markOf('2027-01-01')).toEqual({ name: '신정 · 겨울휴가', off: true, company: true })
    expect(c.markOf('2028-01-04')?.name).toBe('겨울휴가')
    expect(c.markOf('2026-12-25')?.name).toBe('성탄절')
    expect(c.toWork('2026-12-31', 1)).toBe('2027-01-05')
  })
  test('일하는 공휴일은 이름만 남고, 대체공휴일도 함께 일한다', () => {
    const c = cal(row('노동절', { work: true }))
    // 2027년 5월 1일은 토요일이라 3일이 대체공휴일이다
    expect(c.markOf('2027-05-03')).toEqual({ name: '대체공휴일(노동절)', off: false, company: false })
    expect([c.isOff('2026-05-01'), c.isOff('2027-05-01'), c.isOff('2027-05-03')]).toEqual([false, true, false])
    expect(c.isOff('2026-05-05')).toBe(true)
  })
  test('같은 날에 겹친 공휴일은 하나만 일해도 쉰다', () => {
    // 2025년 5월 5일: 어린이날과 부처님오신날
    const c = cal(row('어린이날', { work: true }))
    expect(c.markOf('2025-05-05')).toEqual({ name: '부처님오신날', off: true, company: false })
  })
  test('일하는 공휴일이라도 회사가 따로 쉬기로 하면 쉰다', () => {
    const c = cal(row('노동절', { work: true }), row('창립기념일', { from: '2026-05-01' }))
    expect(c.markOf('2026-05-01')).toEqual({ name: '창립기념일', off: true, company: true })
  })
  test('읽을 수 없는 행은 버리고, 2월 29일은 28일에 둔다', () => {
    expect(readDaysOff([row('a', { from: '2027-02-30' }), row('b', {}), row('c', { from: '2027-13-01' }), { id: 'd', name: 'd', config: {} }]).days).toEqual([])
    expect(readDaysOff([row('', { from: '2027-03-02', to: '2027-03-01' })]).days).toEqual([{ id: 'x:', from: '2027-03-02', to: '2027-03-02', name: '쉬는 날', yearly: false }])
    expect(readDaysOff([row('길다', { from: '2027-03-02', to: '2029-03-01' })]).days[0]!.to).toBe('2027-03-02')
    const c = cal(row('윤날', { from: '2028-02-29', yearly: true }))
    expect(['2029-02-28', '2032-02-29', '2032-02-28'].map((d) => !!c.markOf(d))).toEqual([true, true, false])
  })
  test('공휴일을 이름으로 묶는다', () => {
    expect(['설날 연휴', '대체공휴일(설날)', '설날', '노동절'].map(holidayKey)).toEqual(['설날', '설날', '설날', '노동절'])
    const g = holidayGroups(2027, 'kr')
    expect(g.find((x) => x.key === '설날')!.dates).toEqual(['2027-02-06', '2027-02-07', '2027-02-08', '2027-02-09'])
    expect(g.find((x) => x.key === '노동절')!.dates).toEqual(['2027-05-01', '2027-05-03'])
  })
})

const T = (rule: string, shift: Shift): string => `보고 (${SHIFTS[shift]}) (${rule})`
describe('쉬는 날을 보는 반복', () => {
  test.each<[string, Shift, string | null, string, string]>([
    // 맡은 일에 적힌 두 보기: 성탄절과 설날 연휴
    ['평일마다', 'skip', '2026-12-24', '2026-12-24', '2026-12-28'],
    ['평일마다', 'skip', '2027-02-05', '2027-02-05', '2027-02-10'],
    ['매달 1일', 'after', '2026-12-01', '2026-12-01', '2027-01-04'],
    ['매달 1일', 'after', '2027-02-01', '2027-02-01', '2027-03-02'],
    ['매달 말일', 'before', '2026-12-31', '2026-12-31', '2027-01-29'],
    ['매달 말일', 'before', '2027-01-29', '2027-01-29', '2027-02-26'],
    ['매달 25일', 'before', '2026-11-25', '2026-11-25', '2026-12-24'],
    ['매달 25일', 'after', '2026-11-25', '2026-11-25', '2026-12-28'],
    ['매달 25일', 'skip', '2026-11-25', '2026-11-25', '2027-01-25'],
    ['매주 금', 'before', '2026-12-18', '2026-12-18', '2026-12-24'],
    ['매주 금', 'skip', '2026-12-18', '2026-12-18', '2027-01-08'],
    ['매주 월·금', 'after', '2026-12-21', '2026-12-21', '2026-12-28'],
    // 늦게 끝내면 밀린 만큼 건너뛴다
    ['매달 말일', 'before', '2026-10-30', '2026-12-22', '2026-12-31'],
    // 미리 끝내도 같은 달에 두 번 잡지 않는다
    ['매달 1일', 'after', '2027-03-02', '2027-02-26', '2027-04-01'],
    ['매달 25일', 'before', '2026-12-24', '2026-12-22', '2027-01-25'],
    // 5.20까지의 버전이 쉬는 날 그대로 적은 기한
    ['매달 말일', 'before', '2027-01-31', '2027-01-29', '2027-02-26'],
    ['매달 1일', 'after', '2027-05-01', '2027-04-30', '2027-06-01'],
    ['평일마다', 'skip', '2026-12-25', '2026-12-24', '2026-12-28'],
    // 정한 날이 아닌 쉬는 날은 사람이 미룬 날이다. 가까운 다음 번을 건너뛰지 않는다
    ['매주 월', 'after', '2026-12-26', '2026-12-26', '2026-12-28'],
    ['매주 월', 'after', '2026-12-25', '2026-12-25', '2026-12-28'],
    ['매달 말일', 'before', null, '2026-12-22', '2026-12-31']
  ])('%s, %s: %s를 %s에 끝내면 %s', (rule, shift, due, today, next) => expect(nextDue(T(rule, shift), due, PUBLIC_DAYS, today)).toBe(next))

  test('옮긴 날짜가 쌓이지 않는다: 매달 25일을 두 해 동안 이어 끝낸다', () => {
    let due = '2026-01-23'
    const all: string[] = []
    for (let i = 0; i < 24; i++) all.push((due = nextDue(T('매달 25일', 'before'), due, PUBLIC_DAYS, due)!))
    expect(all.map((d) => d.slice(0, 7))).toEqual(Array.from({ length: 24 }, (_, i) => new Date(Date.UTC(2026, 1 + i, 1)).toISOString().slice(0, 7)))
    for (const d of all) expect(PUBLIC_DAYS.isOff(d), d).toBe(false)
    for (const d of all) expect(Number(d.slice(8))).toBeLessThanOrEqual(25)
  })
  test('회사 쉬는 날도 함께 본다', () => {
    const c = cal(row('종무', { from: '2026-12-28', to: '2026-12-31' }))
    expect(nextDue(T('매달 말일', 'before'), '2026-11-30', c, '2026-11-30')).toBe('2026-12-24')
    expect(nextDue(T('평일마다', 'skip'), '2026-12-24', c, '2026-12-24')).toBe('2027-01-04')
  })
  test('첫 날짜는 오늘보다 앞이 될 수 없다', () => {
    // 2027년 1월 31일은 일요일이라 29일로 옮긴다. 30일에 만들면 다음 달부터다
    expect(['2027-01-29', '2027-01-30'].map((d) => firstDue('매달 말일', 'before', PUBLIC_DAYS, d))).toEqual(['2027-01-29', '2027-02-26'])
    expect(firstDue('매달 1일', 'after', PUBLIC_DAYS, '2027-01-02')).toBe('2027-01-04')
    expect(firstDue('평일마다', 'skip', PUBLIC_DAYS, '2026-12-25')).toBe('2026-12-28')
  })
  test('쉬는 날뿐이어도 멈추지 않는다', () => {
    const all = workDays({ days: Array.from({ length: 80 }, (_, i) => ({ id: String(i), from: new Date(Date.UTC(2026, 0, 1 + i * 60)).toISOString().slice(0, 10), to: new Date(Date.UTC(2026, 0, 60 + i * 60)).toISOString().slice(0, 10), name: '휴업', yearly: false })), worked: [], country: 'kr' })
    expect(nextDue(T('매주 금', 'skip'), '2026-12-18', all, '2026-12-18')).toBe('2026-12-25')
    expect(nextDue(T('매달 말일', 'before'), '2027-12-31', all, '2027-12-31')).toBe('2028-01-31')
  })
  test('이미 적어 둔 평일마다의 뜻은 그대로다', () => {
    expect(nextDue('보고 (평일마다)', '2026-12-24', PUBLIC_DAYS, '2026-12-24')).toBe('2026-12-25')
    expect(nextDue('보고 (매달 말일)', '2026-12-31', PUBLIC_DAYS, '2026-12-31')).toBe('2027-01-31')
  })
})

describe('본문에 적는 모양', () => {
  const text = '월 마감 보고 (쉬는 날이면 이전 영업일) @정서연 14:00 (매달 말일)'
  test('표시는 이름에서 빼고 나머지를 읽는다', () => {
    expect(taskParts(text)).toEqual({ name: '월 마감 보고', head: '월 마감 보고 (쉬는 날이면 이전 영업일)', shift: 'before', person: '정서연', start: 840, end: null, rule: '매달 말일' })
  })
  test('사람, 시간, 끝낸 날을 고쳐도 표시가 남는다', () => {
    expect(withTime(text, 600, 660)).toBe('월 마감 보고 (쉬는 날이면 이전 영업일) @정서연 10:00-11:00 (매달 말일)')
    expect(withPerson(text, null)).toBe('월 마감 보고 (쉬는 날이면 이전 영업일) 14:00 (매달 말일)')
    const done = putDone(text, '2026-12-31')
    expect(done).toBe('월 마감 보고 (쉬는 날이면 이전 영업일) ✅ 2026-12-31 @정서연 14:00 (매달 말일)')
    expect(readDone(done)).toEqual({ text, on: '2026-12-31' })
    expect([withShift(text, null), withShift('보고 (매주 금)', 'skip')]).toEqual(['월 마감 보고 @정서연 14:00 (매달 말일)', '보고 (쉬는 날 빼고) (매주 금)'])
  })
  test('날짜가 정해지지 않은 규칙과 규칙이 없는 글에서는 그냥 글자다', () => {
    for (const t of ['보고 (쉬는 날 빼고) (2주마다)', '보고 (쉬는 날 빼고) (매년)', '보고 (쉬는 날 빼고) (매주)', '보고 (쉬는 날 빼고)', '(쉬는 날 빼고) (평일마다)']) expect(taskParts(t).shift, t).toBeNull()
  })
  test('화면에 보일 이름', () => {
    const l = (rule: string, shift: Shift | null) => repeatLabel({ rule, shift })
    expect([l('평일마다', 'skip'), l('매일', 'skip'), l('매월 1일', 'after'), l('매달 말일', 'before'), l('매달 25일', 'before'), l('매주 금', null), repeatLabel({ rule: null, shift: null })])
      .toEqual(['영업일마다', '영업일마다', '매달 첫 영업일', '매달 마지막 영업일', '매달 25일, 쉬는 날이면 이전 영업일', '매주 금', ''])
  })
})
