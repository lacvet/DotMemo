/**
 * 영업일. 토요일과 일요일, 고른 나라의 공휴일(holidays.ts), 회사가 정한 쉬는 날을 빼고 센다.
 * 쉬는 날은 saved_views에 하루(또는 기간)마다 한 행으로 둔다(OFF_SCOPE). 맞추기가 5.1부터 이 표를 다뤄 두 컴퓨터에서 저절로 같아지고,
 * 행마다 따로 맞추므로 한쪽에서 더한 날이 다른 쪽에서 더한 날을 지우지 않는다. 예전 버전은 scope로만 찾아 이 행을 보이지 않는다.
 */
import { isHoliday } from './day-names'
import { type HolidayCountry, holidaysOf } from './holidays'
import { addDays } from './text'
import type { DayOffRow, SavedView } from './types'

/** 회사가 쉬는 날. 하루면 from과 to가 같다 */
export interface DayOff {
  id: string
  from: string
  to: string
  name: string
  /** 해마다 같은 날 쉰다(창립기념일). 적은 해부터 센다 */
  yearly: boolean
}
export interface DayMark {
  name: string
  /** 쉬는 날. 회사가 일하는 공휴일은 이름만 있고 false다 */
  off: boolean
  /** 회사가 정한 쉬는 날이 들어 있다 */
  company: boolean
  /** 사용자가 적은 이름 가운데 공휴일과 이름이 같은 것. 화면의 언어로 옮기지 않는다 */
  own?: string[]
}
export interface WorkDays {
  /** 공휴일이나 회사 쉬는 날의 이름. 그냥 토요일과 일요일은 null */
  markOf(date: string): DayMark | null
  /** 토요일과 일요일도 쉬는 날이다 */
  isOff(date: string): boolean
  /** 쉬는 날이면 앞(-1)이나 뒤(1)의 첫 영업일. 영업일이면 그날 */
  toWork(date: string, step: 1 | -1): string
}
export interface CompanyDays {
  days: DayOff[]
  /** 공휴일이지만 일하는 날의 이름. '노동절'을 적으면 그 대체공휴일도 함께 일한다 */
  worked: string[]
  /** 공휴일을 따르는 나라 */
  country: HolidayCountry
}

/** 이름을 적지 않은 쉬는 날. 이 글로 저장하고 보일 때 옮긴다(day-names.ts) */
export const NO_NAME = '쉬는 날'
export const OFF_SCOPE = 'days-off'
/** 같은 날을 두 컴퓨터에서 따로 정해도 한 행이 되도록 날짜와 이름으로 id를 만든다 */
export const offId = (from: string): string => `v5-off:${from}`
export const workedId = (name: string): string => `v5-work:${name}`
/** 한 번에 정할 수 있는 가장 긴 기간(일) */
export const MAX_OFF_DAYS = 60

const YMD = /^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/
const real = (d: unknown): d is string => typeof d === 'string' && YMD.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d
const between = (a: string, b: string): number => Math.round((Date.parse(b) - Date.parse(a)) / 864e5)

/** 다른 컴퓨터가 적은 행일 수 있어 읽을 수 있는 것만 받는다 */
export function readDaysOff(rows: readonly Pick<SavedView, 'id' | 'name' | 'config'>[], country: HolidayCountry = 'kr'): CompanyDays {
  const out: CompanyDays = { days: [], worked: [], country }
  for (const r of rows) {
    const c: Partial<DayOffRow> | undefined = r.config.dayOff
    if (c?.work) out.worked.push(r.name)
    else if (real(c?.from)) {
      const to = real(c.to) && c.to >= c.from && between(c.from, c.to) < MAX_OFF_DAYS ? c.to : c.from
      out.days.push({ id: r.id, from: c.from, to, name: r.name.trim() || NO_NAME, yearly: c.yearly === true })
    }
  }
  out.days.sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0))
  return out
}

/** '대체공휴일(설날)', '설날 연휴' → '설날'. 일하는 공휴일은 이 이름으로 정한다 */
export const holidayKey = (name: string): string => (/^대체공휴일\((.+)\)$/.exec(name)?.[1] ?? name).replace(/ 연휴$/, '')
/** 그해에 있는 공휴일. 연휴와 대체공휴일은 한 줄로 묶는다 */
export function holidayGroups(year: number, country: HolidayCountry): { key: string; dates: string[] }[] {
  const groups = new Map<string, string[]>()
  for (const [date, names] of [...holidaysOf(year, country)].sort(([a], [b]) => (a < b ? -1 : 1)))
    for (const n of names.split(' · ')) groups.set(holidayKey(n), [...new Set([...(groups.get(holidayKey(n)) ?? []), date])])
  return [...groups].map(([key, dates]) => ({ key, dates }))
}

