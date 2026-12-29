/** 화면의 언어로 적은 날짜, 시각, 반복을 읽는다. 한국어는 quick-task.ts가 늘 읽고, 여기서는 나머지 언어를 처음 읽을 때 준비한다 */
import { clockNumber, DATE_WORDS, type DateWords } from './date-words'
import type { DateRule } from './date-rules'
import { lang } from './i18n'

export interface DateReader {
  start: RegExp
  end: RegExp
  only: RegExp
  f: DateRule[1]
}
export const compileDates = (rules: readonly DateRule[], head: string, tail: string, gap = '(?=\\s)\\s+'): DateReader[] =>
  rules.map(([re, f]) => ({ start: new RegExp(`^${head}(?:${re})${tail}${gap}`), end: new RegExp(`\\s+${head}(?:${re})${tail}$`), only: new RegExp(`^${head}(?:${re})${tail}$`), f }))

interface Ready {
  words: DateWords
  dates: DateReader[]
  clocks: [end: RegExp, start: RegExp, only: RegExp]
  repeats: { re: RegExp; rule: DateWords['repeats'][number]['rule'] }[]
}
const made = new Map<string, Ready>()
function ready(): Ready | null {
  const now = lang()
  if (now === 'ko') return null
  const hit = made.get(now)
  if (hit) return hit
  const words = DATE_WORDS[now]
  const { head, tail, clock, tight } = words
  // 띄지 않는 말은 바로 이어진 글도 받는다. 나머지는 쉼표까지 뺀다
  const gap = tight ? '(?:[\\s、，,]+|(?=\\S))' : ',?\\s+'
  const dates = compileDates(words.dates, head, tail, gap)
  // '業者に電話 明日14時'처럼 날짜에 붙은 시각은 날짜 바로 뒤에서도 읽는다
  const before = tight ? `(?:\\s+|(?<=\\s(?:${words.dates.map(([re]) => re).join('|')})${tail}))` : '\\s+'
  const out: Ready = {
    words, dates,
    clocks: [new RegExp(`${before}(?<all>${clock})${tail}$`), new RegExp(`^(?<all>${clock})${tail}${gap}`), new RegExp(`^(?<all>${clock})${tail}$`)],
    repeats: words.repeats.map(({ re, rule }) => ({ re: new RegExp(`^(?:${re})${tail}${gap}`), rule }))
  }
  made.set(now, out)
  return out
}

export const localDates = (): readonly DateReader[] => ready()?.dates ?? []

/** 읽은 말을 뺀 글(rest)과 앞에서 뺀 글자 수(cut)를 함께 돌려준다 */
export interface TimeRead {
  start: number
  end: number | null
  rest: string
  cut: number
}
type Groups = Readonly<Record<string, string | undefined>>
function minutes(g: Groups, n: '' | '2', pm: boolean, am: boolean, guess: boolean): number {
  let h = clockNumber(g[`h${n}`]!)
  // 오전·오후 없이 적은 1~6시는 낮으로 본다
  if (h < 12 && (pm || (!am && guess && h >= 1 && h <= 6))) h += 12
  else if (am && h === 12) h = 0
  return h * 60 + (g[`half${n}`] ? 30 : g[`m${n}`] ? clockNumber(g[`m${n}`]!) : 0)
}
function spanOf(g: Groups, colon: boolean): { start: number; end: number | null } | null {
  if (g['noon']) return { start: 720, end: null }
  const guess = !(colon && g['m'])
  const [am, pm, am2, pm2] = [!!g['am'], !!g['pm'], !!g['am2'], !!g['pm2']]
  let start = minutes(g, '', pm, am, guess)
  let end: number | null = null
  if (g['h2']) {
    end = minutes(g, '2', pm2, am2, false)
    // '2-4pm'은 둘 다 오후, '11-1pm'은 오전부터다
    if (!am && !pm && (am2 || pm2)) {
      const same = minutes(g, '', pm2, am2, false)
      start = same < end ? same : minutes(g, '', false, true, false)
    }
    if (!am2 && !pm2 && end <= start && end < 720) end += 720
  }
  return start >= 1440 || (end !== null && (end <= start || end > 1440)) ? null : { start, end }
}
/** after: 바로 앞에서 날짜를 읽었다. 그러면 '3点'처럼 다른 뜻도 있는 말도 시각이다 */
export function readLocalTime(text: string, after: boolean): TimeRead | null {
  const at = ready()
  if (!at) return null
  for (const re of at.clocks.slice(0, 2)) {
    const m = re.exec(text)
    const g = m?.groups
    if (!m || !g || at.words.vague?.(g['all']!, g)) continue
    const loose = !!at.words.tight && !m.index && !after && !g['am'] && !g['pm'] && !/[\s、，,]$/.test(m[0])
    const span = loose ? null : spanOf(g, !at.words.tight)
    if (span) return { ...span, rest: text.replace(re, '').trim(), cut: m.index ? 0 : m[0].length }
  }
  return null
}
/** 시각만 적은 글 */
export function onlyLocalTime(text: string): { start: number; end: number | null } | null {
  const at = ready()
  const g = at?.clocks[2].exec(text)?.groups
  return at && g ? spanOf(g, !at.words.tight) : null
}
/** 맨 앞에 적은 반복. rule은 저장하는 글(한국어)이다 */
export function readLocalRepeat(text: string): { rule: string; cut: number } | null {
  for (const { re, rule } of ready()?.repeats ?? []) {
    const m = re.exec(text)
    const found = m && rule(m.slice(1))
    if (found) return { rule: found, cut: m[0].length }
  }
  return null
}
