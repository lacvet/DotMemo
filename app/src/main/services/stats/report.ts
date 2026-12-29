/** 주간·월간 보고서(Markdown). 주간은 그대로 고쳐 낼 수 있는 업무보고 초안이다. */
import { titleDate } from '../../../shared/day-title'
import { listed, tr } from '../../../shared/i18n'
import { inlineDay, num, weekdayOf, yearMonth } from '../../../shared/i18n/dates'
import { readableTask } from '../../../shared/task-repeat'
import { type ProjectMarks, stripMarks } from '../../../shared/project-line'
import { personLabel, taskParts, withPerson, withTime } from '../../../shared/task-time'
import { addDays, localDate, plainInline } from '../../../shared/text'
import { SAVED_REPORT } from '../../../shared/review'
import { REPORT_SECTIONS, type ReportOptions, type ReportSection } from '../../../shared/types'
import type { Sqlite } from '../../db/sqlite'
import { readDone } from '../../../shared/task-done'
import { eachLine, markDone, OTHER_DATE, OTHER_KIND, plainLine, scanTasks } from '../../../shared/task-scan'
import { todayId } from '../../repos/entries'
import { lineMarks } from '../../repos/line-marks'
import { savedReader } from '../../repos/task-memo'
import { dayTitle } from '../../repos/tasks'
import { BOX, decisionsOf, HEAD, NOTHING } from './decisions'

const cell = (s: string): string => s.replace(/\|/g, '\\|').replace(/\s+/g, ' ')
const dayOf = (date: string): number => new Date(`${date}T12:00:00`).getDay()

interface Item { id: string; title: string; date: string; words: number; pid: string | null; content: string }
interface Todo { text: string; /** 읽기 좋게 바꾸기 전의 할 일 글 */ raw?: string; person: string | null; project: string | null; due: string | null; /** 다른 앱의 표시로 적은 날짜: '마감 12월 25일(금)' */ when: string[]; from: string; /** 일지에 적은 글. 날짜 아래에 한 단계 들여 적는다 */ lines?: string[] }
interface Dated { entry_id: string; title: string; text: string; due: string; done: number; pid: string | null; doneOn: string | null }
interface Marked { id: string; title: string; pid: string | null; content: string }

/** 체크박스와 '>날짜' 문법으로 쓰면 보고서를 기록으로 저장할 때 할 일이 한 번 더 등록된다. 옮긴 자리의 링크도 뗀다 */
export const clean = (s: string): string =>
  s.replace(/^(?:(?:(?:[-*+]|\d+[.)])\s+)*\[[ xX]\]\s+)+/, '').replace(/ → \[\[[^\]]+\]\]$/, '').replace(/\s+>\d{4}-\d{2}-\d{2}$/, '').replace(/\s+/g, ' ').trim()
/** `📅 2026-12-25`처럼 다른 앱의 표시로 적은 날짜를 글에서 떼어 읽는 말로 바꾼다. 기록의 본문은 그대로다. 날짜뿐인 글은 둔다 */
export const splitWhen = (s: string): { text: string; when: string[] } => {
  const when = [...s.matchAll(OTHER_DATE)].map((m) => `${tr(OTHER_KIND[m[1]!]!)} ${inlineDay(m[2]!)}`)
  const text = when.length ? s.replace(OTHER_DATE, '').replace(/\s+/g, ' ').trim() : ''
  return text ? { text, when } : { text: s, when: [] }
}
/** 줄에 적은 #프로젝트는 묶는 데 쓰고 글에서는 뗀다. 표시뿐인 글은 둔다 */
const bare = (s: string, marks: ProjectMarks): string => stripMarks(s, marks) || s
/** 맡긴 사람은 할 일 글에서 떼어 괄호 안에 적는다 */
const todo = (text: string, project: string | null, due: string | null, from: string, marks: ProjectMarks): Todo => {
  const { text: t, when } = splitWhen(bare(clean(text), marks))
  const { person } = taskParts(t)
  const raw = person ? withPerson(t, null) : t
  return { text: readableTask(raw), raw, person: person && personLabel(person), project, due, when, from }
}
/** 끝낸 일에는 하려던 시각이 필요 없다 */
const noTime = (t: Todo): Todo => (!t.raw || taskParts(t.raw).start === null ? t : { ...t, text: readableTask(withTime(t.raw, null)) })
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

