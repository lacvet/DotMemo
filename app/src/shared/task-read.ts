/** 할 일 글의 끝에서 사람, 시간, 반복 규칙, 쉬는 날 표시를 읽는다. 프로젝트 표시를 모르는 5.28.0이 읽는 그대로다 */
import { canShift, readShift, repeatRule } from './repeat'
import type { TaskParts } from './task-time'

export const TIME = /^(.+?) +((?:[01]?\d|2[0-3]):[0-5]\d)(?: ?[-~–] ?((?:[01]?\d|2[0-3]):[0-5]\d|24:00))?$/
export const NAME = '[\\p{L}][\\p{L}\\p{N}._-]{0,29}'
export const PERSON = new RegExp(`^(.+?) +@(${NAME})$`, 'u')
export const toMinutes = (t: string): number => Number(t.slice(0, t.indexOf(':'))) * 60 + Number(t.slice(-2))

/** 5.28.0이 읽는 그대로다. 표시를 모르는 버전이 같은 글에서 같은 것을 읽어야 한다 */
export function readParts(text: string): TaskParts {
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
