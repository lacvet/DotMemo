/** 날짜만 적은 제목. 자동으로 만든 일지의 `2026년 12월 23일`(다른 언어에서는 `2026-12-23`)과 사람이 적은 `2026-12-23 (수)`를 모두 읽는다 */
import { lang, tr } from './i18n'
import { fullDayWeek, monthDayWeek } from './i18n/dates'
const DAY = /^(\d{4})(?:년 ?|[-./] ?)(\d{1,2})(?:월 ?|[-./] ?)(\d{1,2})(?:일|\.)?(?: ?\(?[일월화수목금토](?:요일)?\)?)?$/

/** 맞추기가 붙인 이름. 두 컴퓨터가 같은 제목을 만들도록 늘 한국어로 저장한다(sync/accept.ts) */
const COPY = / \(충돌 사본\)$/

export function titleDate(title: string): string | null {
  const m = DAY.exec(title.trim())
  if (!m) return null
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const t = new Date(Date.UTC(y, mo - 1, d))
  return t.getUTCMonth() === mo - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : null
}
/** 본문의 첫 제목이 기록의 제목과 같은지. 일지는 만든 컴퓨터의 언어에 따라 날짜를 적은 모양이 다를 수 있다 */
export const sameTitle = (a: string, b: string): boolean => a.trim() === b.trim() || (titleDate(a) !== null && titleDate(a) === titleDate(b))
/** 찾은 기록이 이 제목을 그대로 쓰는지. 날짜만 적은 제목으로 찾으면 적은 모양이 다른 그날의 일지가 나오기도 한다 */
export const isTitled = (e: { title: string } | null, title: string): boolean => !!e && e.title.trim().toLowerCase() === title.trim().toLowerCase()
/** 목록과 탭에 보이는 제목. 날짜뿐인 제목은 요일을 붙여 읽기 쉽게 하고, 저장된 제목은 그대로 둔다 */
export function showTitle(title: string | null | undefined, year = new Date().getFullYear()): string {
  const t = title?.trim()
  if (!t) return tr('제목 없음')
  const day = titleDate(t)
  if (!day) return lang() === 'ko' ? t : t.replace(COPY, ` (${tr('충돌 사본')})`)
  return day.startsWith(`${year}-`) ? monthDayWeek(day) : fullDayWeek(day)
}
