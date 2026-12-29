/** 날짜를 적는 말이 가리키는 날. 언어마다 다른 것은 낱말뿐이고 셈은 같다 */
import { addDays } from './text'

/** 요일. 저장하는 반복 규칙이 이 글자를 쓴다 */
export const DAYS = '일월화수목금토'
/** 정규식과 그 묶음으로 날짜를 구하는 함수. 뜻이 맞지 않으면 null */
export type DateRule = readonly [re: string, date: (g: readonly (string | undefined)[], today: string) => string | null]

const dow = (d: string): number => new Date(`${d}T00:00:00Z`).getUTCDay()
export const real = (y: number, m: number, d: number): string | null => {
  const t = new Date(Date.UTC(y, m - 1, d))
  return t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : null
}
/** 해를 적지 않은 날짜가 이미 지났으면 내년으로 본다 */
export function monthDay(m: number, d: number, today: string): string | null {
  const y = Number(today.slice(0, 4))
  const date = real(y, m, d)
  return date && date < today ? real(y + 1, m, d) : date
}
export const fromToday = (today: string, days: number): string => addDays(today, days)
/** 월요일을 한 주의 시작으로 본다. day는 일요일이 0 */
export const inWeek = (day: number, plus: number, today: string): string => addDays(today, ((day + 6) % 7) - ((dow(today) + 6) % 7) + plus * 7)
/** 오늘이나 그 뒤에 처음 오는 요일 */
export const nextDay = (day: number, today: string): string => addDays(today, (day - dow(today) + 7) % 7)
export const monthEnd = (today: string): string => new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 0)).toISOString().slice(0, 10)