/** 다른 언어로 쓴 기록도 맞추어 오므로 화면의 언어와 관계없이 모두 읽는다 */
const ISSUE = /이슈|리스크|문제|\bissues?\b|\brisks?\b|課題|リスク|問題|问题|风险|vấn đề|rủi ro/i
/** 본문의 경고 상자 첫 줄: `[!warning] 제목` 또는 구버전 `⚠️ **WARNING**` */
const ALERT = /^(?:\[!(?:warning|caution|danger)\][+-]?\s*(.*)|\S+ \*\*(?:WARNING|CAUTION|DANGER)\*\*)$/i
/** 이슈·리스크·문제 제목 아래의 목록과 주의·경고·위험 콜아웃 */
export function issuesOf(content: string): { text: string; done: boolean; line: number }[] {
  const out: { text: string; done: boolean; line: number }[] = []
  let level = 0
  let box: string[] | null = null
  let boxAt = 0
  let quoted = false
  const close = (): void => {
    const [title, ...body] = box ?? []
    const text = [title, body.filter(Boolean).join(' ')].filter(Boolean).join(': ')
    if (text) out.push({ text, done: false, line: boxAt })
    box = null
  }
  eachLine(content, (raw, at) => {
    const s = raw.trim()
    const q = /^>\s?(.*)$/.exec(s)
    if (q) {
      const alert = quoted ? null : ALERT.exec(q[1]!.trim())
      if (alert) { box = [plainInline(alert[1] ?? '')]; boxAt = at }
      else box?.push(plainInline(q[1]!))
      quoted = true
      return
    }
    quoted = false
    close()
    const h = /^(#{1,6})\s+(.+)$/.exec(s)
    if (h) {
      if (!level || h[1]!.length <= level) level = ISSUE.test(h[2]!.normalize('NFC')) ? h[1]!.length : 0
      return
    }
    const b = level ? /^(?:[-*+]|\d+[.)])\s+(\[[ xX]\]\s*)?(.*)$/.exec(s) : null
    const text = b ? clean(b[1] ? markDone(b[2]!, null) : b[2]!) : ''
    if (text && !NOTHING.test(text)) out.push({ text, done: /x/i.test(b![1] ?? ''), line: at })
  })
  close()
  return out
}

const TASK = /^(?:(?:[-*+]|\d+[.)])\s+)+\[[ xX]\](?:\s|$)/
/** 못 끝낸 할 일을 다른 날로 옮기고 남긴 줄. 한 일이 아니다 */
const MOVED = /(?: >\d{4}-\d{2}-\d{2})? → \[\[([^\]|]+)\]\]$/
/** 글 없이 파일만 붙인 줄 */
const FILE = /^(?:[-*+]\s+)?\[[^\]]*\]\(<?(?!https?:|mailto:|#)[^)]*\)$/i
/** 앱이 AI가 넣은 기록 끝에 붙인 ‘이어진 기록: [[…]]’(order-fit.ts). 한 일이 아니다 */
const KIN = /^(?:이어진 기록|Related notes|関連するノート|相关笔记|Ghi chú liên quan)[:：] ?\[\[[^\]\n]+\]\](?: · \[\[[^\]\n]+\]\])*$/
/** 일지에 글로 적은 줄. 보고서의 다른 곳에 나오는 할 일·정한 것·이슈와 제목·표·코드·그림은 뺀다 */
export function journalLines(content: string): { text: string; at: number }[] {
  const out: { text: string; at: number }[] = []
  let level = 0
  let box: 'keep' | 'skip' | null = null
  let table = false
  eachLine(content, (raw, at) => {
    const s = raw.trim()
    const q = /^>\s?(.*)$/.exec(s)?.[1]?.trim().normalize('NFC')
    if (q === undefined) box = null
    else box ??= ALERT.test(q) || BOX.test(q) ? 'skip' : 'keep'
    const h = /^(#{1,6})\s+(.+)$/.exec(s)
    if (h) {
      const name = h[2]!.trim().normalize('NFC')
      if (!level || h[1]!.length <= level) level = ISSUE.test(name) || HEAD.test(name) ? h[1]!.length : 0
      return
    }
    if (!s) table = false
    else if (s.includes('|') && /^[\s:|-]*-[\s:|-]*$/.test(s)) {
      // 표의 머리글은 바로 윗줄이다
      table = true
      if (out.at(-1)?.at === at - 1) out.pop()
    }
    if (level || table || box === 'skip' || s.startsWith('|') || s.startsWith('<!--') || TASK.test(s) || FILE.test(s) || KIN.test(s)) return
    // 빠른 메모의 시각과 구버전 상자의 이름
    if (q !== undefined && /^(?:⚡ ?\d{1,2}:\d{2}|\S+ \*\*[A-Z]+\*\*)$/u.test(q)) return
    const moved = MOVED.exec(s)
    if (moved && (moved[0].startsWith(' >') || titleDate(moved[1]!))) return
    const text = clean(plainLine(s))
    if (/[\p{L}\p{N}]/u.test(text.replace(/^\d+[.)]$/, ''))) out.push({ text, at })
  })
  return out
}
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
    const written = journalLines(i.content)
    if (!projects) return written.length > 0
    const at = lines(i.content, i.pid)
    return written.some((x) => projects.includes(at(x.at)))
  }
  return itemsIn(db, from, addDays(from, 6)).filter((i) => isJournal(i) && !SAVED_REPORT.test(i.content) && has(i)).length
}

