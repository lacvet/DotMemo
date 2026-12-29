/** 본문에서 체크리스트 줄을 찾는다 */
import { type Msg, trLater } from './i18n'
import { putDone, readDone } from './task-done'
import { personLabel, taskParts } from './task-time'
import { plainInline } from './text'

/** 머리(글머리와 여는 괄호), 표시, 사이, 내용, 꼬리(\r 포함). 글머리표 목록은 날짜를 붙이면 구버전도 읽을 수 있는 모양만 받는다. 번호 목록은 구버전이 읽지 않는다 */
export const LINE = /^([ \t]*(?:[-*+]|\d+[.)]) )\[([ xX])\](\s+)(\S.*?)(\s*)$/
export const DUE = /^(.+?)\s+>(\d{4}-\d{2}-\d{2})$/
const FENCE = /^[ \t]*((?:(?:[-*+]|\d+[.)])[ \t]+)*)(`{3,}|~{3,})(.*)$/

export interface TaskLine {
  line: number
  /** 기한과 끝낸 날을 뺀 글 */
  text: string
  due: string | null
  done: boolean
  /** 끝낸 날. 적혀 있지 않으면 null */
  doneOn: string | null
}

/** 코드 블록 밖의 줄만 차례로 넘긴다. 끝까지 닫히지 않은 코드 블록이 있으면 그 표시를 돌려준다 */
export function eachLine(content: string, visit: (raw: string, line: number) => void): string | null {
  let fence: string | null = null
  content.split('\n').forEach((raw, i) => {
    const [, list, mark, rest] = FENCE.exec(raw.trimEnd()) ?? []
    if (fence) {
      if (mark && !list && mark[0] === fence[0] && mark.length >= fence.length && !rest) fence = null
    } else if (mark && !(mark[0] === '`' && rest!.includes('`'))) fence = mark
    else visit(raw, i)
  })
  return fence
}

export function scanTasks(content: string): TaskLine[] {
  const out: TaskLine[] = []
  eachLine(content, (raw, line) => {
    const m = LINE.exec(raw)
    if (!m || /^>\d{4}-\d{2}-\d{2}$/.test(m[4]!)) return
    const d = DUE.exec(m[4]!)
    const done = m[2] !== ' '
    const { text, on } = readDone(d ? d[1]! : m[4]!)
    // 예전 버전에서 완료를 취소하면 끝낸 날이 남는다. 끝나지 않은 일의 날짜는 쓰지 않는다
    out.push({ line, text, due: d ? d[2]! : null, done, doneOn: done ? on : null })
  })
  return out
}

/** 할 일 줄의 내용(기한 포함)에 끝낸 날을 적거나(on) 뺀다(null) */
export function markDone(body: string, on: string | null): string {
  const text = DUE.exec(body)?.[1] ?? body
  return putDone(text, on) + body.slice(text.length)
}
/**
 * 기울인 글의 *와 _. 굵게와 달리 곱하기나 파일 이름에도 쓰는 글자라, 앞이 비었고 뒤에 글자가 바로 붙지 않은 짝만 뺀다.
 * 할 일의 이름은 여러 곳에서 서로 맞춰 보므로 plainInline에는 넣지 않고 보이는 줄에서만 뺀다
 */
const SLANT = /(^|[\s([{'"‘“·,.:;])(?:\*(?=[^\s*])([^*]*[^\s*])\*(?![\w*])|_(?=[^\s_])([^_]*[^\s_])_(?![\p{L}\p{N}_]))/gu
/** 목록과 검색 결과에 보일 한 줄. 할 일이면 끝낸 날도 뺀다 */
export function plainLine(line: string): string {
  const m = line.includes('✅') ? LINE.exec(line) : null
  return plainInline(m ? `${m[1]}[${m[2]}]${m[3]}${markDone(m[4]!, null)}` : line).replace(SLANT, (_, before: string, a?: string, b?: string) => before + (a ?? b))
}
/** 다른 앱(Obsidian Tasks)이 할 일 줄에 적는 날짜. 📅 마감, ⏳ 예정, 🛫 시작 */
export const OTHER_DATE = /(📅|⏳|🛫)\uFE0F? ?(\d{4}-\d{2}-\d{2})/gu
export const OTHER_KIND: Record<string, Msg> = { '📅': trLater('마감'), '⏳': trLater('예정@@할 일'), '🛫': trLater('시작') }
/** 목록의 미리 보기 한 줄. 할 일의 날짜는 목록이 따로 보이므로 빼고, 맡긴 사람은 읽는 이름으로 적는다 */
export function previewLine(line: string): string {
  const text = plainLine(line)
  if (!LINE.test(line)) return text
  const bare = text.replace(DUE, '$1').replace(OTHER_DATE, '').replace(/\s+/g, ' ').trim()
  const { person } = taskParts(bare)
  return person ? bare.replace(`@${person}`, `@${personLabel(person)}`) : bare
}
