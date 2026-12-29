/** 본문의 할 일 줄에 적은 '내일 14시'를 읽는다. 스스로 고치지 않고, 사용자가 고를 때만 바꾼다 */
import { closeHistory } from '@tiptap/pm/history'
import type { Node as PMNode } from '@tiptap/pm/model'
import type { EditorState } from '@tiptap/pm/state'
import type { EditorView } from '@tiptap/pm/view'
import { parseDateWords, readQuickTask, type QuickRead } from '../../../../shared/quick-task'
import { SHIFTS, type Shift } from '../../../../shared/repeat'
import { doneSpan } from '../../../../shared/task-done'
import { stripMarks } from '../../../../shared/project-line'
import { repeatLabel } from '../../../../shared/task-repeat'
import { DUE } from '../../../../shared/task-scan'
import { headEnd, putMark, taskParts, toClock } from '../../../../shared/task-time'
import { friendlyDate, localDate } from '../../lib/format'
import { workDaysNow } from '../../lib/workdays'

/** 할 일 화면이 읽는 모양(shared/task-scan.ts)인가: 상자 밖에 있는 체크리스트의 첫 문단 */
export function isTask(doc: PMNode, pos: number): boolean {
  const $p = doc.resolve(pos)
  if ($p.parent.type.name !== 'listItem' || $p.index() !== 0 || $p.parent.attrs['checked'] === null || !['bulletList', 'orderedList'].includes($p.node(-1).type.name)) return false
  for (let k = 1; k < $p.depth; k++) if (['blockquote', 'callout'].includes($p.node(k).type.name)) return false
  return true
}

export interface LineRead extends QuickRead {
  /** 첫 글자의 자리 */
  start: number
  /** '14:00', '14:00-15:30'. 읽은 시간이 없으면 빈 글 */
  clock: string
  /** '내일 14:00', '매주 금 14:00'. 읽은 날짜가 없으면 빈 글 */
  label: string
}
/** 커서가 있는 할 일의 첫 줄에서 end 앞까지를 읽는다. 읽은 날짜나 시간이 없으면 null */
export function readLine(s: EditorState, end: number): LineRead | null {
  const $end = s.doc.resolve(end)
  const p = $end.parent
  if (p.type.name !== 'paragraph' || !isTask(s.doc, $end.before())) return null
  const text = (from: number, to: number): string => p.textBetween(from, to, undefined, '\ufffc')
  const raw = text(0, $end.parentOffset)
  // 날짜는 줄 끝에 적어야 하므로 뒤에 다른 글이 있거나 이미 날짜를 적었으면 읽지 않는다
  if (!/^\s*(?:>\S*\s*)?$/.test(text($end.parentOffset, p.content.size)) || /(?:^|\s)>\S*\s*$/.test(stripMarks(raw).trimEnd())) return null
  // 완료를 취소하고 남은 '✅ 2026-12-23'은 기한이 아니다
  if (doneSpan(raw.trimEnd())) return null
  let broken = false
  p.forEach((c, at) => void (c.type.name === 'hardBreak' && at < $end.parentOffset && (broken = true)))
  if (broken) return null
  const read = readQuickTask(raw, localDate(), workDaysNow())
  const kept = read.keep.map((i) => raw[i]).join('')
  // 바꿀 것이 없거나, 남는 글이 없거나, 날짜와 시간만 적은 줄이면 할 일의 이름을 알 수 없다
  if ((!read.due && read.text === raw.trim()) || !kept.trim() || parseDateWords(kept)) return null
  const { start, end: to, ...parts } = taskParts(read.text)
  if (!read.due && start === null) return null
  const from = $end.start()
  const code = s.schema.marks['code']!
  if (gaps(read.keep, raw).some(([a, b]) => s.doc.rangeHasMark(from + a, from + b, code))) return null
  const clock = start === null ? '' : `${toClock(start)}${to === null ? '' : `-${toClock(to)}`}`
  return { ...read, start: from, clock, label: read.due ? `${repeatLabel(parts) || friendlyDate(read.due)} ${clock}`.trim() : '' }
}
/** 뺄 범위. 남는 글자 사이의 공백은 그대로 둔다 */
function gaps(keep: readonly number[], raw: string): [number, number][] {
  const out: [number, number][] = keep[0] ? [[0, keep[0]]] : []
  for (let i = 1; i < keep.length; i++) if (raw.slice(keep[i - 1]! + 1, keep[i]).trim()) out.push([keep[i - 1]! + 1, keep[i]!])
  out.push([keep.at(-1)! + 1, raw.length])
  return out
}
/** 줄 끝에 반복 규칙과 첫 날짜를 적고, 쉬는 날 표시는 할 일의 이름 바로 뒤에 둔다. from은 '>'의 자리 */
export function putRepeat(v: EditorView, rule: string, shift: Shift | null, first: string, from: number, to: number): void {
  const { doc, schema, tr } = v.state
  const $from = doc.resolve(from)
  const line = $from.parent.textBetween(0, $from.parentOffset, '\ufffc', '\ufffc')
  // 앞 글자의 굵은 글씨나 코드를 물려받으면 규칙으로 읽히지 않으므로 꾸밈 없는 글로 넣는다
  tr.replaceWith(from, to, schema.text(`(${rule}) >${first}`))
  if (shift) tr.insert($from.start() + headEnd(`${line.trimEnd()} (${rule})`), schema.text(` (${SHIFTS[shift]})`))
  v.dispatch(tr.scrollIntoView())
}
/** 읽은 말을 빼고 줄 끝에 시간과 날짜를 적는다. from은 '>'의 자리, to는 바꿔 넣을 끝. 남는 글의 꾸밈은 그대로다 */
export function applyLine(v: EditorView, due: string, from: number, to: number): void {
  const read = readLine(v.state, from)
  if (!read) return
  const { doc, schema } = v.state
  const cuts = gaps(read.keep, doc.textBetween(read.start, from, undefined, '\ufffc'))
  const last = cuts.pop()!
  // 이어서 되돌리기 한 번으로 돌아가도록 앞의 입력과 나눈다
  const tr = closeHistory(v.state.tr).replaceWith(read.start + last[0], to, schema.text(`${read.tail} >${due}`))
  for (const [a, b] of cuts.reverse()) tr.delete(read.start + a, read.start + b)
  v.dispatch(tr.scrollIntoView())
}
/**
 * 목록에서 고른 프로젝트 표시를 적는다. from..to는 친 '#…'이다.
 * 날짜는 줄 끝에 있어야 읽히므로, 날짜 뒤에서 고르면 표시는 다른 곳에서 적을 때처럼 할 일의 이름 뒤에 둔다
 */
export function putProject(v: EditorView, mark: string, from: number, to: number): void {
  const { doc, tr } = v.state
  const $from = doc.resolve(from)
  const p = $from.parent
  const before = p.textBetween(0, $from.parentOffset, undefined, '\ufffc').trimEnd()
  const name = /^\s*$/.test(p.textBetween(doc.resolve(to).parentOffset, p.content.size)) && isTask(doc, $from.before()) ? DUE.exec(before)?.[1] : undefined
  if (name === undefined) {
    v.dispatch(tr.insertText(`${mark} `, from, to).scrollIntoView())
    return
  }
  const at = putMark(name, mark).indexOf(` ${mark}`)
  // 친 글과 그 앞의 빈칸을 지우고 이름 뒤에 적는다. 커서는 줄 끝에 남는다
  tr.delete($from.start() + before.length, to).insertText(` ${mark}`, $from.start() + at)
  v.dispatch(tr.scrollIntoView())
}
