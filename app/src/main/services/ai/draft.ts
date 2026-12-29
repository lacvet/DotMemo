/**
 * 하루·한 주 초안. 끝낸 일, 정한 것, 남은 일, 일정은 앱이 기록에서 모아 갈래를 정한다.
 * AI는 줄마다 문장만 다시 쓰고, 갈래와 프로젝트, 날짜는 앱이 붙인다
 */
import type { AiPart, DraftSection, DraftSpan } from '../../../shared/ai'
import { tr } from '../../../shared/i18n'
import { inlineDay } from '../../../shared/i18n/dates'
import { SAVED_REPORT } from '../../../shared/review'
import { isDay } from '../../../shared/span'
import { scanTasks } from '../../../shared/task-scan'
import { personLabel, taskParts } from '../../../shared/task-time'
import { addDays, plainInline } from '../../../shared/text'
import type { Core } from '../../core'
import { lineMarks } from '../../repos/line-marks'
import { clean, splitWhen } from '../stats/report'
import { review } from '../stats/review'
import { tokens } from './prompts'
import { hiddenFromAi } from './skip'

/** 답에 싣는 차례 */
const SECTIONS: DraftSection[] = ['done', 'decisions', 'open', 'events']

interface Row { id: string; title: string; date: string; start: string | null; pid: string | null; content: string }

export function draftFacts(core: Core, span: DraftSpan, date: string, today: string): AiPart[] {
  if (!isDay(date)) throw new Error(tr('보고서 날짜가 올바르지 않습니다.'))
  const from = span === 'week' ? addDays(date, -((new Date(`${date}T12:00:00`).getDay() + 6) % 7)) : date
  const to = span === 'week' ? addDays(from, 6) : date
  const hide = hiddenFromAi(core)
  const { marks, known, name, order, lines } = lineMarks(core.db)
  /** 갈래 → 프로젝트 → 글과 꼬리. 같은 글과 꼬리는 한 번만 */
  const found = new Map<DraftSection, Map<string | null, Map<string, [string, string]>>>()
  const add = (section: DraftSection, pid: string | null, text: string, tail = ''): void => {
    if (!text) return
    const projects = found.get(section) ?? found.set(section, new Map()).get(section)!
    const list = projects.get(known(pid)) ?? projects.set(known(pid), new Map()).get(known(pid))!
    list.set(`${text}\n${tail}`, [text, tail])
  }
  const taskName = (text: string): string => {
    const { name: bare, person } = taskParts(splitWhen(clean(text)).text, marks)
    const t = plainInline(bare)
    return t && person ? `${t} (${personLabel(person)})` : t
  }
  /** 하루짜리에는 날짜를 되풀이해 적지 않는다 */
  const on = (day: string): string => (span === 'week' ? `(${inlineDay(day)})` : '')
  // 지난 기간은 보고서처럼 그 기간이 끝난 때를 기준으로 기한이 지났는지 본다
  const now = [today, addDays(to, 1)].sort()[0]!
  const due = (day: string): string => (day < now ? `(${tr('{day} 기한 지남', { day: inlineDay(day) })})` : `(${tr('기한 {m}', { m: inlineDay(day) })})`)

  for (const p of review(core.db, from, to, undefined, hide).projects) {
    for (const x of p.done) add('done', p.id, x.text, on(x.dates.at(-1)!))
    for (const x of p.decisions) add('decisions', p.id, x.text, on(x.dates[0]!))
  }
  const entries = core.db.all<Row>(`SELECT id, title, entry_date AS date, start_time AS start, project_id AS pid, content FROM entries
    WHERE +deleted_at IS NULL AND entry_date BETWEEN ? AND ? ORDER BY entry_date, start_time, created_at`, [from, to]).filter((e) => !hide.has(e.id))
  const taken = new Set<string>()
  const left = (entryId: string, pid: string | null, text: string, day: string | null): void => {
    const t = taskName(text)
    if (taken.has(`${entryId}\n${t}`)) return
    taken.add(`${entryId}\n${t}`)
    add('open', pid, t, day ? due(day) : '')
  }
  for (const e of entries) {
    if (e.start) add('events', e.pid, plainInline(e.title) || tr('제목 없는 회의'), `(${span === 'week' ? `${inlineDay(e.date.slice(0, 10))} ` : ''}${e.start})`)
    if (SAVED_REPORT.test(e.content)) continue
    const of = lines(e.content, known(e.pid))
    // 기간 뒤에 끝낸 일은 그때는 남은 일이었다
    for (const t of scanTasks(e.content)) if (!t.done || (t.doneOn && t.doneOn > to)) left(e.id, of(t.line), t.text, t.due)
  }
  // 앞에 적었고 기한이 이 기간까지인데 끝내지 않은 일
  for (const t of core.tasks.list({ to })) if (!hide.has(t.entryId)) left(t.entryId, t.projectId, t.text, t.dueDate)
  // 그 가운데 이 기간 뒤에 끝낸 일은 그때는 남은 일이었다. 끝낸 날(✅)을 적지 않은 것은 언제 끝냈는지 알 수 없어 넣지 않는다.
  // 끝낸 날을 적으면 기록도 고친 것이 되므로 그 뒤에 고친 기록만 읽는다
  const later = core.db.all<Row>(`SELECT id, title, entry_date AS date, start_time AS start, project_id AS pid, content FROM entries
    WHERE +deleted_at IS NULL AND updated_at >= ? AND NOT (entry_date BETWEEN ? AND ?) AND instr(content, '✅') > 0`, [to, from, to])
  for (const e of later) {
    if (hide.has(e.id) || SAVED_REPORT.test(e.content)) continue
    const of = lines(e.content, known(e.pid))
    for (const t of scanTasks(e.content)) if (t.doneOn && t.doneOn > to && t.due && t.due <= to) left(e.id, of(t.line), t.text, t.due)
  }

  return SECTIONS.flatMap((section) => order.flatMap((pid) => {
    const list = [...(found.get(section)?.get(pid)?.values() ?? [])]
    if (!list.length) return []
    return [{ title: name(pid) ?? tr('미분류'), date: from, section, text: list.map((x) => x[0]).join('\n'), tails: list.map((x) => x[1]) }]
  }))
}

