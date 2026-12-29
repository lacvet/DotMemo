/**
 * 주차 셈. 화면마다 따로 세지 않고 모두 weekOf를 쓴다.
 *
 * 한 줄의 숫자는 그 줄의 **월요일**로 정한다. 월~토는 일요일에 시작하는 줄에서나 월요일에 시작하는 줄에서나
 * 같은 줄에 들어 있어, 화면마다 시작이 달라도 평일의 숫자는 같다. 일요일만 놓인 줄의 숫자를 따라간다.
 */
import { addDays, localDate } from './text'

/** iso = 4일 이상 든 첫 주(ISO 8601), jan1 = 1월 1일이 든 주, full = 이레가 모두 든 첫 주, company = 회사가 정한 시작일 */
export type WeekBasis = 'iso' | 'jan1' | 'full' | 'company'
/** 0 = 일요일, 1 = 월요일 */
export type WeekStart = 0 | 1
export interface WeekRule {
  basis: WeekBasis
  /** 달력 줄의 첫 요일. jan1과 full은 첫 주를 정할 때도 쓴다. iso는 늘 월요일로 센다 */
  start: WeekStart
  /** 회사 기준: 해마다 1주차 줄의 월요일. 빠른 것부터 */
  firsts: readonly string[]
}
export interface Week {
  /** 주차가 속한 해. 12월 말의 1주차는 다음 해다 */
  year: number
  week: number
  /** 화면에 놓인 줄의 첫날과 끝날 */
  start: string
  end: string
  /** 그 줄의 월요일. 주 보기와 보고서가 여는 날이다 */
  monday: string
  /** 회사 기준에 이 해를 적지 않아 앞뒤 해로 짐작했다 */
  guess: boolean
}
export const DEFAULT_RULE: WeekRule = { basis: 'iso', start: 0, firsts: [] }

const parts = (d: string): [number, number, number] => d.split('-').map(Number) as [number, number, number]
const utc = (d: string): number => { const [y, m, day] = parts(d); return Date.UTC(y, m - 1, day) }
/** b - a (일). 서머타임의 영향을 받지 않는다 */
const between = (a: string, b: string): number => Math.round((utc(b) - utc(a)) / 86400000)
const dayOf = (d: string): number => new Date(utc(d)).getUTCDay()
/** 그날이 든 줄의 첫날 */
export const rowStart = (date: string, start: WeekStart): string => addDays(date, -((dayOf(date) + 7 - start) % 7))
/** 그날이 든 줄의 월요일. 줄의 숫자를 정하는 날이다 */
export const rowMonday = (date: string, start: WeekStart): string => addDays(rowStart(date, start), start ? 0 : 1)

/** 두 시작일이 몇 해 떨어져 있나. 한 해는 52주나 53주라 가까운 쪽으로 센다 */
const yearsApart = (a: string, b: string): number => Math.round(between(a, b) / 365.25)
/**
 * 적어 둔 시작일이 어느 해의 것인지. 맨 앞의 것은 1월 1일이 가장 가까운 해다(12월 28일이면 다음 해).
 * 그 뒤는 앞의 것에서 몇 해 지났는지로 정한다. 7월에 한 해를 시작하는 회사에서도 이름이 한 해를 건너뛰지 않는다
 */
export function yearsOfFirsts(firsts: readonly string[]): { year: number; date: string }[] {
  const out: { year: number; date: string }[] = []
  for (const date of firsts) {
    const last = out.at(-1)
    out.push({ date, year: last ? last.year + Math.max(1, yearsApart(last.date, date)) : Number(addDays(date, 183).slice(0, 4)) })
  }
  return out
}

/** 그해 1주차 줄의 월요일 */
export function firstMonday(year: number, rule: WeekRule): { date: string; guess: boolean } {
  const jan1 = `${year}-01-01`
  switch (rule.basis) {
    case 'jan1': return { date: rowMonday(jan1, rule.start), guess: false }
    case 'full': {
      const row = rowStart(jan1, rule.start)
      return { date: addDays(row === jan1 ? row : addDays(row, 7), rule.start ? 0 : 1), guess: false }
    }
    case 'company': {
      const known = yearsOfFirsts(rule.firsts)
      // 가장 가까운 앞 해를 따르고, 앞 해가 없으면 가장 가까운 뒤 해를 따른다
      const near = known.findLast((x) => x.year <= year) ?? known[0]
      if (!near) break
      if (near.year === year) return { date: near.date, guess: false }
      const [y, m, d] = parts(near.date)
      const same = localDate(new Date(y + year - near.year, m - 1, d))
      // 같은 월일에서 가장 가까운 월요일. 이레는 홀수라 비기지 않는다
      return { date: addDays(near.date, Math.round(between(near.date, same) / 7) * 7), guess: true }
    }
  }
  return { date: rowMonday(`${year}-01-04`, 1), guess: rule.basis === 'company' }
}

