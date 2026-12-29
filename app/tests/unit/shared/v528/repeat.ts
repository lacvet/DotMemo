// 5.28.0(d8951fb3)의 app/src/shared/repeat.ts 그대로. 가져오는 곳만 고쳤다
/**
 * 반복 할 일의 규칙. 할 일 글의 끝, 날짜의 앞에 괄호로 적는다: `- [ ] 주간 보고 (매주 금) >2026-12-25`
 * 구버전은 줄 끝의 날짜만 읽으므로 규칙은 그냥 글자로 보인다. 다음 날짜를 구하는 일은 task-repeat.ts에서 한다.
 *
 * 쉬는 날에 걸리면 어떻게 할지는 규칙을 고치지 않고 이름 바로 뒤에 따로 적는다: `- [ ] 마감 보고 (쉬는 날이면 이전 영업일) @정서연 (매달 말일) >2026-12-31`
 * 5.20까지는 이 표시를 이름의 일부로 보고 나머지는 그대로 읽어, 그 버전에서 끝내도 반복이 끊기지 않는다.
 */
import { addDays } from '../../../../src/shared/text'

const DAYS = '일월화수목금토'
const RULE = /(?:^|\s)\((매일|평일마다|매주(?: ?[일월화수목금토](?: ?[·,] ?[일월화수목금토])*)?|[1-9]\d?(?:일|주|개월)마다|매[달월] ?(?:[1-9]|[12]\d|3[01])일|매[달월] ?말일|매년)\)$/
const dow = (d: string): number => new Date(`${d}T00:00:00Z`).getUTCDay()
/** 그 달에 없는 날이면 말일로 한다 */
function day(year: number, month: number, d: number): string {
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return new Date(Date.UTC(year, month - 1, Math.min(d, last))).toISOString().slice(0, 10)
}
const parts = (d: string): [number, number, number] => d.split('-').map(Number) as [number, number, number]

/** 할 일 글(날짜 제외)의 반복 규칙 */
export const repeatRule = (text: string): string | null => RULE.exec(text)?.[1] ?? null

/** 정한 날이 쉬는 날일 때: before = 이전 영업일로, after = 다음 영업일로, skip = 그번은 건너뛴다 */
export type Shift = 'before' | 'after' | 'skip'
export const SHIFTS: Readonly<Record<Shift, string>> = { before: '쉬는 날이면 이전 영업일', after: '쉬는 날이면 다음 영업일', skip: '쉬는 날 빼고' }
const MARK = new RegExp(`^(.*\\S)[ \\t]+\\((${Object.values(SHIFTS).join('|')})\\)$`)
/**
 * 날짜가 글에 정해진 규칙에만 쓴다. '2주마다'와 '매년'은 끝낸 할 일의 날짜에서 다음을 세므로,
 * 옮긴 날짜가 기준이 되면 다음부터 요일이나 날이 조금씩 밀린다.
 */
export const canShift = (rule: string): boolean => /^(?:매일|평일마다|매주 ?[일월화수목금토]|매[달월])/.test(rule)
/** 할 일의 이름 끝에 적은 표시 */
export function readShift(name: string): { name: string; shift: Shift } | null {
  const m = MARK.exec(name)
  return m && { name: m[1]!, shift: (Object.keys(SHIFTS) as Shift[]).find((k) => SHIFTS[k] === m[2])! }
}

/** last보다 뒤에 오는 첫 날. base는 '2주마다'처럼 간격으로 셀 때의 기준일 */
export function ruleAfter(rule: string, base: string, last: string): string {
  const step = (f: (i: number) => string): string => {
    let i = 1
    while (f(i) <= last) i++
    return f(i)
  }
  const [y, m, d] = parts(base)
  const every = /^(\d+)(일|주|개월)마다$/.exec(rule)
  if (rule === '매일') return addDays(last, 1)
  if (rule === '평일마다') return step((i) => { const x = addDays(last, i); return dow(x) % 6 ? x : last })
  if (every?.[2] === '개월') return step((i) => day(y, m + Number(every[1]) * i, d))
  if (every) {
    const n = Number(every[1]) * (every[2] === '주' ? 7 : 1)
    return addDays(base, n * Math.max(1, Math.floor((Date.parse(last) - Date.parse(base)) / 864e5 / n) + 1))
  }
  if (rule === '매년') return step((i) => day(y + i, m, d))
  if (rule.startsWith('매주')) {
    const days = [...rule.slice(2)].filter((c) => DAYS.includes(c))
    return days.length ? step((i) => { const x = addDays(last, i); return days.includes(DAYS[dow(x)]!) ? x : last }) : step((i) => addDays(base, 7 * i))
  }
  const n = rule.endsWith('말일') ? 31 : Number(/\d+/.exec(rule)![0])
  const [ly, lm] = parts(last)
  return step((i) => day(ly, lm + i - 1, n))
}
