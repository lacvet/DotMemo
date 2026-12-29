/** 반복 할 일의 다음 날짜. 쉬는 날은 부르는 쪽이 주는 달력(workdays.ts)으로 정한다 */
import { lang, listed, type Msg, tr, trLater } from './i18n'
import { canShift, ruleAfter, type Shift } from './repeat'
import { SHIFT_LABEL, showRule } from './repeat-words'
import { taskParts, withShift, type TaskParts } from './task-time'
import { addDays, localDate } from './text'
import type { WorkDays } from './workdays'

/** 연휴가 길어도 이만큼 앞에서부터 보면 옮긴 날짜를 놓치지 않는다(일) */
const BACK = 62
const FAR = 400
/** 옮긴 날짜가 last보다 처음으로 뒤인 것. 정한 날이 last보다 앞이어도 다음 영업일로 옮기면 뒤가 될 수 있다 */
function shifted(rule: string, shift: Shift, last: string, cal: WorkDays): string {
  for (let day = ruleAfter(rule, addDays(last, -BACK), addDays(last, -BACK)); day < addDays(last, FAR); day = ruleAfter(rule, day, day)) {
    const at = shift === 'skip' ? (cal.isOff(day) ? '' : day) : cal.toWork(day, shift === 'before' ? -1 : 1)
    if (at > last) return at
  }
  // 한 해 내내 쉬는 날뿐이면 정한 날 그대로 잡는다
  return ruleAfter(rule, last, last)
}
/** 끝낸 할 일의 다음 날짜. 밀린 만큼은 건너뛰고 오늘보다 뒤로 잡는다. 반복이 아니면 null */
export function nextDue(text: string, due: string | null, cal: WorkDays, today = localDate()): string | null {
  const { rule, shift } = taskParts(text)
  if (!rule) return null
  // 읽을 수 없는 날짜나 터무니없는 해는 반복하지 않는다
  if (due && (Number.isNaN(Date.parse(due)) || due > '9000' || due < '1900')) return null
  if (!shift) return ruleAfter(rule, due ?? today, due && due > today ? due : today)
  // 예전 버전은 정한 날이 쉬는 날이어도 그대로 적는다. 다음 영업일로 옮긴 그날을 끝낸 것으로 본다. 정한 날이 아니면 사람이 미룬 날이다
  const before = due && addDays(due, -1)
  const done = before && shift === 'after' && ruleAfter(rule, before, before) === due ? cal.toWork(due, 1) : due
  return shifted(rule, shift, done && done > today ? done : today, cal)
}
/** 새로 만드는 반복 할 일의 첫 날짜. 오늘이 맞으면 오늘 */
export function firstDue(rule: string, shift: Shift | null, cal: WorkDays, today = localDate()): string {
  if (shift && canShift(rule)) return shifted(rule, shift, addDays(today, -1), cal)
  return /^(\d|매년|매주$)/.test(rule) ? today : ruleAfter(rule, today, addDays(today, -1))
}

/** 자주 쓰는 짝은 한 이름으로 부른다. 고르는 목록과 한 줄 입력, 화면의 표시가 모두 이 표를 쓴다 */
export const WORK_RULES: readonly { label: Msg; rule: string; shift: Shift }[] = [
  { label: trLater('영업일마다'), rule: '평일마다', shift: 'skip' },
  { label: trLater('매달 첫 영업일'), rule: '매달 1일', shift: 'after' },
  { label: trLater('매달 마지막 영업일'), rule: '매달 말일', shift: 'before' }
]
/** 앱 밖에서 읽을 글. 이름 뒤의 표시와 규칙을 한 이름으로 부른다: '마감 (쉬는 날이면 이전 영업일) (매달 말일)' → '마감 (매달 마지막 영업일)' */
export function readableTask(text: string): string {
  const p = taskParts(text)
  return p.shift || (p.rule && lang() !== 'ko') ? `${withShift(text, null).slice(0, -(p.rule!.length + 2))}(${repeatLabel(p)})` : text
}
/** 화면에 보일 규칙. '매달 마지막 영업일', '매달 25일, 쉬는 날이면 이전 영업일' */
export function repeatLabel({ rule, shift }: Pick<TaskParts, 'rule' | 'shift'>): string {
  if (!rule || !shift) return rule ? showRule(rule) : ''
  const plain = rule.replace(/^매월/, '매달').replace(/^매달(?=\S)/, '매달 ')
  const work = WORK_RULES.find((w) => w.shift === shift && (w.rule === plain || (shift === 'skip' && rule === '매일')))
  return work ? tr(work.label) : listed([showRule(rule), tr(SHIFT_LABEL[shift])])
}
