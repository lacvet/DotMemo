/** 달력에 보일 쉬는 날의 이름. 저장하고 견주는 이름은 늘 한국어다(holidays.ts, 일하는 공휴일의 id). 사용자가 적은 이름은 옮기지 않는다 */
import { lang, type Msg, original, tr, trLater } from './i18n'
import type { DayMark } from './workdays'

const NAMES = [
  trLater('신정'), trLater('삼일절'), trLater('노동절'), trLater('어린이날'), trLater('현충일'), trLater('제헌절'), trLater('광복절'), trLater('개천절'), trLater('한글날'), trLater('성탄절'),
  trLater('설날'), trLater('부처님오신날'), trLater('추석'), trLater('쉬는 날'),
  // 다른 나라(holidays-abroad.ts)
  trLater('성인의 날'), trLater('건국기념일'), trLater('천황 탄생일'), trLater('춘분의 날'), trLater('쇼와의 날'), trLater('헌법기념일'), trLater('녹색의 날'), trLater('바다의 날'),
  trLater('산의 날'), trLater('경로의 날'), trLater('추분의 날'), trLater('스포츠의 날'), trLater('문화의 날'), trLater('근로감사의 날'), trLater('국민의 휴일'), trLater('마틴 루서 킹의 날'),
  trLater('대통령의 날'), trLater('메모리얼 데이'), trLater('준틴스'), trLater('독립기념일'), trLater('미국 노동절'), trLater('콜럼버스의 날'), trLater('재향군인의 날'), trLater('추수감사절'),
  trLater('음력 설'), trLater('청명절'), trLater('단오절'), trLater('중추절'), trLater('국경절'), trLater('흥왕 기일'), trLater('통일의 날')
]
const parts = (name: string): string => name.replace(/^대체공휴일\((.+)\)$/, '$1').replace(/ 연휴$/, '')
const known = (name: string): Msg | undefined => NAMES.find((m) => original(m) === name)
/** 공휴일의 이름과 같은 글인지. 화면의 언어와 관계없다 */
export const isHoliday = (name: string): boolean => !!known(parts(name))
/** 공휴일 하나의 이름. '설날 연휴'와 '대체공휴일(설날)'도 읽는다 */
export function holidayLabel(name: string): string {
  if (lang() === 'ko') return name
  const sub = /^대체공휴일\((.+)\)$/.exec(name)
  if (sub) return tr('대체공휴일({name})', { name: holidayLabel(sub[1]!) })
  if (name.endsWith(' 연휴')) return tr('{name} 연휴', { name: holidayLabel(name.slice(0, -3)) })
  const hit = known(name)
  return hit ? tr(hit) : name
}
/** 그날의 이름. 여럿이면 가운뎃점으로 잇는다 */
export const dayLabel = ({ name, own }: Pick<DayMark, 'name' | 'own'>): string => name.split(' · ').map((n) => (own?.includes(n) ? n : holidayLabel(n))).join(' · ')
