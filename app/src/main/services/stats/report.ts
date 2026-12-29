/** 주간·월간 보고서(Markdown). 주간은 그대로 고쳐 낼 수 있는 업무보고 초안이다. */
import { titleDate } from '../../../shared/day-title'
import { listed, tr } from '../../../shared/i18n'
import { inlineDay, num, weekdayOf, yearMonth } from '../../../shared/i18n/dates'
import { readableTask } from '../../../shared/task-repeat'
import { type ProjectMarks, stripMarks } from '../../../shared/project-line'
import { personLabel, taskParts, withPerson, withTime } from '../../../shared/task-time'
import { addDays, localDate } from '../../../shared/text'
import { SAVED_REPORT } from '../../../shared/review'
import { type Project, REPORT_SECTIONS, type ReportOptions, type ReportSection } from '../../../shared/types'
import type { Sqlite } from '../../db/sqlite'
import { readDone } from '../../../shared/task-done'
import { eachLine, plainLine, scanTasks } from '../../../shared/task-scan'
import { todayId } from '../../repos/entries'
import { lineMarks } from '../../repos/line-marks'
import { savedReader } from '../../repos/task-memo'
import { dayTitle } from '../../repos/tasks'
import { clean, splitWhen } from './clean'
import { decisionsOf } from './decisions'
import { issuesOf } from './issues'
import { bodyLines, gist, type NoteFiles, noteBody, type Piece } from './note-body'
import { leftTasks, statusRows, statusTable } from './project-status'

const cell = (s: string): string => s.replace(/\|/g, '\\|').replace(/\s+/g, ' ')
const dayOf = (date: string): number => new Date(`${date}T12:00:00`).getDay()

interface Item { id: string; title: string; date: string; words: number; pid: string | null; content: string }
/** 줄이 나온 기록 */
interface From { id: string; title: string }
interface Todo { text: string; /** 읽기 좋게 바꾸기 전의 할 일 글 */ raw?: string; person: string | null; project: string | null; due: string | null; /** 다른 앱의 표시로 적은 날짜: '마감 12월 25일(금)' */ when: string[]; from: From; /** 기록에 적은 글. 제목 아래에 한 단계 들여 적는다 */ lines?: string[] }
interface Dated { entry_id: string; title: string; text: string; due: string; done: number; pid: string | null; doneOn: string | null }
interface Marked { id: string; title: string; pid: string | null; content: string }

/** 줄에 적은 #프로젝트는 묶는 데 쓰고 글에서는 뗀다. 표시뿐인 글은 둔다 */
const bare = (s: string, marks: ProjectMarks): string => stripMarks(s, marks) || s
/** 맡긴 사람은 할 일 글에서 떼어 괄호 안에 적는다 */
const todo = (text: string, project: string | null, due: string | null, from: From, marks: ProjectMarks): Todo => {
  const { text: t, when } = splitWhen(bare(clean(text), marks))
  const { person } = taskParts(t)
  const raw = person ? withPerson(t, null) : t
  return { text: readableTask(raw), raw, person: person && personLabel(person), project, due, when, from }
}
/** 끝낸 일에는 하려던 시각이 필요 없다 */
const noTime = (t: Todo): Todo => (!t.raw || taskParts(t.raw).start === null ? t : { ...t, text: readableTask(withTime(t.raw, null)) })
const of = (t: Dated): From => ({ id: t.entry_id, title: t.title })
const notes = (...list: (string | false | null | undefined)[]): string => {
  const more = listed(list.filter((x) => !!x) as string[])
  return more && ` (${more})`
}
/** 출처를 여는 링크. 링크로 쓸 수 없는 제목은 뺀다 */
const linkTo = (title: string): string => (title.trim() && !/[[\]|\n]/.test(title) ? ` [[${title.trim()}]]` : '')
/** 제목이 없으면 본문의 첫 줄을 이름으로 쓴다 */
const nameOf = (i: Pick<Item, 'title' | 'content'>): string => {
  if (i.title.trim()) return clean(i.title)
  let first = ''
  eachLine(i.content, (raw) => { first ||= plainLine(raw.trim()) })
  return first.length > 60 ? `${first.slice(0, 60).trimEnd()}…` : first || tr('(제목 없음)')
}
function uniq<X>(list: X[], key: (x: X) => string): X[] {
  const seen = new Set<string>()
  return list.filter((x) => !seen.has(key(x)) && seen.add(key(x)))
}
const section = (title: string, lines: string[], empty: string): string[] => ['', `## ${title}`, ...(lines.length ? lines : [empty])]

