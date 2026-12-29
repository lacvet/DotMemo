/**
 * 대한민국 공휴일. 인터넷 없이 계산한다.
 * 음력 명절은 Chromium에 들어 있는 한국 음력(dangi)으로 구한다. 선거일과 임시공휴일은 미리 알 수 없어 넣지 않는다.
 */
import { type Abroad, abroadOf } from './holidays-abroad'
import type { Lang } from './i18n/langs'
import { addDays } from './text'

/** 어느 나라의 공휴일을 쉬는지(설정 v5_holiday_country). none이면 회사 쉬는 날만 쉰다 */
export type HolidayCountry = 'kr' | Abroad | 'none'
export const HOLIDAY_COUNTRIES: readonly HolidayCountry[] = ['kr', 'jp', 'cn', 'vn', 'us', 'none']
export const readCountry = (x: unknown): HolidayCountry => HOLIDAY_COUNTRIES.find((c) => c === x) ?? 'kr'
/** 새로 시작할 때의 나라. 영어는 쓰는 나라가 많아 정하지 않는다 */
export const countryFor = (lang: Lang): HolidayCountry => ({ ko: 'kr', ja: 'jp', 'zh-Hans': 'cn', vi: 'vn', en: 'none' } as const)[lang]

const ymd = (y: number, m: number, d: number): string => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
const dow = (d: string): number => new Date(`${d}T00:00:00Z`).getUTCDay()

/** 월, 일, 이름, 공휴일이 된 해, 대체공휴일을 적용한 해(0 = 없음) */
const SOLAR: [number, number, string, number, number][] = [
  [1, 1, '신정', 0, 0], [3, 1, '삼일절', 0, 2022], [5, 1, '노동절', 2026, 2026], [5, 5, '어린이날', 0, 2014], [6, 6, '현충일', 0, 0], [7, 17, '제헌절', 2026, 2026],
  [8, 15, '광복절', 0, 2021], [10, 3, '개천절', 0, 2021], [10, 9, '한글날', 2013, 2021], [12, 25, '성탄절', 0, 2023]
]
const LUNAR = [{ key: '1/1', name: '설날', days: 3, from: [1, 20], since: 2014 }, { key: '4/8', name: '부처님오신날', days: 1, from: [4, 27], since: 2023 }, { key: '8/15', name: '추석', days: 3, from: [9, 6], since: 2014 }] as const
let made: Intl.DateTimeFormat | undefined
/** 만드는 데 7ms가 걸려 처음 셀 때 만든다. 켤 때 이 파일을 읽는 주 프로세스가 기다리지 않는다 */
const lunar = (): Intl.DateTimeFormat => (made ??= new Intl.DateTimeFormat('en-u-ca-dangi', { month: 'numeric', day: 'numeric', timeZone: 'UTC' }))
function lunarDate(year: number, key: string, [m, d]: readonly [number, number]): string | null {
  const f = lunar()
  // 한국 음력이 없는 환경에서는 음력 명절을 넣지 않는다
  if (f.resolvedOptions().calendar !== 'dangi') return null
  // 음력 날짜는 해마다 정해진 33일 안에서 움직인다
  for (let i = 0; i < 34; i++) {
    const t = Date.UTC(year, m - 1, d + i)
    if (f.format(t) === key) return new Date(t).toISOString().slice(0, 10)
  }
  return null
}

const cache = new Map<string, ReadonlyMap<string, string>>()
/** 날짜 → 이름 */
export function holidaysOf(year: number, country: HolidayCountry = 'kr'): ReadonlyMap<string, string> {
  const key = `${country} ${year}`
  let out = cache.get(key)
  if (!out) {
    const names = country === 'kr' ? koreaOf(year) : country === 'none' ? new Map<string, string[]>() : abroadOf(year, country)
    cache.set(key, (out = new Map([...names].map(([d, n]) => [d, n.join(' · ')]))))
  }
  return out
}
function koreaOf(year: number): Map<string, string[]> {
  const names = new Map<string, string[]>()
  const subs: { date: string; name: string; weekend: readonly number[] }[] = []
  const add = (date: string, name: string): void => void names.set(date, [...(names.get(date) ?? []), name])
  for (const [m, d, name, since, sub] of SOLAR) {
    if (year < since) continue
    add(ymd(year, m, d), name)
    if (sub && year >= sub) subs.push({ date: ymd(year, m, d), name, weekend: [0, 6] })
  }
  for (const l of LUNAR) {
    const day = lunarDate(year, l.key, l.from)
    if (!day) continue
    for (let i = 0; i < l.days; i++) {
      const date = l.days === 3 ? addDays(day, i - 1) : day
      add(date, l.days === 3 && i !== 1 ? `${l.name} 연휴` : l.name)
      // 설날과 추석 연휴는 토요일과 겹쳐도 대체공휴일이 없다
      if (year >= l.since) subs.push({ date, name: l.name, weekend: l.days === 3 ? [0] : [0, 6] })
    }
  }
  const seen = new Set<string>()
  for (const s of subs.sort((a, b) => (a.date < b.date ? -1 : 1))) {
    if (!s.weekend.includes(dow(s.date)) && !(names.get(s.date)!.length > 1 && !seen.has(s.date))) continue
    seen.add(s.date)
    let to = addDays(s.date, 1)
    while (names.has(to) || dow(to) === 0 || dow(to) === 6) to = addDays(to, 1)
    add(to, `대체공휴일(${s.name})`)
  }
  return names
}
export const holidayOf = (date: string): string | undefined => holidaysOf(Number(date.slice(0, 4))).get(date)
