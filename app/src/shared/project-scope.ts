/** 본문의 줄마다 어느 프로젝트의 일인지. 줄에 적은 것, 들여 쓴 윗줄, 그 위의 제목 차례로 본다. 없으면 기록의 프로젝트다 */
import { findMarks, knownMarks, type ProjectMarks } from './project-line'
import { eachLine } from './task-scan'

const HEADING = /^ {0,3}(#{1,6})(?:[ \t]|$)/
/** 들여쓴 폭. 탭은 4칸 단위로 센다 */
function indent(line: string): number {
  let n = 0
  for (const c of line) {
    if (c === ' ') n++
    else if (c === '\t') n += 4 - (n % 4)
    else break
  }
  return n
}

/** 줄 번호(0부터) → 프로젝트. 표시를 따르지 않는 줄은 담지 않는다. 코드 블록 안은 읽지 않는다 */
export function lineProjects(content: string, marks: ProjectMarks = knownMarks()): Map<number, string> {
  const out = new Map<number, string>()
  if (marks.empty || !content.includes('#')) return out
  const heads: { level: number; id: string | undefined }[] = []
  const above: { width: number; id: string | undefined }[] = []
  eachLine(content, (raw, i) => {
    if (!raw.trim()) return
    const own = raw.includes('#') ? findMarks(raw, marks)[0]?.id : undefined
    const level = HEADING.exec(raw)?.[1]?.length
    if (level) {
      while (heads.length && heads.at(-1)!.level >= level) heads.pop()
      const id = own ?? heads.at(-1)?.id
      heads.push({ level, id })
      above.length = 0
      if (id) out.set(i, id)
      return
    }
    const width = indent(raw)
    while (above.length && above.at(-1)!.width >= width) above.pop()
    const chain = own ?? above.at(-1)?.id
    above.push({ width, id: chain })
    const id = chain ?? heads.at(-1)?.id
    if (id) out.set(i, id)
  })
  return out
}