/** 그날의 일지: 제목이 그 날짜뿐이거나, 앱이 만든 뒤 제목을 바꾼 기록 */
const isJournal = (i: Pick<Item, 'id' | 'title' | 'date'>): boolean => titleDate(i.title) === i.date || i.id === todayId(i.date)
const monday = (date: string): string => addDays(date, -((dayOf(date) + 6) % 7))
// +는 날짜 색인을 쓰게 한다
const itemsIn = (db: Sqlite, from: string, to: string): Item[] => db.all<Item>(`SELECT id, title, entry_date AS date, word_count AS words, content, project_id AS pid FROM entries
    WHERE +deleted_at IS NULL AND entry_date BETWEEN ? AND ? ORDER BY entry_date, created_at`, [from, to])
/** 그 주의 일지 가운데 보고서에 넣을 글이 있는 것의 수 */
export function journalsWithText(db: Sqlite, anchorDate: string, projects?: (string | null)[]): number {
  const from = monday(anchorDate)
  const { lines } = lineMarks(db)
  /** 고른 프로젝트의 줄이 하나라도 있으면 그 일지를 센다 */
  const has = (i: Item): boolean => {
    const at = lines(i.content, i.pid)
    return noteBody(i.content, { title: i.title, figures: 'all' }).some((x) => x.kind !== 'head' && (!projects || projects.includes(at(x.line))))
  }
  return itemsIn(db, from, addDays(from, 6)).filter((i) => isJournal(i) && !SAVED_REPORT.test(i.content) && has(i)).length
}

