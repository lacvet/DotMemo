import { describe, expect, test } from 'vitest'
import { addDays, isoWeek, localDate } from '../../../src/shared/text'
import { DEFAULT_RULE, firstMonday, firstsFrom, matchWeek, putFirst, readFirsts, rowMonday, rowStart, weekOf, weekRule, yearsOfFirsts, type WeekBasis, type WeekRule, type WeekStart } from '../../../src/shared/week'

const rule = (basis: WeekBasis, start: WeekStart = 0, firsts: string[] = []): WeekRule => ({ basis, start, firsts })
const at = (date: string, r: WeekRule, row?: WeekStart): string => { const w = weekOf(date, r, row); return `${w.year}-${w.week}` }
const days = function* (from: string, to: string): Generator<string> { for (let d = from; d <= to; d = addDays(d, 1)) yield d }
/** 1월 1일의 요일 일곱 가지: 월 2024, 화 2030, 수 2025, 목 2026, 금 2027, 토 2028, 일 2034 */
const NEW_YEARS = ['2024', '2030', '2025', '2026', '2027', '2028', '2034']

describe('ISO', () => {
  test('월요일에 시작하는 줄에서는 2000~2060년 모두 템플릿이 쓰던 isoWeek와 같다', () => {
    const wrong: string[] = []
    for (const d of days('2000-01-01', '2060-12-31')) {
      const [y, m, day] = d.split('-').map(Number)
      if (weekOf(d, DEFAULT_RULE, 1).week !== isoWeek(new Date(y!, m! - 1, day!))) wrong.push(d)
    }
    expect(wrong).toEqual([])
  })
  test('2026년은 53주까지 있고, 해는 주차가 속한 해다', () => {
    expect(at('2026-12-28', DEFAULT_RULE)).toBe('2026-53')
    expect(at('2027-01-01', DEFAULT_RULE)).toBe('2026-53')
    expect(at('2027-01-04', DEFAULT_RULE)).toBe('2027-1')
    expect(at('2025-12-29', DEFAULT_RULE)).toBe('2026-1')
  })
  test('달력을 일요일에 시작해도 ISO의 숫자는 바뀌지 않는다', () => {
    for (const d of days('2026-01-01', '2028-12-31')) if (new Date(`${d}T12:00`).getDay()) expect(at(d, rule('iso', 0))).toBe(at(d, rule('iso', 1)))
  })
})

test('보기로 든 값: 2027-01-04(월)', () => {
  expect(at('2027-01-04', rule('iso', 1))).toBe('2027-1')
  expect(at('2027-01-04', rule('jan1', 1))).toBe('2027-2')
  expect(at('2027-01-04', rule('jan1', 0))).toBe('2027-2')
  expect(at('2027-01-04', rule('full', 1))).toBe('2027-1')
})

describe('1월 1일의 요일 일곱 가지', () => {
  test('요일이 하나씩 다르다', () => expect(NEW_YEARS.map((y) => new Date(`${y}-01-01T12:00`).getDay())).toEqual([1, 2, 3, 4, 5, 6, 0]))
  // 1주차 줄의 월요일. 월, 화, 수, 목, 금, 토, 일 순서
  test.each([
    ['iso', 1, ['01-01', '12-31', '12-30', '12-29', '01-04', '01-03', '01-02']],
    ['jan1', 1, ['01-01', '12-31', '12-30', '12-29', '12-28', '12-27', '12-26']],
    ['jan1', 0, ['01-01', '12-31', '12-30', '12-29', '12-28', '12-27', '01-02']],
    ['full', 1, ['01-01', '01-07', '01-06', '01-05', '01-04', '01-03', '01-02']],
    ['full', 0, ['01-08', '01-07', '01-06', '01-05', '01-04', '01-03', '01-02']]
  ] as const)('%s, 시작 %i', (basis, start, want) => {
    expect(NEW_YEARS.map((y) => firstMonday(Number(y), rule(basis, start)).date.slice(5))).toEqual(want)
  })
  test('1월 1일이 든 주는 그해 1주차고, 꽉 찬 주 기준의 1주차에는 지난해가 없다', () => {
    for (const y of NEW_YEARS) for (const start of [0, 1] as const) {
      expect(at(`${y}-01-01`, rule('jan1', start))).toBe(`${y}-1`)
      const full = weekOf(firstMonday(Number(y), rule('full', start)).date, rule('full', start))
      expect(full.start >= `${y}-01-01`).toBe(true)
      expect(addDays(full.start, -7) < `${y}-01-01`).toBe(true)
    }
  })
})

