/**
 * 날짜와 숫자의 표기. 한국어는 쓰던 글을 그대로 두고 다른 언어는 Intl에 맡긴다.
 * 받는 날짜는 'YYYY-MM-DD', 달은 'YYYY-MM'이다. 시간대의 영향을 받지 않게 UTC로 셈한다.
 * 저장하거나 견주는 글에는 쓰지 않는다.
 */
import { lang, locale, type Lang } from './index'

type Shape = Intl.DateTimeFormatOptions
const made = new Map<string, Intl.DateTimeFormat | Intl.NumberFormat>()
let of: Lang = 'ko'
function format(shape: Shape): Intl.DateTimeFormat {
  if (of !== lang()) { made.clear(); of = lang() }
  const key = JSON.stringify(shape)
  let f = made.get(key) as Intl.DateTimeFormat | undefined
  if (!f) made.set(key, (f = new Intl.DateTimeFormat(locale(), shape)))
  return f
}
const utc = (date: string): number => {
  const [y, m, d] = date.split('-').map(Number)
  return Date.UTC(y!, m! - 1, d ?? 1)
}
/** 'YYYY-MM-DD'나 'YYYY-MM'을 지금 언어로 */
const day = (date: string, shape: Shape): string => format({ ...shape, timeZone: 'UTC' }).format(utc(date))
const ko = (): boolean => lang() === 'ko'
const parts = (date: string): [y: number, m: number, d: number] => date.split('-').map(Number) as [number, number, number]

/** 일요일부터. 좁은 칸에는 narrow, 문장에는 long. 한국어는 '일'과 '일요일'이다 */
export const weekdays = (style: 'narrow' | 'short' | 'long' = 'short'): readonly string[] =>
  Array.from({ length: 7 }, (_, i) => day(`2023-01-0${i + 1}`, { weekday: style }))
export const weekdayOf = (date: string, style: 'short' | 'long' = 'short'): string => day(date, { weekday: style })
/** '3월' */
export const monthName = (month: string): string => day(month.slice(0, 7), { month: 'short' })
/** 열두 달을 한 줄에 늘어놓을 때. 베트남어의 'Tháng 12'는 좁은 칸에서 두 줄이 된다 */
export const monthTick = (month: string): string => (lang() === 'vi' ? `Thg ${Number(month.slice(5, 7))}` : monthName(month))
/** '2026년 3월'. 제목에 쓰므로 베트남어의 'tháng 3 năm 2026'도 큰 글자로 시작한다 */
export const yearMonth = (month: string): string => {
  const name = day(month.slice(0, 7), { year: 'numeric', month: 'long' })
  return name[0]!.toUpperCase() + name.slice(1)
}
/** '3월 5일' */
export const monthDay = (date: string): string => day(date, { month: ko() ? 'long' : 'short', day: 'numeric' })
/** '3월 5일 (목)' */
export const monthDayWeek = (date: string): string => (ko() ? `${monthDay(date)} (${weekdayOf(date)})` : day(date, { month: 'short', day: 'numeric', weekday: 'short' }))
/** '3월 5일(목)'. 문장 안에 넣는다. 본문에 적힌 글에서 온 날짜라 달력에 없으면 적힌 대로 보인다 */
export const inlineDay = (date: string): string => {
  const real = !Number.isNaN(new Date(`${date}T12:00:00`).getTime())
  if (!ko()) return real ? monthDayWeek(date) : date
  const [, m, d] = parts(date)
  return `${m}월 ${d}일${real ? `(${weekdayOf(date)})` : ''}`
}
/** '2026년 3월 5일 (목)' */
export const fullDayWeek = (date: string): string => (ko() ? `${fullDate(date)} (${weekdayOf(date)})` : day(date, { year: 'numeric', month: 'short', day: 'numeric', weekday: 'short' }))
/** '2026년 3월 5일' */
export const fullDate = (date: string): string => day(date, { year: 'numeric', month: ko() ? 'long' : 'short', day: 'numeric' })
/** '2026년 3월 5일 목요일' */
export const fullDateWeek = (date: string): string => day(date, { year: 'numeric', month: ko() ? 'long' : 'short', day: 'numeric', weekday: ko() ? 'long' : 'short' })
/** '3/5'. 줄마다 붙이는 짧은 날짜 */
export const slashDay = (date: string): string => (ko() ? parts(date).slice(1).join('/') : day(date, { month: 'numeric', day: 'numeric' }))
/** '2026. 3. 5.' 표의 좁은 칸에 */
export const numericDate = (date: string): string => {
  if (!ko()) return day(date, { year: 'numeric', month: 'numeric', day: 'numeric' })
  const [y, m, d] = parts(date)
  return `${y}. ${m}. ${d}.`
}
/** 때(ms나 Date)를 이 컴퓨터의 시간대로 */
export const atTime = (at: Date | number, shape: Shape): string => format(shape).format(at)
export const num = (n: number, shape?: Intl.NumberFormatOptions): string => n.toLocaleString(locale(), shape)