/** 주간은 anchorDate가 속한 월요일~일요일, 월간은 그 달 전체 */
export function report(db: Sqlite, kind: 'weekly' | 'monthly', anchorDate: string, o: ReportOptions = {}, today = localDate(), hide?: ReadonlySet<string>, files?: (entryId: string) => NoteFiles): string {
  const want = new Set<ReportSection>(o.sections ?? REPORT_SECTIONS)
  const picked = o.projects && new Set(o.projects)
  const inScope = (pid: string | null): boolean => !picked || picked.has(pid)
  const read = lineMarks(db)
  const { marks, known, name, order, lines: linesOf } = read
  const label = (pid: string | null): string => name(pid) ?? tr('미분류')
  /** `- 내용 (프로젝트, 덧붙임)` */
  const line = (text: string, project: string | null, ...more: (string | null | undefined)[]): string => `- ${text}${notes(name(project), ...more)}`
  const src = ({ id, title }: From): string => (o.links === 'id' ? ` [[${id}]]` : o.links ? linkTo(title) : '')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(anchorDate)) throw new Error(tr('보고서 날짜가 올바르지 않습니다.'))
  const weekly = kind === 'weekly'
  const [year, month] = anchorDate.split('-').map(Number) as [number, number]
  const from = weekly ? monday(anchorDate) : `${anchorDate.slice(0, 7)}-01`
  const to = weekly ? addDays(from, 6) : localDate(new Date(year, month, 0))
  const all = itemsIn(db, from, to).filter((i) => !hide?.has(i.id))
  // 기록 수와 단어 수는 기록으로 센다. 아래의 항목은 줄의 프로젝트로 고른다
  const items = all.filter((i) => inScope(i.pid))
  const dated = (where: string, params: string[]): Dated[] => {
    const rows = db.all<Dated & { task_text: string; due_date: string; is_done: number; content: string }>(`SELECT s.entry_id, e.title, e.project_id AS pid, e.content, s.task_text, s.due_date, s.is_done
      FROM scheduled_tasks s JOIN entries e ON e.id = s.entry_id AND e.deleted_at IS NULL WHERE ${where} ORDER BY s.due_date, s.created_at`, params)
    const marked = savedReader(rows, marks)
    return rows.map((t) => {
      const { text, on } = readDone(t.task_text)
      return { entry_id: t.entry_id, title: t.title, pid: known(marked(t) ?? t.pid), text, due: t.due_date, done: t.is_done, doneOn: t.is_done ? on : null }
    }).filter((t) => inScope(t.pid) && !hide?.has(t.entry_id))
  }
  const tasks = dated('s.due_date BETWEEN ? AND ?', [from, to])
  const words = (list: Item[]): number => list.reduce((n, i) => n + i.words, 0)
  const byDate = Map.groupBy(items, (i) => i.date)
  const byProject = [...Map.groupBy(items, (i) => known(i.pid))].sort((a, b) => b[1].length - a[1].length)

  // 기록으로 저장해 둔 보고서를 다시 읽으면 같은 내용이 되풀이된다
  const own = all.filter((i) => !SAVED_REPORT.test(i.content)).map((i) => ({ ...i, todos: scanTasks(i.content), at: linesOf(i.content, i.pid) }))
  const done: Todo[] = []
  const open: Todo[] = []
  const titles: Todo[] = []
  // 지난 기간의 보고서는 그 기간이 끝난 날을 기준으로 기한이 지났는지 본다
  const now = [today, addDays(to, 1)].sort()[0]!
  /** 끝낸 날이 있으면 그날로 고른다. 기간 뒤에 끝냈으면 그때는 끝나지 않은 일이고, 앞에 끝냈으면 이 기간의 일이 아니다 */
  const state = (t: { done: boolean | number; doneOn: string | null }): 'done' | 'open' | 'before' =>
    !t.done || (t.doneOn && t.doneOn > to) ? 'open' : t.doneOn && t.doneOn < from ? 'before' : 'done'
  /** 기록에 적은 글을 줄의 프로젝트마다 나눈다. 제목이 없으면 첫 줄이 이름이 되고, 그 줄은 다시 적지 않는다 */
  const written = (i: Item, at: (line: number) => string | null): { name?: string; groups: Map<string | null, Piece[]> } => {
    const all = noteBody(i.content, { title: i.title, figures: o.forAi ? 'table' : o.figures === false ? 'none' : 'all', files: files?.(i.id), strip: (x) => stripMarks(x, marks) })
    let list = o.brief && !isJournal(i) ? gist(all) : all
    const first = list[0]
    // 코드 안의 #은 프로젝트가 아니다. 그림은 앞의 글을 따른다
    let last: string | null | undefined
    const pids = new Map(all.map((x) => [x, (last = x.figure && last !== undefined ? last : at(x.line))]))
    let name: string | undefined
    if (!i.title.trim() && first && first.kind !== 'block') {
      name = plainLine(first.text[0]!)
      if (first.text.length > 1) first.text = first.text.slice(1)
      else list = list.slice(1)
    }
    // 소제목만 남은 묶음은 적을 글이 없는 것이다
    const groups = new Map([...Map.groupBy(list, (x) => pids.get(x)!)].filter(([, x]) => x.some((p) => p.kind !== 'head')))
    if (name && !groups.size && first!.kind === 'item') groups.set(pids.get(first!)!, [])
    return { name, groups }
  }
  for (const i of own) {
    for (const t of i.todos) {
      const is = state(t)
      const project = i.at(t.line)
      if (is !== 'before' && inScope(project)) (is === 'done' ? done : open).push(todo(t.text, project, t.due, i, marks))
    }
    // 앱이 자동으로 만들고 아무것도 적지 않은 날짜 기록은 뺀다
    const blank = (i.title.trim() === dayTitle(i.date) || i.title.trim() === i.date) && i.content.replace(/^# .*/, '').trim() === ''
    const diary = isJournal(i)
    const wide = diary ? o.journal : o.notes
    const text = bare(nameOf(i), marks)
    const title = (project: string | null, name = text, lines?: string[]): Todo => ({ text: name, person: null, due: null, when: [], project, from: i, lines })
    if (wide) {
      const { name, groups } = written(i, i.at)
      for (const [project, list] of groups) if (inScope(project)) titles.push(title(project, name, bodyLines(list)))
      if (groups.size) continue
    }
    if (inScope(known(i.pid)) && !i.todos.length && !blank && !(diary && wide && titleDate(i.title))) titles.push(title(known(i.pid)))
  }
  const seen = new Set(own.map((i) => i.id))
  for (const t of tasks) {
    const is = seen.has(t.entry_id) ? 'before' : state(t)
    if (is === 'done') done.push(todo(t.text, t.pid, t.due, of(t), marks))
    else if (is === 'open' && t.due >= now) open.push(todo(t.text, t.pid, t.due, of(t), marks))
  }
  // 기록 날짜와 기한이 다른 기간이어도 이 기간에 끝냈으면 넣는다. 끝낸 날을 적으면 기록도 고친 것이 되므로 그 뒤에 고친 기록만 읽는다
  const marked = db.all<Marked>(`SELECT id, title, content, project_id AS pid FROM entries
    WHERE +deleted_at IS NULL AND updated_at >= ? AND instr(content, '✅') > 0 ORDER BY entry_date, created_at`, [addDays(from, -1)])
  for (const i of marked) {
    if (seen.has(i.id) || hide?.has(i.id) || SAVED_REPORT.test(i.content)) continue
    const at = linesOf(i.content, i.pid)
    for (const t of scanTasks(i.content)) if (t.doneOn && state(t) === 'done' && inScope(at(t.line))) done.push(todo(t.text, at(t.line), t.due, i, marks))
  }
  const key = (t: Todo): string => [t.project, t.text, ...(t.lines ?? [])].join('\n')
  const finished = (list: Todo[]): string[] => {
    const groups = Map.groupBy(uniq(list, key), (t) => t.project)
    return order.filter((p) => groups.has(p)).flatMap((p, i) => [...(i ? [''] : []), `### ${label(p)}`, ...groups.get(p)!.flatMap((t) => {
      const link = src(t.from)
      // 할 일이 없는 기록은 제목이 곧 항목이다. 같은 이름을 두 번 적지 않는다
      return [o.links !== 'id' && link && t.text === t.from.title.trim() ? `-${link}${notes(t.person)}` : `- ${t.text}${notes(t.person)}${link}`, ...(t.lines ?? []).map((x) => x && `  ${x}`)]
    })])
  }
  /** 본문에서 찾은 것에 그 줄의 프로젝트를 붙여 고른다 */
  const found = <X extends { text: string; line: number }>(read: (content: string) => X[]) =>
    uniq(own.flatMap((i) => read(i.content).map((x) => ({ ...x, text: bare(x.text, marks), project: i.at(x.line), from: i })).filter((x) => inScope(x.project))), (x) => `${x.project}\n${x.text}`)
  const issues = found(issuesOf).map((x) => { const { text, when } = splitWhen(x.text); return line(text, x.project, ...when, x.done ? tr('완료') : null) + src(x.from) })
  const decided = found(decisionsOf).map((x) => line(x.text, x.project) + src(x.from))

  const counts = [`- ${tr('총 기록 수: **{n}**개', { n: items.length })}`, `- ${tr('총 단어 수: **{n}**', { n: num(words(items)) })}`]
  const table = byProject.length ? [`| ${tr('프로젝트')} | ${tr('기록 수')} | ${tr('단어 수')} |`, '|---|---|---|', ...byProject.map(([pid, list]) => `| ${cell(label(pid))} | ${list.length} | ${num(words(list))} |`)] : []
  const left = tasks.filter((t) => state(t) === 'open')
  const taskCount = { done: tasks.length - left.length, left: left.length }

  /** 고르지 않은 항목은 통째로 뺀다 */
  const part = (id: ReportSection, title: string, lines: () => string[], empty: string): string[] => (want.has(id) ? section(title, lines(), empty) : [])
  // 프로젝트를 만들지 않았으면 미분류 한 줄뿐이라 넣지 않는다
  const statusPart = order.length < 2 ? [] : part('status', tr('프로젝트 현황'), () => {
    const counts = new Map([...Map.groupBy(uniq(weekly ? done.map(noTime) : done, key), (t) => t.project)].map(([pid, list]) => [pid, list.length]))
    const statuses = new Map(db.all<{ id: string; status: Project['status'] }>('SELECT id, status FROM projects').map((x) => [x.id, x.status]))
    return statusTable(statusRows(order, counts, leftTasks(db, read, to, hide).filter((t) => inScope(t.pid)), now), label, statuses)
  }, tr('끝낸 일도 남은 일도 없습니다.'))
  const decisionPart = part('decisions', tr('정한 것'), () => decided, tr('정한 것이 없습니다.'))
  const issuePart = part('issues', tr('이슈'), () => issues, tr('적어 둔 이슈가 없습니다.'))

  if (weekly) {
    const next = uniq(dated('s.is_done = 0 AND (s.due_date < ? OR s.due_date BETWEEN ? AND ?)', [now, addDays(to, 1), addDays(to, 7)]), (t) => `${t.pid}\n${t.text}\n${t.due}`)
    const plan = (late: boolean): string[] => next.filter((t) => t.due < now === late).map((x) => {
      const t = todo(x.text, x.pid, x.due, of(x), marks)
      return line(t.text, t.project, t.person, late ? tr('{day} 기한 지남', { day: inlineDay(x.due) }) : inlineDay(x.due), ...t.when) + src(t.from)
    })
    const top = [...byDate].sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1))[0]
    return `${[
      `# ${tr('주간 보고서')} -- ${from} ~ ${to}${Number.isInteger(o.week) ? ` (${tr('{n}주차', { n: o.week! })})` : ''}`,
      ...statusPart,
      ...part('done', tr('금주 실적'), () => finished([...done.map(noTime), ...titles]), tr('완료한 일이 없습니다.')),
      ...decisionPart,
      ...part('open', tr('진행 중@@보고서'), () => uniq(open, key).map((t) => line(t.text, t.project, t.person, t.due && tr('기한 {m}', { m: inlineDay(t.due) }), ...t.when) + src(t.from)), tr('진행 중인 일이 없습니다.')),
      ...part('next', tr('차주 계획'), () => [...plan(false), ...plan(true)], tr('예정된 일이 없습니다.')),
      ...issuePart,
      ...(want.has('stats') ? [
        '', `## ${tr('통계')}`, ...counts,
        `- ${tr('가장 활발한 날: **{day}** ({n}개)', { day: top ? weekdayOf(top[0], 'long') : '-', n: top?.[1].length ?? 0 })}`,
        ...(tasks.length ? [`- ${tr('이번 주 기한인 할 일: 완료 **{done}**건 / 남음 **{left}**건', taskCount)}`] : []),
        ...(table.length ? ['', ...table] : [])
      ] : [])
    ].join('\n')}\n`
  }

  const stats = want.has('stats')
  const out = [`# ${tr('월간 보고서')} -- ${yearMonth(from)}`]
  if (stats) out.push('', `## ${tr('요약@@보고서')}`, ...counts, `- ${tr('활동 일수: **{n}**일 / {days}일', { n: byDate.size, days: Number(to.slice(8)) })}`, `- ${tr('일 평균 단어 수: **{n}**', { n: num(byDate.size ? Math.floor(words(items) / byDate.size) : 0) })}`)
  out.push(...statusPart, ...part('done', tr('완료한 일'), () => finished(o.journal || o.notes ? [...done, ...titles] : done), tr('완료한 일이 없습니다.')), ...decisionPart, ...issuePart)
  if (stats) {
    out.push('', `## ${tr('주차별 통계')}`, `| ${tr('주차')} | ${tr('기록 수')} | ${tr('단어 수')} |`, '|---|---|---|')
    for (let start = from, n = 1; start <= to; start = addDays(start, 7), n++) {
      const end = [addDays(start, 6), to].sort()[0]!
      const list = items.filter((i) => i.date >= start && i.date <= end)
      out.push(`| ${tr('{n}주차 ({from}~{to}일)', { n, from: Number(start.slice(8)), to: Number(end.slice(8)) })} | ${list.length} | ${num(words(list))} |`)
    }
    if (table.length) out.push('', `## ${tr('프로젝트별')}`, ...table)
  }
  if (want.has('open') && tasks.length) {
    out.push('', `## ${tr('할 일')}`, `- ${tr('이번 달 기한인 할 일: 완료 **{done}**건 / 남음 **{left}**건', taskCount)}`)
    for (const x of left) {
      const t = todo(x.text, x.pid, x.due, of(x), marks)
      out.push(`- ${tr('남음: {task}', { task: t.text })}${notes(t.person, tr('기한 {m}', { m: inlineDay(x.due) }), ...t.when)}${src(t.from)}`)
    }
  }
  if (stats) {
    out.push('', `## ${tr('기록 목록')}`)
    for (const [date, list] of byDate) out.push(`- **${inlineDay(date)}**: ${listed(list.map((i) => i.title.trim() || nameOf(i)))}`)
    if (!items.length) out.push(`- ${tr('이 기간에는 기록이 없습니다.')}`)
  }
  return `${out.join('\n')}\n`
}
