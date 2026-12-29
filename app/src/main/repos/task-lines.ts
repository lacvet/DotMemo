/** 본문의 체크리스트 줄을 고친다. 대상이 아닌 줄은 줄바꿈까지 그대로 둔다. */
import { putDone, readDone } from '../../shared/task-done'
import { placeMarks, withProject } from '../../shared/task-time'
import { lineProjects } from '../../shared/project-scope'
import { nextDue } from '../../shared/task-repeat'
import { DUE, eachLine, LINE, markDone, scanTasks, type TaskLine } from '../../shared/task-scan'
import type { TaskChange, TaskRef } from '../../shared/types'
import { PUBLIC_DAYS, type WorkDays } from '../../shared/workdays'

type At = Pick<TaskRef, 'line' | 'text' | 'dueDate' | 'done'>
/** 목록을 읽은 뒤 본문이 바뀌었을 수 있다. 같은 내용 가운데 원래 자리에 가장 가까운 줄을 고른다 */
const nearest = (list: TaskLine[], at: At): TaskLine | undefined =>
  list.filter((t) => t.text === at.text && t.due === at.dueDate).sort((a, b) => Math.abs(a.line - at.line) - Math.abs(b.line - at.line))[0]

/** 완료 표시를 바꾼 줄. 끝내면 끝낸 날(on)을 적고, 취소하면 뺀다. on이 null이면 표시만 바꾼다 */
export const checkLine = (line: string, done: boolean, on: string | null): string =>
  line.replace(LINE, (_, head: string, _mark, gap: string, body: string, tail: string) => `${head}[${done ? 'x' : ' '}]${gap}${markDone(body, done ? on : null)}${tail}`)

/** 할 일 한 줄의 완료 표시나 날짜를 바꾼 본문. on은 끝낸 줄에 적을 날, cal은 반복할 날을 셀 달력. 줄을 찾지 못하면 null */
export function editTaskLine(content: string, at: At, change: TaskChange, on: string | null = null, cal: WorkDays = PUBLIC_DAYS): string | null {
  const was = change.done === undefined ? change.doneOn !== undefined || !!at.done : !change.done
  const t = nearest(scanTasks(content).filter((x) => x.done === was), at)
  if (!t) return null
  const lines = content.split('\n')
  lines[t.line] = lines[t.line]!.replace(LINE, (_, head: string, mark: string, gap: string, body: string, tail: string) => {
    const due = change.due === undefined ? t.due : change.due
    const text = change.text === undefined ? (DUE.exec(body)?.[1] ?? body) : putDone(change.text, t.doneOn)
    // 날짜 앞의 빈칸 수까지 그대로 두려고, 바꿀 것이 없으면 원래 글을 쓴다
    const next = change.due === undefined && change.text === undefined ? body : due ? `${text} >${due}` : text
    return `${head}[${mark}]${gap}${change.doneOn === undefined ? next : markDone(next, change.doneOn)}${tail}`
  })
  if (change.done !== undefined) {
    lines[t.line] = checkLine(lines[t.line]!, change.done, on)
    repeatLine(lines, t.line, change.done, cal)
  }
  return lines.join('\n')
}

/** 반복 할 일을 끝내면 바로 위에 다음 할 일을 둔다(하위 항목은 끝낸 줄에 남는다). 완료를 취소하면 그 줄을 뺀다 */
export function repeatLine(lines: string[], i: number, done: boolean, cal: WorkDays = PUBLIC_DAYS): void {
  const [, head, , gap, body, tail] = LINE.exec(lines[i]!) ?? []
  if (!body) return
  const d = DUE.exec(body)
  const { text } = readDone(d ? d[1]! : body)
  const next = nextDue(text, d ? d[2]! : null, cal)
  if (!next) return
  const cr = (i > 0 ? lines[i - 1]! : lines[i]!).endsWith('\r')
  const made = `${head}[ ]${gap}${placeMarks(text)} >${next}${tail!.replace('\r', '')}${cr ? '\r' : ''}`
  if (!done) {
    if (lines[i - 1] === made) lines.splice(i - 1, 1)
  } else if (!lines.includes(made)) lines.splice(i, 0, made)
}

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

