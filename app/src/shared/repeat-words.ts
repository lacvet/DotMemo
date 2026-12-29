/** 반복 규칙을 보일 때의 글. 본문에는 늘 한국어로 적힌다: `(매주 금)`. 어느 언어의 화면에서나, 예전 앱에서도 같은 규칙으로 읽어야 한다 */
import { lang, type Msg, tr, trLater } from './i18n'
import { weekdays } from './i18n/dates'
import type { Shift } from './repeat'

/** 이름 뒤의 표시(SHIFTS)를 보일 때의 글 */
export const SHIFT_LABEL: Readonly<Record<Shift, Msg>> = { before: trLater('쉬는 날이면 이전 영업일'), after: trLater('쉬는 날이면 다음 영업일'), skip: trLater('쉬는 날 빼고') }

export function showRule(rule: string): string {
  if (lang() === 'ko') return rule
  if (rule === '매일') return tr('매일')
  if (rule === '평일마다') return tr('평일마다')
  if (rule === '매년') return tr('매년')
  const every = /^(\d+)(일|주|개월)마다$/.exec(rule)
  if (every) {
    const n = Number(every[1])
    return every[2] === '일' ? tr('{n}일마다', { n }) : every[2] === '주' ? tr('{n}주마다', { n }) : tr('{n}개월마다', { n })
  }
  if (rule.startsWith('매주')) {
    const days = [...rule.slice(2)].map((c) => '일월화수목금토'.indexOf(c)).filter((i) => i >= 0)
    return days.length ? tr('매주 {days}', { days: days.map((i) => weekdays()[i]).join(tr(', @@요일')) }) : tr('매주')
  }
  return rule.endsWith('말일') ? tr('매달 말일') : tr('매달 {n}일', { n: Number(/\d+/.exec(rule)![0]) })
}
/** 할 일 글의 끝에 적힌 규칙을 보일 글로. 할 일 글을 통째로 보이는 곳에 쓴다 */
export const showTask = (text: string, rule: string | null): string => (rule && lang() !== 'ko' ? text.replace(`(${rule})`, `(${showRule(rule)})`) : text)
