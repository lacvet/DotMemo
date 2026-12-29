/** 다른 나라의 공휴일. 각 나라가 발표한 날과 견준다 */
import { afterEach, describe, expect, it } from 'vitest'
import { holidayLabel, isHoliday } from '../../../src/shared/day-names'
import { countryFor, HOLIDAY_COUNTRIES, holidaysOf, readCountry } from '../../../src/shared/holidays'
import { workDays } from '../../../src/shared/workdays'
import { setTexts } from '../../../src/shared/i18n'

afterEach(() => setTexts('ko'))
const days = (y: number, c: 'jp' | 'cn' | 'vn' | 'us'): string => [...holidaysOf(y, c).keys()].map((d) => d.slice(5)).sort().join(' ')
/** 음력 1월 1일 */
const newYear = (y: number, c: 'cn' | 'vn'): string => [...holidaysOf(y, c)].find(([, n]) => n.split(' · ').includes('음력 설'))![0].slice(5)

describe('일본', () => {
  // 2026년은 5월 3일이 일요일이라 6일을 쉬고, 9월 22일은 두 공휴일 사이라 쉰다
  it('2026', () => expect(days(2026, 'jp')).toBe('01-01 01-12 02-11 02-23 03-20 04-29 05-03 05-04 05-05 05-06 07-20 08-11 09-21 09-22 09-23 10-12 11-03 11-23'))
  it('2027', () => expect(days(2027, 'jp')).toBe('01-01 01-11 02-11 02-23 03-21 03-22 04-29 05-03 05-04 05-05 07-19 08-11 09-20 09-23 10-11 11-03 11-23'))
  it('국민의 휴일', () => expect(holidaysOf(2026, 'jp').get('2026-09-22')).toBe('국민의 휴일'))
})
describe('미국', () => {
  it('2026: 독립기념일이 토요일이라 금요일에 쉰다', () => expect(days(2026, 'us')).toBe('01-01 01-19 02-16 05-25 06-19 07-03 07-04 09-07 10-12 11-11 11-26 12-25'))
  it('2027: 12월 31일은 다음 해 신정의 대체공휴일이다', () => {
    expect(days(2027, 'us')).toBe('01-01 01-18 02-15 05-31 06-18 06-19 07-04 07-05 09-06 10-11 11-11 11-25 12-24 12-25 12-31')
    expect(holidaysOf(2027, 'us').get('2027-12-31')).toBe('대체공휴일(신정)')
  })
})
describe('중국', () => {
  it('2026', () => expect(days(2026, 'cn')).toBe('01-01 02-16 02-17 02-18 02-19 04-05 04-06 05-01 05-02 06-19 09-25 10-01 10-02 10-03'))
  it('춘절', () => expect([2025, 2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035].map((y) => newYear(y, 'cn'))).toEqual([
    '01-29', '02-17', '02-06', '01-26', '02-13', '02-03', '01-23', '02-11', '01-31', '02-19', '02-08'
  ]))
  it('청명', () => expect([2024, 2025, 2026, 2027, 2028].map((y) => [...holidaysOf(y, 'cn')].find(([, n]) => n === '청명절')![0].slice(5))).toEqual(['04-04', '04-04', '04-05', '04-05', '04-04']))
})
describe('베트남', () => {
  it('2026', () => expect(days(2026, 'vn')).toBe('01-01 02-16 02-17 02-18 02-19 02-20 04-26 04-27 04-30 05-01 09-02'))
  it('설은 2027년에 중국과 같고 2030년에 하루 빠르다', () => expect([2027, 2030].map((y) => newYear(y, 'vn'))).toEqual(['02-06', '02-02']))
})
it('영업일은 고른 나라를 따른다', () => {
  const cal = (country: 'kr' | 'jp' | 'none') => workDays({ days: [], worked: [], country })
  expect([cal('kr'), cal('jp'), cal('none')].map((c) => c.isOff('2026-11-03'))).toEqual([false, true, false])
  expect(cal('kr').isOff('2026-10-09')).toBe(true)
  expect(cal('none').isOff('2026-10-09')).toBe(false)
  expect(cal('none').isOff('2026-10-10')).toBe(true)
  expect(workDays({ days: [], worked: ['어린이날'], country: 'jp' }).isOff('2026-05-05')).toBe(false)
})
it('이름은 모두 화면의 언어로 옮길 수 있다', () => {
  for (const c of HOLIDAY_COUNTRIES) for (const y of [2026, 2027, 2028]) for (const n of holidaysOf(y, c).values())
    for (const name of n.split(' · ')) expect(isHoliday(name), `${c} ${name}`).toBe(true)
  expect(holidayLabel('음력 설 연휴')).toBe('음력 설 연휴')
})
it('모르는 값은 한국이고, 새 데이터는 화면의 언어를 따른다', () => {
  expect([undefined, 'xx', 'jp'].map(readCountry)).toEqual(['kr', 'kr', 'jp'])
  expect((['ko', 'ja', 'zh-Hans', 'vi', 'en'] as const).map(countryFor)).toEqual(['kr', 'jp', 'cn', 'vn', 'none'])
})