/** 주간은 anchorDate가 속한 월요일~일요일, 월간은 그 달 전체 */
export function report(db: Sqlite, kind: 'weekly' | 'monthly', anchorDate: string, o: ReportOptions = {}, today = localDate(), hide?: ReadonlySet<string>): string {
  const want = new Set<ReportSection>(o.sections ?? REPORT_SECTIONS)
  const picked = o.projects && new Set(o.projects)
  const inScope = (pid: string | null): boolean => !picked || picked.has(pid)
  const { marks, known, name, order, lines: linesOf } = lineMarks(db)
  const label = (pid: string | null): string => name(pid) ?? tr('미분류')
  /** `- 내용 (프로젝트, 덧붙임)` */
  const line = (text: string, project: string | null, ...more: (string | null | undefined)[]): string => `- ${text}${notes(name(project), ...more)}`
  const src = (title: string): string => (o.links ? linkTo(title) : '')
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
  for (const i of own) {
    for (const t of i.todos) {
      const is = state(t)
      const project = i.at(t.line)
      if (is !== 'before' && inScope(project)) (is === 'done' ? done : open).push(todo(t.text, project, t.due, i.title, marks))
    }
    // 앱이 자동으로 만들고 아무것도 적지 않은 날짜 기록은 뺀다
    const blank = (i.title.trim() === dayTitle(i.date) || i.title.trim() === i.date) && i.content.replace(/^# .*/, '').trim() === ''
    const diary = isJournal(i)
    const written = weekly && (diary ? o.journal : o.notes) ? journalLines(i.content) : undefined
    const text = bare(nameOf(i), marks)
    // 제목이 없으면 첫 줄이 이름이 된다. 같은 글을 두 번 적지 않는다
    const title = (project: string | null, lines?: string[]): Todo => ({ text, person: null, due: null, when: [], project, from: i.title, lines: lines?.[0] === text ? lines.slice(1) : lines })
    if (written?.length) {
      // 적은 글은 줄의 프로젝트마다 나눈다
      for (const [project, list] of Map.groupBy(written, (x) => i.at(x.at))) if (inScope(project)) titles.push(title(project, list.map((x) => bare(x.text, marks))))
    } else if (inScope(known(i.pid)) && !i.todos.length && !blank && !(diary && written && titleDate(i.title))) titles.push(title(known(i.pid)))
  }
  const seen = new Set(own.map((i) => i.id))
  for (const t of tasks) {
    const is = seen.has(t.entry_id) ? 'before' : state(t)
    if (is === 'done') done.push(todo(t.text, t.pid, t.due, t.title, marks))
    else if (is === 'open' && t.due >= now) open.push(todo(t.text, t.pid, t.due, t.title, marks))
  }
  // 기록 날짜와 기한이 다른 기간이어도 이 기간에 끝냈으면 넣는다. 끝낸 날을 적으면 기록도 고친 것이 되므로 그 뒤에 고친 기록만 읽는다
  const marked = db.all<Marked>(`SELECT id, title, content, project_id AS pid FROM entries
    WHERE +deleted_at IS NULL AND updated_at >= ? AND instr(content, '✅') > 0 ORDER BY entry_date, created_at`, [addDays(from, -1)])
  for (const i of marked) {
    if (seen.has(i.id) || hide?.has(i.id) || SAVED_REPORT.test(i.content)) continue
    const at = linesOf(i.content, i.pid)
    for (const t of scanTasks(i.content)) if (t.doneOn && state(t) === 'done' && inScope(at(t.line))) done.push(todo(t.text, at(t.line), t.due, i.title, marks))
  }
  const key = (t: Todo): string => [t.project, t.text, ...(t.lines ?? [])].join('\n')
  const finished = (list: Todo[]): string[] => {
    const groups = Map.groupBy(uniq(list, key), (t) => t.project)
    return order.filter((p) => groups.has(p)).flatMap((p, i) => [...(i ? [''] : []), `### ${label(p)}`, ...groups.get(p)!.flatMap((t) => {
      const link = src(t.from)
      // 할 일이 없는 기록은 제목이 곧 항목이다. 같은 이름을 두 번 적지 않는다
      return [link && t.text === t.from.trim() ? `-${link}${notes(t.person)}` : `- ${t.text}${notes(t.person)}${link}`, ...(t.lines ?? []).map((x) => `  - ${x}`)]
    })])
  }
  /** 본문에서 찾은 것에 그 줄의 프로젝트를 붙여 고른다 */
  const found = <X extends { text: string; line: number }>(read: (content: string) => X[]) =>
    uniq(own.flatMap((i) => read(i.content).map((x) => ({ ...x, text: bare(x.text, marks), project: i.at(x.line), from: i.title })).filter((x) => inScope(x.project))), (x) => `${x.project}\n${x.text}`)
  const issues = found(issuesOf).map((x) => { const { text, when } = splitWhen(x.text); return line(text, x.project, ...when, x.done ? tr('완료') : null) + src(x.from) })
  const decided = found(decisionsOf).map((x) => line(x.text, x.project) + src(x.from))

  const counts = [`- ${tr('총 기록 수: **{n}**개', { n: items.length })}`, `- ${tr('총 단어 수: **{n}**', { n: num(words(items)) })}`]
  const table = byProject.length ? [`| ${tr('프로젝트')} | ${tr('기록 수')} | ${tr('단어 수')} |`, '|---|---|---|', ...byProject.map(([pid, list]) => `| ${cell(label(pid))} | ${list.length} | ${num(words(list))} |`)] : []
  const left = tasks.filter((t) => state(t) === 'open')
  const taskCount = { done: tasks.length - left.length, left: left.length }

  /** 고르지 않은 항목은 통째로 뺀다 */
  const part = (id: ReportSection, title: string, lines: () => string[], empty: string): string[] => (want.has(id) ? section(title, lines(), empty) : [])
  const decisionPart = part('decisions', tr('정한 것'), () => decided, tr('정한 것이 없습니다.'))
  const issuePart = part('issues', tr('이슈'), () => issues, tr('적어 둔 이슈가 없습니다.'))

  if (weekly) {
    const next = uniq(dated('s.is_done = 0 AND (s.due_date < ? OR s.due_date BETWEEN ? AND ?)', [now, addDays(to, 1), addDays(to, 7)]), (t) => `${t.pid}\n${t.text}\n${t.due}`)
    const plan = (late: boolean): string[] => next.filter((t) => t.due < now === late).map((x) => {
      const t = todo(x.text, x.pid, x.due, x.title, marks)
      return line(t.text, t.project, t.person, late ? tr('{day} 기한 지남', { day: inlineDay(x.due) }) : inlineDay(x.due), ...t.when) + src(t.from)
    })
    const top = [...byDate].sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1))[0]
    return `${[
      `# ${tr('주간 보고서')} -- ${from} ~ ${to}${Number.isInteger(o.week) ? ` (${tr('{n}주차', { n: o.week! })})` : ''}`,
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
  out.push(...part('done', tr('완료한 일'), () => finished(done), tr('완료한 일이 없습니다.')), ...decisionPart, ...issuePart)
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
      const t = todo(x.text, x.pid, x.due, x.title, marks)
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