test('일요일에 시작하는 화면과 월요일에 시작하는 화면이 같은 평일에 같은 숫자를 보인다', () => {
  const company = rule('company', 0, ['2025-12-22', '2027-01-11'])
  for (const r of [rule('iso'), rule('jan1', 0), rule('jan1', 1), rule('full', 0), rule('full', 1), company])
    for (const d of days('2023-12-20', '2035-01-10')) {
      const day = new Date(`${d}T12:00`).getDay()
      if (day && at(d, r, 0) !== at(d, r, 1)) throw new Error(`${d} ${JSON.stringify(r)}`)
    }
})
test('주차는 한 주에 하나씩 늘고, 새해에만 1로 돌아간다. 한 해는 52주나 53주다', () => {
  for (const r of [rule('iso'), rule('jan1', 0), rule('jan1', 1), rule('full', 0), rule('full', 1), rule('company', 1, ['2026-01-12'])]) {
    let last = weekOf('2020-06-01', r)
    for (let d = '2020-06-08'; d < '2041'; d = addDays(d, 7)) {
      const w = weekOf(d, r)
      if (w.year === last.year) expect(w.week).toBe(last.week + 1)
      else { expect([w.week, w.year]).toEqual([1, last.year + 1]); expect([52, 53]).toContain(last.week) }
      last = w
    }
  }
})
test('줄의 첫날과 끝날', () => {
  expect(weekOf('2026-12-23', rule('iso', 0))).toMatchObject({ start: '2026-12-20', end: '2026-12-26', week: 52 })
  expect(weekOf('2026-12-23', rule('iso', 0), 1)).toMatchObject({ start: '2026-12-21', end: '2026-12-27', week: 52 })
  expect([rowStart('2026-12-20', 0), rowStart('2026-12-20', 1)]).toEqual(['2026-12-20', '2026-12-14'])
  expect([rowMonday('2026-12-20', 0), rowMonday('2026-12-20', 1)]).toEqual(['2026-12-21', '2026-12-14'])
})