/**
 * 고른 할 일을 원본에서 빼고, 오늘 일지에 넣을 줄을 만든다. due는 지난 기한 대신 적을 날이다. 없으면 기한을 뗀다.
 * 원본에는 체크 상자를 뺀 줄과 링크를 남긴다. remove면 줄을 지우되, 남는 하위 내용이 있으면 그 줄은 흔적으로 남긴다.
 */
export function takeTasks(content: string, picks: readonly At[], o: { today: string; link: string; remove: boolean; due?: string }): { content: string; items: string[]; lines: number[] } {
  const lines = content.split('\n')
  const open = scanTasks(content).filter((t) => !t.done)
  const picked = new Map<number, TaskLine>()
  for (const p of picks) {
    const t = nearest(open.filter((x) => !picked.has(x.line)), p)
    if (t) picked.set(t.line, t)
  }
  const order = [...picked.values()].sort((a, b) => a.line - b.line)
  const items = order.map((t) => {
    // 함께 고른 상위 항목이 있으면 그 아래에 둔다
    let depth = 0
    for (let i = t.line - 1, w = indent(lines[t.line]!); i >= 0 && w > 0; i--) {
      if (!lines[i]!.trim() || indent(lines[i]!) >= w) continue
      w = indent(lines[i]!)
      if (picked.has(i)) depth++
    }
    const due = t.due && t.due >= o.today ? t.due : o.due
    return `${'  '.repeat(depth)}- [ ] ${placeMarks(t.text)}${due ? ` >${due}` : ''}`
  })
  const from = order.map((t) => t.line)
  const gone = new Set<number>()
  for (const t of order.reverse()) {
    let below = t.line + 1
    while (below < lines.length && (gone.has(below) || !lines[below]!.trim())) below++
    if (o.remove && (below >= lines.length || indent(lines[below]!) <= indent(lines[t.line]!))) gone.add(t.line)
    else lines[t.line] = lines[t.line]!.replace(LINE, (_, head: string, _mark, _gap, body: string, tail: string) => `${head}${markDone(body, null)} → ${o.link}${tail}`)
  }
  // 마지막 줄은 비우기만 해서 앞줄의 줄바꿈(CRLF)이 잘리지 않게 한다
  if (gone.delete(lines.length - 1)) lines[lines.length - 1] = ''
  return { content: lines.filter((_, i) => !gone.has(i)).join('\n'), items, lines: from }
}

const ITEM = /^(\s*- \[ \] )(.*?)((?: >\d{4}-\d{2}-\d{2})?)$/
/**
 * 옮긴 줄이 원래 따르던 프로젝트(wanted)를 잇게 한다. 놓일 자리에서 윗줄, 제목, 기록(fallback)을 따라 읽은 프로젝트가 다를 때만 표시를 적는다.
 * 위의 줄부터 정하므로, 윗줄에 적은 것을 따르는 아래 줄에는 또 적지 않는다. place는 항목을 옮길 기록에 넣어 본 본문을 만든다
 */
export function keepProjects(items: readonly string[], wanted: readonly (string | null)[], place: (items: string[]) => string, fallback: string | null): string[] {
  const out = [...items]
  for (let i = 0; i < out.length; i++) {
    const want = wanted[i]
    if (!want) continue
    const tried = place(out.map((x, k) => `${x} \u2063${k}\u2063`))
    const at = tried.split('\n').findIndex((l) => l.includes(`\u2063${i}\u2063`))
    if ((lineProjects(tried).get(at) ?? fallback) !== want) out[i] = out[i]!.replace(ITEM, (_, head: string, text: string, due: string) => head + withProject(text, want) + due)
  }
  return out
}