const linesOf = (p: AiPart): string[] => p.text.split('\n')
/** 번호를 붙여 토큰 수에 맞게 묶는다. 한 줄은 나누지 않는다. 번호는 parts 전체에서 잇는다 */
export function draftBatches(parts: readonly AiPart[], most: number): AiPart[][] {
  const out: AiPart[][] = []
  let [held, size, n]: [AiPart[], number, number] = [[], 0, 0]
  for (const p of parts) {
    let group: string[] = []
    const close = (): void => { if (group.length) held.push({ ...p, text: group.join('\n') }); group = [] }
    for (const line of linesOf(p)) {
      const one = `${++n}. ${line}`
      const cost = tokens(one) + 4
      if (size && size + cost > most) {
        close()
        out.push(held)
        held = []
        size = 0
      }
      group.push(one)
      size += cost
    }
    close()
    size += 30
  }
  if (held.length) out.push(held)
  return out
}

export interface DraftLine { n: number; text: string }
/**
 * 묶음 하나의 답. 보낸 번호만 받는다. 번호가 겹치거나 그 묶음의 첫 번호보다 앞이면 모델이 다시 센 것이라
 * 어느 문장이 어느 줄의 것인지 알 수 없다. 그 묶음은 원래 글을 둔다. 모양이 아니면 null
 */
export function readDraft(batch: readonly AiPart[], v: { items?: unknown } | null): DraftLine[] | null {
  if (!Array.isArray(v?.items)) return null
  const sent = new Set(batch.flatMap((p) => linesOf(p).map((l) => Number.parseInt(l, 10))))
  const first = Math.min(...sent)
  const items = (v.items as ({ n?: unknown; text?: unknown } | null)[]).flatMap((x) => (typeof x?.text === 'string' ? [{ n: Number(x.n), text: x.text }] : []))
  if (new Set(items.map((x) => x.n)).size < items.length || items.some((x) => !(x.n >= first))) return []
  return items.filter((x) => sent.has(x.n))
}

const numbers = (text: string): string[] => text.replace(/(?<=\d),(?=\d{3})/g, '').match(/\d+(?:\.\d+)*/g) ?? []
/** 원래 글에 없는 숫자를 적었거나 훨씬 길어졌으면 지어낸 것이 섞였다고 본다 */
const faithful = (from: string, to: string): boolean => {
  const have = new Set(numbers(from))
  return numbers(to).every((x) => have.has(x)) && to.length <= from.length * 3 + 60
}
const HEADS = (): Record<DraftSection, string> => ({ done: tr('끝낸 일'), decisions: tr('이 기간에 정한 것'), open: tr('남은 일'), events: tr('일정') })

/** 답의 문장을 모은 자리에 끼운다. 답에 없거나 믿을 수 없는 줄은 원래 글을 둔다. kept는 그런 줄의 수 */
export function writeDraft(parts: readonly AiPart[], answers: readonly DraftLine[]): { text: string; kept: number } {
  const said = new Map(answers.map((a) => [a.n, a.text.replace(/\s+/g, ' ').trim().replace(/^(?:\d+\.\s+|[-*+]\s+)?(?:\[[ xX]?\]\s*)?/, '')]))
  let [n, kept] = [0, 0]
  const heads = HEADS()
  const out: string[] = []
  let last: DraftSection | undefined
  for (const p of parts) {
    const section = p.section!
    if (section !== last) out.push(`## ${heads[section]}`)
    last = section
    const rows = linesOf(p).map((line, i) => {
      const got = said.get(++n)
      const good = got && faithful(`${line} ${p.title}`, got)
      if (!good) kept++
      const tail = p.tails?.[i]
      return `- ${good ? got : line}${tail ? ` ${tail}` : ''}`
    })
    out.push(`### ${p.title}\n\n${rows.join('\n')}`)
  }
  return { text: out.join('\n\n'), kept }
}
