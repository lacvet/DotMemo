/** 편집기의 할 일 줄에 적은 끝낸 날(shared/task-done.ts) */
import type { Node as PMNode } from '@tiptap/pm/model'
import { doneSpan } from '../../../../../shared/task-done'
import { markDone } from '../../../../../shared/task-scan'

const DUE = /\s+>\d{4}-\d{2}-\d{2}\s*$/
/** 첫 줄의 글(기한 제외). 글자 자리가 문단 안의 자리와 같다. 꾸민 글과 링크에 든 '@이름'이나 시간은 이름의 일부이므로 가린다 */
export function taskLine(p: PMNode): string {
  let out = ''
  let end = false
  p.forEach((c) => {
    end ||= c.type.name === 'hardBreak'
    if (!end) out += c.isText && c.marks.every((m) => m.type.name === 'src') ? c.text! : '\ufffc'.repeat(c.nodeSize)
  })
  return out.replace(DUE, '').trimEnd()
}
/** 끝낸 날의 자리(문단 안의 위치, 앞의 빈칸 포함) */
export const doneIn = (p: PMNode): ReturnType<typeof doneSpan> => doneSpan(taskLine(p))
/** 끝낸 날을 뺀 문단 */
export function withoutDone(p: PMNode): PMNode {
  for (let s = doneIn(p); s; s = doneIn(p)) p = p.copy(p.content.cut(0, s.from).append(p.content.cut(s.to)))
  return p
}
/** was를 raw로 적었을 때, 끝낸 날만 다른 now의 원문. 나머지 글자는 그대로 둔다. 다른 것도 바뀌었으면 null */
export function redate(raw: string, was: PMNode, now: PMNode): string | null {
  if (was.type.name !== 'paragraph' || !withoutDone(was).content.eq(withoutDone(now).content)) return null
  const [, body, rest] = /^(.*?)([ \t]*(?:[\r\n][\s\S]*)?)$/.exec(raw) ?? []
  return body ? markDone(body, doneIn(now)?.on ?? null) + rest : null
}
