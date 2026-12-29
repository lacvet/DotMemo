// 5.28.0(d8951fb3)의 app/src/shared/task-time.ts 그대로. 가져오는 곳만 고쳤다
/**
 * 할 일의 시간과 맡긴 사람. 할 일 글의 끝, 반복 규칙과 날짜의 앞에 적는다: `- [ ] 업체 전화 @정서연 14:00-15:00 (매주 금) >2026-12-25`
 * 구버전은 줄 끝의 날짜만 읽으므로 나머지는 그냥 글자로 보인다.
 */
import { sentences, tr } from '../../../../src/shared/i18n'
import { canShift, readShift, repeatRule, SHIFTS, type Shift } from './repeat'

const TIME = /^(.+?) +((?:[01]?\d|2[0-3]):[0-5]\d)(?: ?[-~–] ?((?:[01]?\d|2[0-3]):[0-5]\d|24:00))?$/
const NAME = '[\\p{L}][\\p{L}\\p{N}._-]{0,29}'
const PERSON = new RegExp(`^(.+?) +@(${NAME})$`, 'u')
/** 끝나는 시간을 적지 않은 일이 차지하는 분 */
export const DEFAULT_MINUTES = 60

export const toMinutes = (t: string): number => Number(t.slice(0, t.indexOf(':'))) * 60 + Number(t.slice(-2))
export const toClock = (m: number): string => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

export interface TaskParts {
  /** 사람, 시간, 반복 규칙, 쉬는 날 표시를 뺀 글. 화면에 보일 이름 */
  name: string
  /** 이름과 쉬는 날 표시. 5.20까지의 버전이 이름으로 보는 글이라, 끝낸 날을 적을 자리와 순서를 찾는 열쇠는 이것으로 정한다 */
  head: string
  /** 맡긴 사람. '@'는 뺀다 */
  person: string | null
  /** 0시부터 센 분. 시간을 적지 않았으면 null */
  start: number | null
  /** 끝나는 시간을 적었을 때만 */
  end: number | null
  rule: string | null
  /** 정한 날이 쉬는 날일 때 할 일. 표시가 없으면 null */
  shift: Shift | null
}
export function taskParts(text: string): TaskParts {
  const rule = repeatRule(text)
  const name = (rule && text.slice(0, text.lastIndexOf('(')).trimEnd()) || text
  const out: TaskParts = { name, head: name, person: null, start: null, end: null, rule, shift: null }
  // 사람과 시간은 어느 쪽을 먼저 적어도 읽는다
  for (;;) {
    const t = out.start === null ? TIME.exec(out.name) : null
    const end = t?.[3] ? toMinutes(t[3]) : null
    // 끝이 시작보다 빠르면 시간을 적은 것이 아니다
    if (t && (end === null || end > toMinutes(t[2]!))) Object.assign(out, { name: t[1]!, start: toMinutes(t[2]!), end })
    else {
      const p = out.person === null ? PERSON.exec(out.name) : null
      if (!p) break
      Object.assign(out, { name: p[1]!, person: p[2]! })
    }
  }
  out.head = out.name
  return rule && canShift(rule) ? Object.assign(out, readShift(out.name)) : out
}
const join = (p: TaskParts): string => `${p.head}${p.person ? ` @${p.person}` : ''}${p.start === null ? '' : ` ${toClock(p.start)}${p.end === null ? '' : `-${toClock(p.end)}`}`}${p.rule ? ` (${p.rule})` : ''}`
/** 시간을 넣거나(start) 뺀(null) 할 일 글. 나머지 글자는 그대로 둔다 */
export const withTime = (text: string, start: number | null, end: number | null = null): string => join({ ...taskParts(text), start, end })
/** 맡긴 사람을 넣거나 뺀(null) 할 일 글 */
export const withPerson = (text: string, person: string | null): string => join({ ...taskParts(text), person })
/** 쉬는 날 표시를 넣거나 뺀(null) 할 일 글 */
export function withShift(text: string, shift: Shift | null): string {
  const p = taskParts(text)
  return join({ ...p, head: shift ? `${p.name} (${SHIFTS[shift]})` : p.name })
}
/** 본문에 적을 수 있게 다듬는다. '@김 대리' → '김_대리'. 예전 버전도 '_'를 이름으로 읽는다. 쓸 수 없으면 null */
export function personName(input: string): string | null {
  const t = input.normalize('NFC').replace(/^\s*@/, '').trim().replace(/\s+/g, '_')
  return new RegExp(`^${NAME}$`, 'u').test(t) ? t : null
}
/** 화면에 보일 이름. '김_대리' → '김 대리'. 'kim_sj' 같은 아이디는 그대로 둔다 */
export const personLabel = (name: string): string => (/\p{Script=Hangul}/u.test(name) ? name.replace(/_+/g, ' ').trim() : name)
/** '김 대리', '김대리', '김_대리'를 같은 사람으로 본다 */
export const personKey = (name: string): string => name.normalize('NFC').toLowerCase().replace(/^\s*@/, '').replace(/[\s_]+/g, '')
/** '10분 뒤 14:00', 시작했으면 '지금 14:00' */
export function soonLabel(start: string, now = Date.now()): string {
  const t = new Date(start)
  const left = Math.ceil((t.getTime() - now) / 60_000)
  return `${left > 0 ? tr('{n}분 뒤', { n: left }) : tr('지금')} ${toClock(t.getHours() * 60 + t.getMinutes())}`
}
/** '1시간 30분' */
export function spanLabel(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return sentences(h && tr('{h}시간', { h }), m && tr('{m}분', { m })) || tr('{m}분', { m: 0 })
}

export interface Block<T> {
  item: T
  start: number
  end: number
  /** 겹치는 일끼리 나란히 놓을 자리 */
  col: number
  cols: number
}
/** 겹치는 일은 폭을 나눠 나란히 둔다 */
export function layoutBlocks<T>(items: readonly { item: T; start: number; end: number }[]): Block<T>[] {
  const out: Block<T>[] = []
  let group: Block<T>[] = []
  let until = -1
  const close = (): void => {
    const cols = Math.max(0, ...group.map((b) => b.col)) + 1
    for (const b of group) b.cols = cols
    out.push(...group)
    group = []
  }
  for (const x of [...items].sort((a, b) => a.start - b.start || b.end - a.end)) {
    if (x.start >= until) close()
    const busy = new Set(group.filter((b) => b.end > x.start).map((b) => b.col))
    let col = 0
    while (busy.has(col)) col++
    group.push({ ...x, col, cols: 1 })
    until = Math.max(until, x.end)
  }
  close()
  return out
}
/** from부터 to 사이에서 비어 있는 분 */
export function freeMinutes(items: readonly { start: number; end: number }[], from: number, to: number): number {
  let free = 0
  let at = from
  for (const x of [...items].sort((a, b) => a.start - b.start)) {
    if (x.start > at) free += Math.min(x.start, to) - at
    at = Math.max(at, Math.min(x.end, to))
    if (at >= to) break
  }
  return Math.max(0, free + Math.max(0, to - at))
}
