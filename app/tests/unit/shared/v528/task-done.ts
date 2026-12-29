// 5.28.0(d8951fb3)의 app/src/shared/task-done.ts 그대로. 가져오는 곳만 고쳤다
/**
 * 할 일을 끝낸 날. 할 일의 이름 바로 뒤, 맡긴 사람·시간·반복 규칙·기한의 앞에 적는다: `- [x] 업체 전화 ✅ 2026-12-23 @정서연 14:00 >2026-12-25`
 * 구버전은 날짜와 사람, 시간을 그대로 읽고 이 표시는 이름의 일부로 보인다.
 */
import { taskParts } from './task-time'

const MARK = /[ \t]+✅\uFE0F? ?(\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01]))(?=\s|\\?$)/g

/** 끝낸 날을 넣을 자리. 줄 끝의 '\'는 줄바꿈 표시라 그 앞에 둔다 */
export function doneAt(text: string): number {
  const { head } = taskParts(text)
  const breaks = head.length === text.length && /\\+$/.exec(head)?.[0].length
  return breaks && breaks % 2 ? head.slice(0, -1).trimEnd().length : head.length
}
/** 끝낸 날이 적힌 자리(앞의 빈칸 포함). 뒤에 이름이 이어지면 사용자가 쓴 글이므로 읽지 않는다 */
export function doneSpan(text: string): { from: number; to: number; on: string } | null {
  if (!text.includes('✅')) return null
  for (const m of [...text.matchAll(MARK)].reverse()) {
    const [from, to] = [m.index, m.index + m[0].length]
    if (text.slice(0, from).trim() && doneAt(text.slice(0, from) + text.slice(to)) <= from) return { from, to, on: m[1]! }
  }
  return null
}
/** 할 일 글(기한 제외)에서 끝낸 날을 뗀다. 나머지 글자는 그대로 둔다 */
export function readDone(text: string): { text: string; on: string | null } {
  let on: string | null = null
  for (let s = doneSpan(text); s; s = doneSpan(text)) {
    on ??= s.on
    text = text.slice(0, s.from) + text.slice(s.to)
  }
  return { text, on }
}
/** 끝낸 날을 적거나(on) 뺀(null) 할 일 글(기한 제외). 이미 적은 날짜는 바꾸고, 나머지 글자는 그대로 둔다 */
export function putDone(text: string, on: string | null): string {
  const bare = readDone(text).text
  const at = doneAt(bare)
  return on ? `${bare.slice(0, at)} ✅ ${on}${bare.slice(at)}` : bare
}
