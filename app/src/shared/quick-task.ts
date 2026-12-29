/** 한 줄로 적은 할 일에서 날짜와 시간을 읽는다. 앞이나 끝에 적은 것만 보며, 뜻이 분명한 말만 받는다. */
import { findMarks } from './project-line'
import { canShift, repeatRule, SHIFTS, type Shift } from './repeat'
import { firstDue, WORK_RULES } from './task-repeat'
import { putMark, taskParts, toMinutes, withPerson, withTime } from './task-time'
import { addDays, localDate } from './text'
import { PUBLIC_DAYS, type WorkDays } from './workdays'

const DAYS = '일월화수목금토'
const dow = (d: string): number => new Date(`${d}T00:00:00Z`).getUTCDay()
const real = (y: number, m: number, d: number): string | null => {
  const t = new Date(Date.UTC(y, m - 1, d))
  return t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : null
}
/** 해를 적지 않은 날짜가 이미 지났으면 내년으로 본다 */
function monthDay(m: number, d: number, today: string): string | null {
  const y = Number(today.slice(0, 4))
  const date = real(y, m, d)
  return date && date < today ? real(y + 1, m, d) : date
}
/** 월요일을 한 주의 시작으로 본다 */
const inWeek = (day: string, plus: number, today: string): string => addDays(today, ((DAYS.indexOf(day) + 6) % 7) - ((dow(today) + 6) % 7) + plus * 7)

const RULES: readonly [string, (g: string[], today: string) => string | null][] = [
  ['>?(\\d{4})[-./](\\d{1,2})[-./](\\d{1,2})', ([y, m, d]) => real(Number(y), Number(m), Number(d))],
  ['(\\d{1,2})월 ?(\\d{1,2})일', ([m, d], t) => monthDay(Number(m), Number(d), t)],
  ['(\\d{1,2})/(\\d{1,2})', ([m, d], t) => monthDay(Number(m), Number(d), t)],
  ['(오늘|내일|모레|글피)', ([w], t) => addDays(t, ['오늘', '내일', '모레', '글피'].indexOf(w!))],
  ['(이번|다음|다다음) ?주 ?([일월화수목금토])요일', ([w, d], t) => inWeek(d!, ['이번', '다음', '다다음'].indexOf(w!), t)],
  ['([일월화수목금토])요일', ([d], t) => addDays(t, (DAYS.indexOf(d!) - dow(t) + 7) % 7)],
  ['(\\d{1,3})일 ?(?:뒤|후)', ([n], t) => addDays(t, Number(n))],
  ['(\\d{1,2})주 ?(?:뒤|후)', ([n], t) => addDays(t, Number(n) * 7)],
  ['(일주일) ?(?:뒤|후)', (_g, t) => addDays(t, 7)],
  ['(이달|이번 ?달) ?말', (_g, t) => new Date(Date.UTC(Number(t.slice(0, 4)), Number(t.slice(5, 7)), 0)).toISOString().slice(0, 10)]
]
const TAIL = '(?:까지|에)?'
const COMPILED = RULES.map(([re, f]) => ({ start: new RegExp(`^${re}${TAIL}(?=\\s)\\s+`), end: new RegExp(`\\s+${re}${TAIL}$`), f }))

/** '매주 금요일', '매달 25일', '평일마다'. 앞에 적은 것만 본다 */
const REPEAT = /^(매일|평일(?:마다)?|매주 ?([일월화수목금토])요일|(\d{1,2}) ?(일|주|개월)마다|매[달월] ?(말일|\d{1,2}일)|매년)(?:마다|에)?(?:,(?= ?(?:쉬는|휴일|공휴일)))?\s+(?=\S)/
/** '영업일마다', '매달 마지막 영업일' */
const WORK = /^(?:(?:매 ?)?영업일마다|매[달월] ?(첫|마지막) ?영업일)(?:에)?\s+(?=\S)/
/** 규칙 뒤에 적은 '쉬는 날이면 이전 영업일', '쉬는 날 빼고'. 언제 옮길지 적지 않은 '이전 영업일'은 뜻이 둘이라 받지 않는다 */
const SHIFT = /^(?:쉬는 ?날|공?휴일)(?:이면 ?(?:(이전|앞|전)|다음) ?영업일(?:에|로)?|(?:은|엔|에는)? ?(빼고))\s+(?=\S)/
interface Repeat { rule: string; shift: Shift | null; rest: string; cut: number }
function readRepeat(text: string): Repeat | null {
  const w = WORK.exec(text)
  if (w) {
    const { rule, shift } = WORK_RULES[w[1] === '첫' ? 1 : w[1] ? 2 : 0]!
    return { rule, shift, rest: text.slice(w[0].length), cut: w[0].length }
  }
  const m = REPEAT.exec(text)
  if (!m || Number(m[3] ?? 1) < 1) return null
  const rule = m[2] ? `매주 ${m[2]}` : m[3] ? `${Number(m[3])}${m[4]}마다` : m[5] ? `매달 ${m[5]}` : m[1]!.startsWith('평일') ? '평일마다' : m[1]!
  if (!repeatRule(` (${rule})`)) return null
  const s = canShift(rule) ? SHIFT.exec(text.slice(m[0].length)) : null
  const cut = m[0].length + (s?.[0].length ?? 0)
  return { rule, shift: s && (s[2] ? 'skip' : s[1] ? 'before' : 'after'), rest: text.slice(cut), cut }
}

