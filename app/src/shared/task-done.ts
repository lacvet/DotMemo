/**
 * 할 일을 끝낸 날. 할 일의 이름 바로 뒤, 맡긴 사람·시간·반복 규칙·기한의 앞에 적는다: `- [x] 업체 전화 ✅ 2026-12-23 @정서연 14:00 >2026-12-25`
 * 구버전은 날짜와 사람, 시간을 그대로 읽고 이 표시는 이름의 일부로 보인다.
 */
import { stripMarks } from './project-line'
import { placeMarks, taskParts } from './task-time'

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
    const before = text.slice(0, from)
    // 프로젝트 표시는 ✅의 앞뒤 어디에 적었어도 이름이 아니다
    if (before.trim() && doneAt(stripMarks(before + text.slice(to))) <= stripMarks(before).length) return { from, to, on: m[1]! }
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
  if (!on) return bare
  // 뒤에 적은 프로젝트 표시는 이름 바로 뒤로 옮긴 다음 적는다. 그래야 5.28.0도 끝낸 날을 읽는다
  const line = placeMarks(bare)
  const at = doneAt(line)
  return `${line.slice(0, at)} ✅ ${on}${line.slice(at)}`
}
