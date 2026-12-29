export { addDays, countWords, localDate } from '../../../shared/text'
import { lang, listed, tr } from '../../../shared/i18n'
import { atTime, fullDate, monthDay, monthDayWeek, num, weekdayOf } from '../../../shared/i18n/dates'
import { OTHER_DATE, OTHER_KIND } from '../../../shared/task-scan'
import { addDays, localDate } from '../../../shared/text'

export function parseDate(d: string): Date {
  const [y, m, day] = d.split('-').map(Number)
  return new Date(y!, m! - 1, day!)
}
export const weekday = (d: string): string => weekdayOf(d)
const sameYear = (a: string, b: string): boolean => a.slice(0, 4) === b.slice(0, 4)
/** 오늘/어제/내일 또는 'M월 D일 (요일)', 다른 해는 연도 포함 */
export function friendlyDate(d: string): string {
  const today = localDate()
  if (d === today) return tr('오늘')
  if (d === addDays(today, -1)) return tr('어제')
  if (d === addDays(today, 1)) return tr('내일')
  return sameYear(d, today) ? monthDayWeek(d) : lang() === 'ko' ? `${fullDate(d)} (${weekday(d)})` : fullDate(d)
}
/** '12월 21일 – 27일', '12월 28일 – 1월 3일'. 올해가 아니면 연도를 적는다 */
export function dateRange(from: string, to: string, today = localDate()): string {
  if (lang() !== 'ko') return `${sameYear(from, today) ? monthDay(from) : fullDate(from)} – ${sameYear(from, to) && sameYear(from, today) ? monthDay(to) : fullDate(to)}`
  const text = (d: string): string => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일`
  const year = (d: string): string => `${d.slice(0, 4)}년 `
  const head = from.slice(0, 4) === today.slice(0, 4) ? '' : year(from)
  if (from.slice(0, 7) === to.slice(0, 7)) return `${head}${text(from)} – ${Number(to.slice(8))}일`
  return `${head}${text(from)} – ${from.slice(0, 4) === to.slice(0, 4) || to.slice(0, 4) === today.slice(0, 4) ? '' : year(to)}${text(to)}`
}
/** 좁은 칸의 날짜. 연도를 적을 때는 요일을 뺀다 */
export const cellDate = (d: string): string => friendlyDate(d).replace(/^(\d+년 .+) \(.\)$/, '$1')
/** 줄 끝에 맞춰 적는 짧은 날짜. 엿새 안이면 요일로 적고, 석 달 안이면 해가 달라도 연도를 적지 않는다 */
export function shortDate(d: string, today = localDate()): string {
  const n = Math.round((parseDate(d).getTime() - parseDate(today).getTime()) / 864e5)
  if (n >= -1 && n <= 1) return [tr('어제'), tr('오늘'), tr('내일')][n + 1]!
  if (n === 2) return tr('모레 ({요일})', { 요일: weekday(d) })
  if (n > 2 && n < 7) return weekdayOf(d, 'long')
  return Math.abs(n) <= 90 || sameYear(d, today) ? monthDay(d) : fullDate(d)
}
/** 문장 가운데에 넣는 shortDate. 'Done yesterday'처럼 영어와 베트남어는 작은 글자로 잇는다 */
export function dateWithin(d: string, today = localDate()): string {
  const text = shortDate(d, today)
  return [tr('어제'), tr('오늘'), tr('내일')].includes(text) ? text[0]!.toLowerCase() + text.slice(1) : text
}
/** 다른 앱이 적은 날짜를 글에서 떼어 읽는 말로 바꾼다. 날짜뿐인 글은 그대로 둔다 */
export function splitOtherDates(text: string, today = localDate()): { text: string; dates: string[] } {
  const dates = [...text.matchAll(OTHER_DATE)].map((m) => `${tr(OTHER_KIND[m[1]!]!)} ${dateWithin(m[2]!, today)}`)
  const bare = dates.length ? text.replace(OTHER_DATE, '').replace(/\s+/g, ' ').trim() : ''
  return bare ? { text: bare, dates } : { text, dates: [] }
}
/** 오늘 고친 것은 시각, 그전 것은 날짜 */
export function shortWhen(iso: string): string {
  const day = localDate(new Date(iso))
  return day === localDate() ? atTime(new Date(iso), { hour: '2-digit', minute: '2-digit', hour12: false }) : shortDate(day)
}
/** 마감일 옆에 붙이는 짧은 말. 두 주가 넘게 남았으면 요일을 적는다 */
export function dueLabel(d: string, today = localDate()): { text: string; late: boolean } {
  const n = Math.round((parseDate(d).getTime() - parseDate(today).getTime()) / 864e5)
  const text = n < 0 ? tr('{n}일 지남', { n: -n }) : ([tr('오늘'), tr('내일'), tr('모레')][n] ?? (n <= 14 ? tr('{n}일 뒤', { n }) : weekdayOf(d, 'long')))
  return { text, late: n < 0 }
}
/** 날짜와 시각. 시간이 지나도 맞는 말이라 오래 떠 있는 알림에도 쓴다 */
export function dayTime(iso: string): string {
  const d = new Date(iso)
  return `${friendlyDate(localDate(d))} ${atTime(d, { hour: 'numeric', minute: '2-digit' })}`
}
export function friendlyTime(iso: string): string {
  const d = new Date(iso)
  const diff = (Date.now() - d.getTime()) / 1000
  if (diff >= 0 && diff < 60) return tr('방금')
  if (diff >= 0 && diff < 3600) return tr('{n}분 전', { n: Math.floor(diff / 60) })
  return dayTime(iso)
}
export function fileSize(n: number): string {
  if (n < 1024) return `${n} B`
  const u = ['KB', 'MB', 'GB', 'TB']
  let v = n
  let i = -1
  do { v /= 1024; i++ } while (v >= 1024 && i < u.length - 1)
  return `${v.toFixed(v < 10 ? 1 : 0)} ${u[i]}`
}
/** '가, 나, 다 외 2개' */
export const firstNames = (names: readonly string[], most = 3): string => {
  const head = listed(names.slice(0, most))
  return names.length > most ? tr('{names} 외 {n}개', { names: head, n: num(names.length - most) }) : head
}
export const cx = (...a: (string | false | null | undefined)[]): string => a.filter(Boolean).join(' ')
/** 찾을 때 견줄 글. 대소문자와 한글을 적는 방식의 차이를 없앤다 */
export const fold = (t: string): string => t.normalize('NFC').toLowerCase()