const CLOCK = '(?:(\\d{1,2}):([0-5]\\d)(?: ?[-~] ?(\\d{1,2}:[0-5]\\d))?|(?:(오전|오후) ?)?(\\d{1,2})시(?: ?(?:(반)|([0-5]?\\d)분))?(?:(?: ?[-~] ?|부터 ?)(?:(오전|오후) ?)?(\\d{1,2})시(?: ?(?:(반)|([0-5]?\\d)분))?)?)'
const CLOCKS = [new RegExp(`\\s+${CLOCK}${TAIL}$`), new RegExp(`^${CLOCK}${TAIL}(?=\\s)\\s+`)]
/** '14:00', '14:00-15:30', '14시 반', '오후 2시', '오후 2시-4시'. 오전·오후 없이 적은 1~6시는 낮으로, 끝 시간은 시작보다 뒤로 본다 */
/** 읽은 말을 뺀 글(rest)과 앞에서 뺀 글자 수(cut)를 함께 돌려준다 */
function readTime(text: string): { start: number; end: number | null; rest: string; cut: number } | null {
  for (const re of CLOCKS) {
    const m = re.exec(text)
    if (!m) continue
    let h = Number(m[1] ?? m[5])
    if (m[4] === '오후' || (!m[4] && m[5] && h >= 1 && h <= 6)) h = h < 12 ? h + 12 : h
    else if (m[4] === '오전' && h === 12) h = 0
    const start = h * 60 + Number(m[2] ?? (m[6] ? 30 : (m[7] ?? 0)))
    let end = m[3] ? toMinutes(m[3]) : null
    if (m[9]) {
      const to = Number(m[9])
      end = (m[8] === '오후' && to < 12 ? to + 12 : to) * 60 + Number(m[10] ? 30 : (m[11] ?? 0))
      if (!m[8] && to < 12 && end <= start) end += 720
    }
    if (h > 23 || (end !== null && (end <= start || end > 1440))) continue
    return { start, end, rest: text.replace(re, '').trim(), cut: m.index ? 0 : m[0].length }
  }
  return null
}

const ONLY_CLOCK = new RegExp(`^${CLOCK}$`)
/** 시간만 적은 글. '14:00', '오후 2시', '9시 반', '14:00-15:30' */
export function parseTimeWords(input: string): { start: number; end: number | null } | null {
  const text = input.replace(/\s+/g, ' ').trim().replace(/^(\d{1,2})(\d{2})$/, '$1:$2')
  return ONLY_CLOCK.test(text) ? readTime(` ${text}`) : null
}

