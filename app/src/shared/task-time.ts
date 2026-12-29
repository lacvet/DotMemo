/**
 * 할 일의 시간과 맡긴 사람. 할 일 글의 끝, 반복 규칙과 날짜의 앞에 적는다: `- [ ] 업체 전화 @정서연 14:00-15:00 (매주 금) >2026-12-25`
 * 구버전은 줄 끝의 날짜만 읽으므로 나머지는 그냥 글자로 보인다.
 */
import { sentences, tr } from './i18n'
import { findMarks, knownMarks, type Mark, type ProjectMarks, stripMarks } from './project-line'
import { readShift, repeatRule, SHIFTS, type Shift } from './repeat'
import { NAME, PERSON, readParts as read, TIME, toMinutes } from './task-read'

export { toMinutes }

/** 끝나는 시간을 적지 않은 일이 차지하는 분 */
export const DEFAULT_MINUTES = 60

export const toClock = (m: number): string => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

export interface TaskParts {
  /** 사람, 시간, 반복 규칙, 쉬는 날 표시, 프로젝트 표시를 뺀 글. 화면에 보일 이름 */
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
  /** 줄에 적은 프로젝트. 적었을 때만 있다. 윗줄과 제목에서 따라온 것은 project-scope가 본다 */
  project?: string
}
/** 글 끝의 `#…` 하나. 태그처럼 글자나 `_`가 있어야 한다 */
const TAIL_TAG = /^(.*?\S)([ \t]+)#(?=[^\s#]*[\p{L}_])[^\s#]+$/u
/** 글 끝의 끝낸 날(shared/task-done이 적는 모양) */
const DONE_TAIL = /[ \t]+✅\uFE0F? ?\d{4}-\d{2}-\d{2}$/
/** 끝에서 읽을 것(반복 규칙, 시간, 사람, 끝낸 날, 쉬는 날 표시) 하나를 뗀 길이. 없으면 null */
function partAt(text: string): number | null {
  if (repeatRule(text)) return text.slice(0, text.lastIndexOf('(')).trimEnd().length || null
  const t = TIME.exec(text)
  if (t && (!t[3] || toMinutes(t[3]) > toMinutes(t[2]!))) return t[1]!.length
  const person = PERSON.exec(text)
  if (person) return person[1]!.length
  return (DONE_TAIL.exec(text)?.index || null) ?? readShift(text)?.name.length ?? null
}
/** 사람, 시간, 반복 규칙, 끝낸 날, 쉬는 날 표시에 꼭 드는 글자. 표시 앞에 이것이 없으면 옮길 것이 없다 */
const READABLE = /[@:(✅]/
/**
 * 사람이나 시간 뒤에 적은 프로젝트 표시를 이름 바로 뒤로 옮긴 글. 5.28.0은 줄 끝에서부터 읽으므로 이 자리여야 사람과 시간을 읽는다.
 * 앱은 늘 이 자리에 적는다. 사용자가 뒤에 적은 줄은 이 모양으로 읽고, 다시 적을 때 이 모양이 된다. 옮길 것이 없으면 받은 글 그대로다
 */
export function placeMarks(text: string, marks: ProjectMarks = knownMarks(), found = findMarks(text, marks)): string {
  if (!found.length || !READABLE.test(text.slice(0, found.at(-1)!.from))) return text
  const breaks = /\\*$/.exec(text)![0]
  const body = text.slice(0, text.length - breaks.length)
  const tags: Mark[] = []
  let end = body.length
  for (;;) {
    const s = body.slice(0, end)
    const tag = TAIL_TAG.exec(s)
    if (tag) {
      tags.unshift({ from: tag[1]!.length + tag[2]!.length, to: end, id: '' })
      end = tag[1]!.length
      continue
    }
    const cut = partAt(s)
    if (cut === null) break
    end = cut
  }
  // 이름에 바로 이어 적은 것은 제자리다. 그 뒤의 것 가운데 표시가 있으면 함께 적은 태그까지 옮긴다
  let at = end
  const late: Mark[] = []
  for (const t of tags)
    if (!body.slice(at, t.from).trim()) at = t.to
    else late.push(t)
  const known = new Set(found.map((m) => m.from))
  if (!late.some((t) => known.has(t.from))) return text
  let rest = body
  for (const t of [...late].reverse()) rest = rest.slice(0, t.from).trimEnd() + rest.slice(t.to)
  return `${rest.slice(0, at)}${late.map((t) => ` ${body.slice(t.from, t.to)}`).join('')}${rest.slice(at)}${breaks}`
}
export function taskParts(text: string, marks: ProjectMarks = knownMarks()): TaskParts {
  const found = findMarks(text, marks)
  if (!found.length) return read(text)
  const p = read(placeMarks(text, marks, found))
  return Object.assign(p, { name: stripMarks(p.name, marks) || p.name, project: found[0]!.id })
}
const join = (p: TaskParts): string => `${p.head}${p.person ? ` @${p.person}` : ''}${p.start === null ? '' : ` ${toClock(p.start)}${p.end === null ? '' : `-${toClock(p.end)}`}`}${p.rule ? ` (${p.rule})` : ''}`
/** 시간을 넣거나(start) 뺀(null) 할 일 글. 나머지 글자는 그대로 둔다 */
export const withTime = (text: string, start: number | null, end: number | null = null): string => join({ ...taskParts(text), start, end })
/** 맡긴 사람을 넣거나 뺀(null) 할 일 글 */
export const withPerson = (text: string, person: string | null): string => join({ ...taskParts(text), person })
/** 쉬는 날 표시를 넣거나 뺀(null) 할 일 글 */
export function withShift(text: string, shift: Shift | null): string {
  const p = taskParts(text)
  // 화면의 이름이 아니라 적힌 이름에 붙인다. 표시는 남는다
  const name = p.shift ? readShift(p.head)!.name : p.head
  return join({ ...p, head: shift ? `${name} (${SHIFTS[shift]})` : name })
}
/** 표시(`#…`)가 없는 할 일 글의 이름 바로 뒤에 표시를 적는다. 쉬는 날 표시, 끝낸 날, 사람, 시간, 반복 규칙의 앞이다 */
export function putMark(bare: string, mark: string): string {
  // 이름 뒤에는 쉬는 날 표시와 끝낸 날이 차례로 올 수 있다. 그 앞에 적는다
  const head = read(bare).head.replace(DONE_TAIL, '')
  const at = readShift(head)?.name.length ?? head.length
  return `${bare.slice(0, at)} ${mark}${bare.slice(at)}`
}
/** 프로젝트를 정하거나 바꾸거나 뺀(null) 할 일 글. 적을 수 없는 프로젝트면 그대로 둔다 */
export function withProject(text: string, project: string | null, marks: ProjectMarks = knownMarks()): string {
  const mark = project === null ? '' : marks.markFor(project)
  if (mark === null) return text
  const bare = stripMarks(text, marks)
  return mark ? putMark(bare, mark) : bare
}
/** 쉬는 날 표시를 끼울 자리(받은 글 기준). 표시를 사람이나 시간 뒤에 적은 줄은 이름 뒤에 표시가 없으므로 이름의 끝이다 */
export function headEnd(text: string, marks: ProjectMarks = knownMarks()): number {
  const placed = placeMarks(text, marks)
  if (placed === text) return taskParts(text, marks).head.length
  let n = 0
  while (n < text.length && text[n] === placed[n]) n++
  return text.slice(0, n).trimEnd().length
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
