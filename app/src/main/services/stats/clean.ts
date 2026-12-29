/** 할 일과 본문의 한 줄을 보고서에 적을 글로 다듬는다. 보고서, 정리, AI 초안이 함께 쓴다 */
import { tr } from '../../../shared/i18n'
import { inlineDay } from '../../../shared/i18n/dates'
import { OTHER_DATE, OTHER_KIND } from '../../../shared/task-scan'

/** 체크박스와 '>날짜' 문법으로 쓰면 보고서를 기록으로 저장할 때 할 일이 한 번 더 등록된다. 옮긴 자리의 링크도 뗀다 */
export const clean = (s: string): string =>
  s.replace(/^(?:(?:(?:[-*+]|\d+[.)])\s+)*\[[ xX]\]\s+)+/, '').replace(/ → \[\[[^\]]+\]\]$/, '').replace(/\s+>\d{4}-\d{2}-\d{2}$/, '').replace(/\s+/g, ' ').trim()
/** `📅 2026-12-25`처럼 다른 앱의 표시로 적은 날짜를 글에서 떼어 읽는 말로 바꾼다. 기록의 본문은 그대로다. 날짜뿐인 글은 둔다 */
export const splitWhen = (s: string): { text: string; when: string[] } => {
  const when = [...s.matchAll(OTHER_DATE)].map((m) => `${tr(OTHER_KIND[m[1]!]!)} ${inlineDay(m[2]!)}`)
  const text = when.length ? s.replace(OTHER_DATE, '').replace(/\s+/g, ' ').trim() : ''
  return text ? { text, when } : { text: s, when: [] }
}