describe('회사 기준', () => {
  const today = '2026-12-23'
  test('어느 숫자를 적어도 그 주가 그 숫자가 된다', () => {
    for (const date of [today, '2026-01-01', '2026-01-05', '2026-06-30', '2026-12-31', '2027-01-04'])
      for (const start of [0, 1] as const) for (let n = 1; n <= 54; n++) {
        const firsts = matchWeek(date, n, rule('company', start, ['2025-12-29']))
        expect(weekOf(date, rule('company', start, firsts)), `${date} ${n}`).toMatchObject({ week: n, guess: false })
      }
  })
  test('53주차라고 적으면 다음 해는 그다음 주에 시작한다', () => {
    expect(matchWeek(today, 53, rule('company', 0, ['2025-12-29']))).toEqual(['2025-12-22', '2026-12-28'])
  })
  test('잘못 적은 1을 52로 다시 고치면 앞서 만든 시작일이 남지 않는다', () => {
    const wrong = matchWeek(today, 1, rule('company', 0, ['2025-12-29']))
    expect(wrong).toEqual(['2025-12-29', '2026-12-21'])
    expect(matchWeek(today, 52, rule('company', 0, wrong))).toEqual(['2025-12-29'])
  })
  test('뒤 해에 적어 둔 시작일은 건드리지 않는다', () => {
    expect(matchWeek(today, 51, rule('company', 0, ['2025-12-29', '2027-01-04']))).toEqual(['2026-01-05', '2027-01-04'])
  })
  test('쓰던 기준에서 바꾸면 이번 해의 숫자가 그대로 이어진다', () => {
    for (const r of [rule('iso'), rule('jan1', 0), rule('full', 1)]) {
      const own = rule('company', r.start, firstsFrom(today, r))
      expect(at(today, own)).toBe(at(today, r))
      expect(at('2026-03-04', own)).toBe(at('2026-03-04', r))
    }
  })
  test('어느 날에 바꾸어도 그날의 숫자가 이어진다. 53주차도 1주차로 넘어가지 않는다', () => {
    const wrong: string[] = []
    for (const basis of ['iso', 'jan1', 'full'] as const) {
      for (const start of [0, 1] as const) {
        const r = rule(basis, start)
        for (const d of days('2024-01-01', '2034-12-31')) {
          const own = rule('company', start, firstsFrom(d, r))
          if (weekOf(d, own).week !== weekOf(d, r).week) wrong.push(`${basis} ${start} ${d}`)
        }
      }
    }
    expect(wrong).toEqual([])
    const own = rule('company', 0, firstsFrom('2026-12-28', rule('iso')))
    expect([at('2026-12-28', own), at('2027-01-04', own)]).toEqual(['2026-53', '2027-1'])
  })
  test('적지 않은 해는 가장 가까운 앞 해와 월일이 가장 가까운 주로 짐작한다', () => {
    const r = rule('company', 1, ['2026-01-12', '2029-01-01'])
    // 2027-01-12는 화요일이라 가장 가까운 월요일은 11일이다
    expect(firstMonday(2027, r)).toEqual({ date: '2027-01-11', guess: true })
    expect(firstMonday(2028, r)).toEqual({ date: '2028-01-10', guess: true })
    expect(firstMonday(2029, r)).toEqual({ date: '2029-01-01', guess: false })
    expect(firstMonday(2030, r)).toEqual({ date: '2029-12-31', guess: true })
    // 앞 해가 없으면 뒤 해를 따른다
    expect(firstMonday(2025, r)).toEqual({ date: '2025-01-13', guess: true })
    expect(weekOf('2027-01-11', r)).toMatchObject({ year: 2027, week: 1, guess: true })
  })
  test('월일로 정한 짐작은 해가 지나도 밀리지 않는다', () => {
    const r = rule('company', 1, ['2026-01-12'])
    for (let y = 1990; y < 2080; y++) {
      const [m, d] = firstMonday(y, r).date.slice(5).split('-').map(Number)
      expect(m).toBe(1)
      expect(Math.abs(d! - 12)).toBeLessThanOrEqual(3)
    }
  })
  test('시작일이 드는 해: 가장 가까운 1월 1일의 해', () => {
    expect(['2025-12-29', '2026-01-05', '2026-03-30', '2026-12-21'].map((x) => yearsOfFirsts([x])[0]!.year)).toEqual([2026, 2026, 2026, 2027])
  })
  test('7월에 한 해를 시작하는 회사에서도 해를 건너뛰지 않는다', () => {
    expect(yearsOfFirsts(['2025-06-30', '2026-07-06', '2027-07-05']).map((x) => x.year)).toEqual([2025, 2026, 2027])
    const r = rule('company', 1, ['2025-06-30', '2026-07-06'])
    expect([at('2026-06-29', r), at('2026-07-06', r), at('2027-07-05', r)]).toEqual(['2025-53', '2026-1', '2027-1'])
  })
  test('같은 해에 다시 적으면 바꾸고, 차례대로 둔다', () => {
    expect(putFirst(['2025-12-29', '2027-01-04'], '2026-01-05')).toEqual(['2026-01-05', '2027-01-04'])
    expect(putFirst(['2027-01-04'], '2025-12-29')).toEqual(['2025-12-29', '2027-01-04'])
  })
})

test('설정에서 읽는다. 비었거나 모르는 값이면 지금까지의 모양이다', () => {
  expect(weekRule({})).toEqual(DEFAULT_RULE)
  expect(weekRule({ v5_week_basis: '?', v5_week_start: '?', v5_week_firsts: 'x,2026-02-31,' })).toEqual(DEFAULT_RULE)
  expect(weekRule({ v5_week_basis: 'company', v5_week_start: 'monday', v5_week_firsts: '2027-01-04,2025-12-29,2025-12-31' })).toEqual({ basis: 'company', start: 1, firsts: ['2025-12-29', '2027-01-04'] })
  expect(readFirsts('2025-12-29')).toEqual(['2025-12-29'])
  // 시작일을 하나도 적지 않은 회사 기준은 ISO처럼 세고 짐작이라고 알린다
  expect(weekOf('2026-12-23', weekRule({ v5_week_basis: 'company' }))).toMatchObject({ week: 52, guess: true })
  expect(localDate(new Date(2026, 0, 1))).toBe('2026-01-01')
})