/** 적은 날이 그해에 놓이는 자리. 그해에 쉬지 않으면 null. 2월 29일은 없는 해에 28일로 한다 */
export function inYear(o: DayOff, year: number): { from: string; to: string } | null {
  const gap = year - Number(o.from.slice(0, 4))
  if (gap < 0 || (gap && !o.yearly)) return null
  if (!gap) return o
  const md = o.from.slice(5)
  const from = `${year}-${md === '02-29' && !real(`${year}-02-29`) ? '02-28' : md}`
  return { from, to: addDays(from, between(o.from, o.to)) }
}
const weekend = (d: string): boolean => new Date(`${d}T00:00:00Z`).getUTCDay() % 6 === 0

export function workDays({ days, worked, country }: CompanyDays): WorkDays {
  const busy = new Set(worked)
  const years = new Map<number, ReadonlyMap<string, DayMark>>()
  const marks = (year: number): ReadonlyMap<string, DayMark> => {
    const hit = years.get(year)
    if (hit) return hit
    const out = new Map<string, DayMark>()
    for (const [date, names] of holidaysOf(year, country)) {
      const rest = names.split(' · ').filter((n) => !busy.has(holidayKey(n)))
      out.set(date, { name: rest.length ? rest.join(' · ') : names, off: rest.length > 0, company: false })
    }
    for (const o of days)
      // 해를 넘기는 기간은 앞 해에서 시작한 것도 본다
      for (const y of [year - 1, year]) {
        const at = inYear(o, y)
        if (!at) continue
        for (let d = at.from; d <= at.to; d = addDays(d, 1)) {
          if (Number(d.slice(0, 4)) !== year) continue
          const was = out.get(d)
          const names = was?.off ? was.name.split(' · ') : []
          const added = !names.includes(o.name)
          const own = [...(was?.own ?? []), ...(added && o.name !== NO_NAME && isHoliday(o.name) ? [o.name] : [])]
          out.set(d, { name: [...names, ...(added ? [o.name] : [])].join(' · '), off: true, company: true, ...(own.length && { own }) })
        }
      }
    years.set(year, out)
    return out
  }
  const markOf = (date: string): DayMark | null => marks(Number(date.slice(0, 4))).get(date) ?? null
  const isOff = (date: string): boolean => weekend(date) || !!markOf(date)?.off
  return {
    markOf, isOff,
    toWork(date, step) {
      let d = date
      for (let i = 0; i < 366; i++, d = addDays(d, step)) if (!isOff(d)) return d
      return date
    }
  }
}
/** 고른 날(또는 기간)과 겹치는 회사 쉬는 날과 그해의 자리 */
export function dayOffIn(days: readonly DayOff[], from: string, to = from): { day: DayOff; from: string; to: string } | null {
  for (const day of days)
    for (const y of [Number(from.slice(0, 4)) - 1, Number(from.slice(0, 4))]) {
      const at = inYear(day, y)
      if (at && at.from <= to && at.to >= from) return { day, from: at.from, to: at.to }
    }
  return null
}
/** 끌어서 고른 기간이 고칠 쉬는 날. 같은 날에 시작할 때만 늘이거나 줄이는 것으로 보고, 다른 것과 겹치기만 하면 새로 정한다 */
export function dayOffFrom(days: readonly DayOff[], from: string): ReturnType<typeof dayOffIn> {
  return days.map((d) => dayOffIn([d], from)).find((x) => x?.from === from) ?? null
}
/** 고른 자리로 옮기거나 새로 만든 쉬는 날. 해마다 쉬는 날은 처음 적은 해를 지킨다 */
export function dayOffAs(from: string, to: string, name: string, yearly: boolean, was?: DayOff): DayOff {
  const start = was?.yearly && yearly && real(`${was.from.slice(0, 4)}${from.slice(4)}`) ? `${was.from.slice(0, 4)}${from.slice(4)}` : from
  return { id: offId(start), from: start, to: addDays(start, between(from, to)), name, yearly }
}
/** 회사 쉬는 날을 정하지 않은 달력. 공휴일만 쉰다 */
export const PUBLIC_DAYS = workDays({ days: [], worked: [], country: 'kr' })