/** 그날의 주차. row는 화면 줄의 첫 요일이다. 달력은 정한 대로, 이번 주 칸과 보고서는 늘 월요일이다 */
export function weekOf(date: string, rule: WeekRule, row: WeekStart = rule.start): Week {
  const start = rowStart(date, row)
  const monday = rowMonday(date, row)
  for (let year = Number(monday.slice(0, 4)) + 2; ; year--) {
    const first = firstMonday(year, rule)
    if (first.date <= monday) return { year, week: between(first.date, monday) / 7 + 1, start, end: addDays(start, 6), monday, guess: first.guess }
  }
}

/** 월요일부터 세는 화면(이번 주 칸, 주 보기, 보고서)과 템플릿의 주차 */
export const workWeekNo = (date: string, rule: WeekRule): number => weekOf(date, rule, 1).week
/**
 * ‘이 주는 n주차’가 되게 회사 기준을 고친다. 그 주보다 앞에서 새로 시작한 것은 지운다. 남기면 숫자가 맞지 않는다.
 * 53주차라고 적었는데 짐작한 다음 해가 이미 시작했으면, 다음 해는 그다음 주에 시작하는 것으로 함께 적는다.
 */
export function matchWeek(date: string, week: number, rule: WeekRule, row: WeekStart = rule.start): string[] {
  const monday = rowMonday(date, row)
  const first = addDays(monday, -7 * (week - 1))
  const firsts = putFirst(rule.firsts.filter((x) => x <= first || x > monday), first)
  const now = weekOf(monday, { ...rule, basis: 'company', firsts }, 1)
  return now.week === week ? firsts : putFirst(firsts, addDays(monday, 7))
}
/** 1주차가 시작하는 날 하나를 더한다. 같은 해에 적은 것은 바꾼다 */
export const putFirst = (firsts: readonly string[], first: string): string[] => [...firsts.filter((x) => yearsApart(x, first)), first].sort()
/** 그해 1주차 줄의 첫날. 줄이 일요일에 시작하면 일요일이다 */
export const firstDay = (year: number, rule: WeekRule): string => rowStart(firstMonday(year, rule).date, rule.start)
/** 지금 기준에서 회사 기준으로 바꿀 때의 처음 값. 숫자가 그대로 이어진다. 53주차에 바꿔도 다음 주에 새해가 시작하게 적는다 */
export const firstsFrom = (date: string, rule: WeekRule): string[] => matchWeek(date, weekOf(date, rule).week, { ...rule, firsts: [] })

const DATE = /^\d{4}-\d{2}-\d{2}$/
const isDate = (x: string): boolean => {
  if (!DATE.test(x)) return false
  const [y, m, d] = parts(x)
  return localDate(new Date(y, m - 1, d)) === x
}
/** 저장한 글에서 읽는다. 잘못된 날짜는 버리고, 월요일이 아니면 그 주의 월요일로 맞춘다 */
export const readFirsts = (text: string | undefined): string[] =>
  [...new Set((text ?? '').split(',').filter(isDate).map((x) => rowMonday(x, 1)))].sort()

const BASES: readonly string[] = ['iso', 'jan1', 'full', 'company'] satisfies WeekBasis[]
/** 설정값에서 기준을 읽는다. 모르는 값은 처음 값으로 본다 */
export function weekRule(s: Readonly<Record<string, string | undefined>>): WeekRule {
  const basis = s['v5_week_basis'] ?? ''
  return {
    basis: BASES.includes(basis) ? (basis as WeekBasis) : 'iso',
    start: s['v5_week_start'] === 'monday' ? 1 : 0,
    firsts: readFirsts(s['v5_week_firsts'])
  }
}