/** 다른 언어의 회의 기록도 맞추어 오므로 다섯 언어를 모두 읽는다 */
const TASKS_HEAD = /할 ?일|액션 ?아이템|action items?|to-?do|^tasks?$|タスク|待办|việc cần làm/i
/** '할 일' 제목 아래에 넣는다. 비어 있는 체크 상자가 있으면 그 자리에 채우고, 제목이 없으면 본문 끝에 잇는다 */
export function fillTasks(body: string, items: readonly string[]): string {
  const lines = body.split('\n')
  let head = -1
  let end = lines.length
  let blank = -1
  const fence = eachLine(body, (raw, i) => {
    const title = /^#{1,6}\s+(.+)$/.exec(raw.trimEnd())?.[1]
    if (title && head >= 0) end = Math.min(end, i)
    else if (title && TASKS_HEAD.test(title)) head = i
    else if (head >= 0 && i < end && blank < 0 && /^\s*(?:[-*+]|\d+[.)]) \[ \]\s*$/.test(raw)) blank = i
  })
  if (head < 0 || fence) return appendItems(body, items)
  if (blank >= 0) {
    const cr = lines[blank]!.endsWith('\r') ? '\r' : ''
    lines.splice(blank, 1, ...items.map((x) => x + cr))
    return lines.join('\n')
  }
  let last = end - 1
  while (last > head && !lines[last]!.trim()) last--
  const rest = lines.slice(last + 1).join('\n')
  const top = appendItems(lines.slice(0, last + 1).join('\n'), items)
  return last + 1 < lines.length ? `${top}${top.includes('\r\n') ? '\r\n' : '\n'}${rest}` : top
}
/** 본문 끝에 목록을 잇는다. 이미 있는 글자는 바꾸지 않고, 줄바꿈은 본문의 형식을 따른다 */
export function appendItems(body: string, items: readonly string[]): string {
  const eol = /\r\n[^\n]*$/.test(body) ? '\r\n' : '\n'
  const add = [...items]
  const fence = eachLine(body, () => {})
  const last = body.split('\n').findLast((l, i, all) => i < all.length - 1 || l.trim()) ?? ''
  // 문단 바로 뒤에는 한 줄 띄우고, 목록이나 빈 줄 뒤에는 바로 잇는다
  if (fence) add.unshift(fence, '')
  else if (last.trim() && !/^\s*(?:[-*+]|\d+[.)]) /.test(last)) add.unshift('')
  const ended = !body || body.endsWith('\n')
  return `${body}${ended ? '' : eol}${add.join(eol)}${body && ended ? eol : ''}`
}

/**
 * body에서 덧붙인 할 일 줄만 뺀다. before와 after는 덧붙이기 전과 직후의 본문이다.
 * 한 줄이라도 고쳤거나 아래에 하위 항목을 달았으면 아무것도 빼지 않고 null이다.
 */
export function dropAdded(body: string, before: string, after: string): string | null {
  if (!after.startsWith(before)) return null
  const bare = (line: string): string => line.replace(/\r$/, '')
  const all = after.slice(before.length).split('\n').map(bare).filter((l) => l.trim())
  const added = all.filter((l) => l.startsWith('- [ ] '))
  // 할 일이 아닌 글도 더했으면(일지에 덧붙인 글) 일부만 빼지 않는다. 울타리는 코드 블록을 닫은 줄이다
  if (all.some((l) => !l.startsWith('- [ ] ') && !/^\s*(?:`{3,}|~{3,})$/.test(l))) return null
  const lines = body.split('\n')
  const count = (list: string[], line: string): number => list.filter((l) => bare(l) === line).length
  const just = after.split('\n')
  // 같은 글의 예전 줄이 있으면, 더한 직후만큼 남아 있어야 더한 줄도 남아 있는 것이다
  if (!added.length || added.some((line) => count(lines, line) < count(just, line))) return null
  for (const line of added.toReversed()) {
    const at = lines.findLastIndex((l) => bare(l) === line)
    const next = lines[at + 1]
    if (next && /^\s+\S/.test(next)) return null
    lines.splice(at, 1)
    if (at === lines.length && at) lines[at - 1] = bare(lines[at - 1]!)
  }
  return lines.join('\n')
}
