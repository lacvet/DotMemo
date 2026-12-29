/**
 * 프로젝트의 이름이나 자리가 바뀌면 이미 적은 `#이름`이 다른 프로젝트로 읽히거나 글자가 된다.
 * 전의 표로 X였던 표시가 뒤의 표에서도 X가 되게 다시 적는다. 고치는 것은 표시의 글자뿐이고 줄바꿈까지 그대로다.
 */
import { findMarks, type Mark, type ProjectMarks } from './project-line'
import { eachLine } from './task-scan'

export interface Rewrite {
  content: string
  changes: { line: number; from: string; to: string; id: string }[]
  /** 그 프로젝트로 읽히는 모양이 없어 그대로 둔 표시의 수 */
  missed: number
}
/** 줄의 표시가 가리키는 프로젝트를 차례로. 두 줄의 뜻이 같은지 견준다 */
const aimed = (marks: readonly Mark[]): string => marks.map((m) => m.id).join()

/** was: 그 줄이 전에 적혔던 모양. 뜻이 같으면 표시의 글자를 새로 짓지 않고 그것을 되살린다 */
export function rewriteMarks(content: string, before: ProjectMarks, after: ProjectMarks, was?: (line: string) => string | undefined): Rewrite {
  const out: Rewrite = { content, changes: [], missed: 0 }
  if (before.empty || !content.includes('#')) return out
  const lines = content.split('\n')
  eachLine(content, (_, i) => {
    let line = lines[i]!
    if (!line.includes('#')) return
    const old = findMarks(line, before)
    if (!old.length) return
    const exact = was?.(line)
    if (exact !== undefined && aimed(findMarks(exact, after)) === aimed(old)) {
      if (exact !== line) out.changes.push({ line: i, from: line, to: exact, id: old[0]!.id })
      lines[i] = exact
      return
    }
    // 뒤에서부터 고쳐 앞의 자리가 그대로 있게 한다
    for (const m of [...old].reverse()) {
      if (findMarks(line, after).some((n) => n.from === m.from && n.to === m.to && n.id === m.id)) continue
      const written = after.markFor(m.id)
      const next = written && line.slice(0, m.from) + written + line.slice(m.to)
      if (next && findMarks(next, after).some((n) => n.from === m.from && n.to === m.from + written.length && n.id === m.id)) {
        out.changes.push({ line: i, from: line.slice(m.from, m.to), to: written, id: m.id })
        line = next
      } else out.missed++
    }
    lines[i] = line
  })
  if (out.changes.length) out.content = lines.join('\n')
  return out
}