/** 어디에 적어도 되는 '@이름'. '@정서연에게'도 받는다 */
const WHO = /(?:^|\s)@(\p{L}[\p{L}\p{N}._-]{0,29}?)(?:에게|한테|께)?(?=\s|$)/u
export interface QuickRead {
  text: string
  due: string | null
  /** 그대로 남는 글자의 자리(적은 글 기준). 나머지는 읽은 말이라 뺀다 */
  keep: number[]
  /** 남은 글 뒤에 붙는 글: 맡긴 사람, 시간, 반복 규칙 */
  tail: string
}
export const parseQuickTask = (input: string, today = localDate(), cal = PUBLIC_DAYS): { text: string; due: string | null } => {
  const { text, due } = readQuickTask(input, today, cal)
  return { text, due }
}
/** 읽은 결과와 함께, 적은 글에서 무엇을 남기고 무엇을 붙였는지 알려 준다. 본문처럼 꾸밈이 있는 글을 고칠 때 쓴다 */
export function readQuickTask(input: string, today = localDate(), cal = PUBLIC_DAYS): QuickRead {
  // 공백을 하나로 줄인 글과, 그 글자들이 있던 자리
  let all = ''
  let at: number[] = []
  for (let i = 0; i < input.length; i++) {
    const space = /\s/.test(input[i]!)
    if (space && (!all || all.endsWith(' '))) continue
    all += space ? ' ' : input[i]
    at.push(i)
  }
  all = all.trimEnd()
  return readMarked(all, at, today, cal)
}
/** 날짜는 글의 앞이나 끝에서만 읽으므로, 맨 앞이나 맨 끝에 적은 프로젝트 표시는 떼고 읽은 뒤 제자리에 둔다 */
function readMarked(all: string, at: number[], today: string, cal: WorkDays): QuickRead {
  const mark = findMarks(all)[0]
  if (mark && mark.to < all.length && mark.from === 0 && all[mark.to] === ' ') {
    const cut = mark.to + 1
    const r = readMarked(all.slice(cut), at.slice(cut), today, cal)
    return { ...r, text: `${all.slice(0, cut)}${r.text}`, keep: [...at.slice(0, cut), ...r.keep] }
  }
  if (mark && mark.from > 0 && mark.to === all.length) {
    const written = all.slice(mark.from)
    const r = readMarked(all.slice(0, mark.from).trimEnd(), at, today, cal)
    // 읽은 것이 없으면 적은 글 그대로다
    if (r.due === null && !r.tail) return { ...r, text: all, keep: at.slice(0, all.length) }
    return { ...r, text: putMark(r.text, written), tail: ` ${written}${r.tail}` }
  }
  return readWords(all, at, today, cal)
}
function readWords(all: string, at: number[], today: string, cal: WorkDays): QuickRead {
  const read = (from: Parsed, seats: readonly number[], text = from.text): QuickRead => {
    let n = 0
    while (n < from.base.length && from.base[n] === text[n]) n++
    return { text, due: from.due, keep: seats.slice(from.cut, from.cut + n), tail: text.slice(n) }
  }
  const who = WHO.exec(all)
  if (who) {
    const without = all.slice(0, who.index) + all.slice(who.index + who[0].length)
    const rest = without.trim()
    const p = parse(rest, today, cal)
    // 이름만 적었으면 그것이 할 일 글이다
    if (rest && !taskParts(p.text).person) {
      at = [...at.slice(0, who.index), ...at.slice(who.index + who[0].length)].slice(without.length - without.trimStart().length)
      return read(p, at, withPerson(p.text, who[1]!))
    }
  }
  return read(parse(all, today, cal), at)
}
interface Parsed {
  text: string
  due: string | null
  /** 읽은 말을 뺀 글. input의 cut번째 글자부터 이어진 한 토막이다 */
  base: string
  cut: number
}
function parse(input: string, today: string, cal: WorkDays): Parsed {
  let text = input
  let cut = 0
  let time: ReturnType<typeof readTime> = null
  const take = (): void => {
    if (time) return
    time = readTime(text)
    if (time) { text = time.rest; cut += time.cut }
  }
  const done = (due: string | null, again?: Repeat): Parsed => {
    const full = again ? `${text}${again.shift ? ` (${SHIFTS[again.shift]})` : ''} (${again.rule})` : text
    return { text: time ? withTime(full, time.start, time.end) : full, due, base: text, cut }
  }
  const again = readRepeat(text)
  if (again) {
    text = again.rest
    cut += again.cut
    take()
    return done(firstDue(again.rule, again.shift, cal, today), again)
  }
  // '내일 14시 업체 전화'와 '업체 전화 내일 14시'를 모두 읽도록 날짜의 앞뒤로 두 번 찾는다
  take()
  for (const r of COMPILED)
    for (const re of [r.end, r.start]) {
      const m = re.exec(text)
      const due = m && r.f(m.slice(1), today)
      if (!due) continue
      if (!m.index) cut += m[0].length
      text = text.replace(re, '').trim()
      take()
      return done(due)
    }
  return done(null)
}

const WORDS = RULES.map(([re, f]) => ({ re: new RegExp(`^${re}${TAIL}$`), f }))
/** 날짜만 적은 글. '내일', '다음 주 월요일', '3일 뒤' */
export function parseDateWords(input: string, today = localDate()): string | null {
  const text = input.replace(/\s+/g, ' ').trim()
  for (const r of WORDS) {
    const m = r.re.exec(text)
    const date = m && r.f(m.slice(1), today)
    if (date) return date
  }
  return null
}
