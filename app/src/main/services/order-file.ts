/**
 * 머리글에 `dotmemo:`가 있는 파일. AI 도구가 안내(agent-guide/text.ts)대로 만들어 앱으로 연다.
 * 종류와 값을 모두 확인한 뒤에 넣고, 하나라도 틀리면 아무것도 넣지 않는다. 넣은 결과는 파일 옆에 적어 AI가 읽고 말하게 한다.
 * 이미 있는 기록을 찾고 고치는 일은 order-edit.ts에 있고, 사용자가 허락한 뒤에만 한다.
 * `dotmemo:`가 없는 파일은 여기로 오지 않아, 다른 앱에서 만든 글이 연차나 일지로 들어가는 일이 없다.
 */
import { lstat, readFile, rm, writeFile } from 'node:fs/promises'
import { AGENT_EDIT, AI_LINKS } from '../../shared/agent-guide'
import { titleDate } from '../../shared/day-title'
import { tr } from '../../shared/i18n'
import { flatName } from '../../shared/match-name'
import { LEAVE_DAYS, LEAVE_SCOPE, type LeaveKind, leaveDates, leaveId, MAX_LEAVE_DAYS, readLeave } from '../../shared/leave'
import { appendText } from '../../shared/quick-note'
import { addDays, localDate } from '../../shared/text'
import type { EntryPriority, EntryStatus, OpenedFile } from '../../shared/types'
import type { Core } from '../core'
import { editEntry, findEntries, NONE } from './order-edit'
import { fitProject, fitTags, guessTags, kin, kinLine, SURE, toned } from './order-fit'
import { checkText, decodeText, isDate, openFile, readYaml, tagsOf } from './import-files'

const KINDS = ['note', 'event', 'journal', 'leave', 'find', 'edit'] as const
type Kind = (typeof KINDS)[number]
/** 종류마다 받는 이름. dotmemo와 date는 모두 받는다 */
const KEYS: Record<Kind, readonly string[]> = {
  note: ['title', 'project', 'newproject', 'tags', 'status', 'priority', 'remind', 'start', 'end', 'until'],
  event: ['title', 'project', 'newproject', 'tags', 'status', 'priority', 'remind', 'start', 'end', 'until'],
  journal: [],
  leave: ['leave', 'until', 'memo'],
  find: ['id', 'title', 'text', 'since', 'until'],
  edit: ['id', 'base', 'put', 'title', 'project', 'newproject', 'tags', 'status', 'priority', 'start', 'end', 'until']
}
const STATUS: Record<string, EntryStatus> = { active: 'Active', 진행: 'Active', waiting: 'Waiting', 대기: 'Waiting', done: 'Done', 완료: 'Done', hold: 'Hold', 보류: 'Hold' }
const PRIORITY: Record<string, EntryPriority> = { low: 'Low', 낮음: 'Low', normal: 'Normal', 보통: 'Normal', high: 'High', 높음: 'High', critical: 'Critical', 긴급: 'Critical' }
const PUT = { replace: 'replace', append: 'append' } as const
const YES: Record<string, boolean> = { yes: true, true: true, 예: true, no: false, false: false, 아니요: false }
const LEAVE: Record<string, LeaveKind> = { day: 'day', 연차: 'day', am: 'am', '오전 반차': 'am', pm: 'pm', '오후 반차': 'pm', quarter: 'quarter', 반반차: 'quarter' }

export interface Order {
  kind: Kind
  title: string
  date: string
  body: string
  project?: string
  /** 없는 프로젝트면 새로 만들라고 적었다 */
  newProject: boolean
  tags: string[]
  start?: string
  end?: string
  until?: string
  status?: EntryStatus
  priority?: EntryPriority
  /** 이 컴퓨터의 시각으로 읽은 ISO */
  remind?: string
  leave: LeaveKind
  memo: string
  /** 찾기와 고치기(order-edit.ts). date와 title은 적지 않았으면 빈 글이다 */
  id: string
  text: string
  since?: string
  base: string
  put?: 'replace' | 'append'
  /** 머리글에 적은 이름. 비운 것과 적지 않은 것을 가린다 */
  has: ReadonlySet<string>
}

/**
 * AI가 흔히 다르게 적는 모양을 바로잡는다: 앞의 빈 줄, 글 전체를 감싼 코드 표시, 여러 줄로 적은 값(`>`, `|`).
 * 앱에 시키는 파일이 아니면 null이다. 전에는 이런 파일을 보통 글로 가져와, 파일 이름인 날짜가 제목이 되었다.
 */
export function orderText(raw: string): string | null {
  let text = raw.replace(/^\uFEFF?(?:[ \t]*\r?\n)*/, '')
  const wrapped = /^(`{3,}|~{3,})[^\n`]*\r?\n(?=---[ \t]*\r?\n)([\s\S]*?)\r?\n\1[ \t]*\s*$/.exec(text)
  if (wrapped) text = wrapped[2]!
  const head = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?=\r?\n|$)/.exec(text)
  if (!head || !/^dotmemo[ \t]*:/im.test(head[1]!)) return null
  const lines = head[1]!.replace(/^([\w-]+):[ \t]*[>|][+-]?[ \t]*((?:\r?\n[ \t]+\S.*)+)/gm, (_all, k: string, v: string) => `${k}: ${v.trim().split(/\s*\r?\n\s*/).join(' ')}`)
  return `---\n${lines}\n---${text.slice(head[0].length)}`
}

/** 앱에 시키는 파일이면 내용을, 아니면 null을 준다. 값이 틀리면 까닭을 모두 모아 알린다 */
export function readOrder(source: string, now = new Date()): Order | null {
  const text = orderText(source)
  if (text === null) return null
  const yaml = readYaml(text)
  if (!yaml) throw new Error(tr('머리글을 읽을 수 없습니다. ---와 --- 사이에는 ‘이름: 값’을 한 줄에 하나씩만 적으세요.'))
  const { raw } = yaml
  const wrong: string[] = []
  const one = (k: string): string => (typeof raw[k] === 'string' ? raw[k].trim() : '')
  const bad = (k: string): void => { wrong.push(tr('{key}의 값 ‘{value}’을(를) 읽을 수 없습니다.', { key: k, value: one(k) })) }
  const pick = <T>(k: string, from: Record<string, T>): T | undefined => {
    if (!one(k)) return undefined
    const v = Object.hasOwn(from, one(k).toLowerCase()) ? from[one(k).toLowerCase()] : undefined
    if (v === undefined) bad(k)
    return v
  }
  const kind = KINDS.find((k) => k === one('dotmemo').toLowerCase())
  if (!kind) throw new Error(tr('dotmemo에는 {kinds} 가운데 하나를 적어야 합니다.', { kinds: KINDS.join(', ') }))
  const extra = Object.keys(raw).filter((k) => k !== 'dotmemo' && k !== 'date' && !KEYS[kind].includes(k))
  if (extra.length) wrong.push(tr('{kind}에 쓸 수 없는 항목입니다: {names}', { kind, names: extra.join(', ') }))

  const day = (k: string): string | undefined => {
    const d = /^\d{4}-\d{2}-\d{2}$/.test(one(k)) ? isDate(one(k)) : null
    if (one(k) && !d) bad(k)
    return d ?? undefined
  }
  const clock = (k: string): string | undefined => {
    if (kind === 'edit' && NONE.has(one(k).toLowerCase())) return undefined
    if (one(k) && !/^([01]\d|2[0-3]):[0-5]\d$/.test(one(k))) bad(k)
    return one(k) || undefined
  }
  const seek = kind === 'find' || kind === 'edit'
  const date = day('date')
  const since = day('since')
  const until = day('until')
  const [start, end] = [clock('start'), clock('end')]
  if (!one('date') && (kind === 'event' || kind === 'leave')) wrong.push(tr('date가 있어야 합니다.'))
  if (date && until && until < date) wrong.push(tr('until이 date보다 앞입니다.'))
  if (since && until && until < since) wrong.push(tr('until이 since보다 앞입니다.'))
  if (kind === 'find' && !['id', 'title', 'text', 'date', 'since', 'until'].some(one)) wrong.push(tr('찾을 제목(title)이나 날짜(date)를 적어야 합니다.'))
  if (kind === 'edit' && !one('id')) wrong.push(tr('고칠 기록의 id가 있어야 합니다. dotmemo: find로 먼저 찾으세요.'))
  if (end && (!start || end <= start)) wrong.push(tr('end는 start보다 뒤여야 합니다.'))
  const title = one('title')
  if ((kind === 'note' || kind === 'event') && !title) wrong.push(tr('title이 있어야 합니다.'))
  if (kind !== 'find' && titleDate(title)) wrong.push(tr('title에 날짜만 적었습니다. 무슨 일인지 알 수 있게 적으세요. 날짜는 date에 적습니다.'))
  const leave = kind === 'leave' ? (one('leave') ? pick('leave', LEAVE) : 'day') : 'day'
  if (kind === 'leave' && leave && LEAVE_DAYS[leave] < 1 && until && until !== date) wrong.push(tr('반차와 반반차는 하루씩 적어야 합니다.'))
  if (kind === 'leave' && date && until && until >= addDays(date, MAX_LEAVE_DAYS)) wrong.push(tr('연차는 한 번에 {n}일까지 넣을 수 있습니다.', { n: MAX_LEAVE_DAYS }))
  let remind: string | undefined
  if (one('remind')) {
    const m = /^(\d{4}-\d{2}-\d{2})[ T](([01]\d|2[0-3]):[0-5]\d)$/.exec(one('remind'))
    const at = m && isDate(m[1]) ? new Date(`${m[1]}T${m[2]}:00`) : null
    if (!at) bad('remind')
    else if (at <= now) wrong.push(tr('remind의 시각이 이미 지났습니다.'))
    else remind = at.toISOString()
  }
  const status = pick('status', STATUS)
  const priority = pick('priority', PRIORITY)
  const put = pick('put', PUT)
  const newProject = pick('newproject', YES) ?? false
  const body = text.slice(yaml.length).replace(/^(?:[ \t]*\r?\n)+/, '')
  if (kind === 'journal' && !body.trim()) wrong.push(tr('일지에 적을 글이 없습니다.'))
  if (wrong.length) throw new Error(wrong.join(' '))
  return {
    kind, title, date: date ?? (seek ? '' : localDate(now)), body, id: one('id'), text: one('text'), since, base: one('base'), put, newProject, has: new Set(Object.keys(raw)), tags: tagsOf(raw), start, end, until, status, priority, remind, leave: leave ?? 'day', memo: one('memo') || body.replace(/\s+/g, ' ').trim(),
    ...(one('project') && !(kind === 'edit' && NONE.has(one('project').toLowerCase())) && { project: one('project') })
  }
}

/** 일지의 끝에 더한다. 적혀 있던 글은 바꾸지 않고, 같은 글이 이미 있으면 다시 더하지 않는다 */
export function addToJournal(core: Core, o: Order): OpenedFile {
  return core.db.tx(() => {
    const entry = core.entries.journal(o.date, true)!
    const same = (s: string): string => s.replace(/\r\n/g, '\n')
    const text = same(o.body).trimEnd()
    const at = { id: entry.id, title: entry.title, warnings: [], kind: 'journal' as const }
    if (`\n${same(entry.content)}\n`.includes(`\n${text}\n`)) return { ...at, isNew: false, said: tr('{date} 일지에 이미 같은 글이 있습니다.', { date: o.date }) }
    if (entry.isLocked) throw new Error(tr('{date} 일지가 잠겨 있습니다. 잠금을 해제한 뒤 다시 하세요.', { date: o.date }))
    const after = `${appendText(entry.content, text)}\n`
    core.entries.update(entry.id, { content: after })
    return { ...at, isNew: true, said: tr('{date} 일지에 적었습니다.', { date: o.date }), undo: { carry: { todayId: entry.id, before: entry.content, after, sources: [] } } }
  })
}

/** 하루씩 넣는다. 쉬는 날과 이미 연차가 있는 날은 건너뛴다. 하루만 적었으면 쉬는 날이라도 넣지 않고 알린다 */
export function addLeave(core: Core, o: Order): OpenedFile {
  const has = new Set(readLeave(core.views.list(LEAVE_SCOPE)).days.map((d) => d.date))
  const work = leaveDates(o.date, o.until ?? o.date, core.workDays().isOff)
  const dates = work.filter((d) => !has.has(d))
  const at = { id: '', title: '', warnings: [], kind: 'leave' as const }
  if (!work.length) throw new Error(tr('적은 날이 모두 쉬는 날이라 연차를 넣지 않았습니다.'))
  if (!dates.length) return { ...at, isNew: false, said: tr('적은 날에 이미 연차가 있습니다.') }
  const memo = o.memo.slice(0, 100)
  core.db.tx(() => {
    for (const date of dates)
      core.views.save({ id: leaveId(date), scope: LEAVE_SCOPE, type: 'list', sortOrder: 0, name: '연차', config: { leave: { date, kind: o.leave, ...(memo && { memo }) } } })
  })
  return { ...at, isNew: true, said: tr('연차를 넣었습니다: {dates}', { dates: dates.join(', ') }), undo: { views: dates.map(leaveId) } }
}

/** 무엇이 어디에 들어갔는지 한 줄로. 앱에 적힌 대로 읽어 적는다 */
function describe(core: Core, o: Order, id: string, projects: number, isNew: boolean): string {
  const e = core.entries.require(id)
  const time = e.startTime ? ` ${e.startTime}${e.endTime ? `-${e.endTime}` : ''}` : ''
  const project = core.projects.list().find((p) => p.id === e.projectId)?.name
  return [
    `${o.kind === 'event' ? tr('일정') : tr('기록')} ‘${e.title}’`, `${e.entryDate}${isNew && o.until && o.until > e.entryDate ? ` ~ ${o.until}` : ''}${time}`,
    project && tr('프로젝트 {name}', { name: project }), projects > 0 && tr('프로젝트를 새로 만들었습니다'), isNew && o.remind && tr('알림 있음')
  ].filter(Boolean).join(' · ')
}
/** 넣은 뒤 AI에게만 알려 줄 것 */
interface Ran { file: OpenedFile; more: string[] }
async function run(core: Core, path: string, o: Order, open: boolean): Promise<Ran> {
  if (o.kind === 'journal') return { file: addToJournal(core, o), more: toned(core, o.body) }
  if (o.kind === 'leave') return { file: addLeave(core, o), more: [] }
  const project = o.project ? fitProject(core, o.project, o.newProject, { tell: open }) : undefined
  const { tags, fresh } = fitTags(core, o.tags)
  const { projects, ...r } = await openFile(core, path, {
    title: o.title, body: o.body, entryDate: o.date, start: o.start, end: o.end, until: o.until, band: o.kind === 'event' && !o.start,
    project: project?.name, tags, status: o.status, priority: o.priority, remind: o.remind
  })
  const more: string[] = []
  const notes = [project?.note]
  if (r.isNew) {
    const made = core.entries.require(r.id)
    // AI가 태그를 적지 않았을 때만 고른다. 적은 것에 더하지 않는다
    const picked = tags.length ? [] : guessTags(core, { id: r.id, title: made.title, content: made.content, tags: [] }, SURE, 3)
    if (picked.length) core.entries.update(r.id, { tags: picked })
    if (picked.length) notes.push(tr('있는 태그를 붙였습니다: {tags}', { tags: picked.map((t) => `#${t}`).join(' ') }))
    if (fresh.length) notes.push(tr('새 태그가 생겼습니다: {tags}', { tags: fresh.map((t) => `#${t}`).join(' ') }))
    const links = o.kind === 'note' && core.settings.get(AI_LINKS, '') !== 'false' ? kin(core, r.id) : []
    if (links.length) {
      core.entries.update(r.id, { content: `${core.entries.require(r.id).content.trimEnd()}\n\n${kinLine(links)}\n` })
      notes.push(tr('연관된 기록 {n}건을 끝에 이었습니다.', { n: links.length }))
      if (open) more.push(...links.map((k) => `- ${k.date} · ${k.title}`))
    }
    const twin = core.entries.list({ archived: 'include', dateFrom: made.entryDate, dateTo: made.entryDate }).some((e) => e.id !== r.id && flatName(e.title) === flatName(made.title))
    if (twin) more.push(tr('같은 날 같은 제목의 기록이 이미 있습니다. 거기에 더하려던 것이면 사용자에게 알리고 edit로 고치세요.'))
    more.push(...toned(core, o.body))
  }
  const what = describe(core, o, r.id, projects, r.isNew)
  const said = r.isNew ? tr('넣었습니다: {what}', { what }) : tr('이미 있어 다시 넣지 않았습니다: {what}', { what })
  return { file: { ...r, kind: o.kind, said: [said, ...notes].filter(Boolean).join('\n') }, more }
}
/** 탐색기, Finder, AI 도구가 연 파일. AI 도구가 시킨 것이면 그대로 넣고, 아니면 글을 기록으로 가져온다 */
export async function openDocument(core: Core, path: string, noAi: () => string | null = () => null): Promise<OpenedFile> {
  let ordered = false
  try {
    if (/\.(?:md|markdown)$/i.test(path)) {
      await checkText(path)
      const text = decodeText(await readFile(path))
      ordered = orderText(text) !== null
      const o = ordered ? readOrder(text) : null
      if (o?.kind === 'find' || o?.kind === 'edit') {
        const no = noAi()
        if (no) throw new Error(no)
        if (core.settings.get(AGENT_EDIT, '') !== 'true') {
          await tellResult(path, false, tr('아직 사용자가 허락하지 않았습니다. DotMemo 창에 뜬 물음에서 ‘허락’을 누르면 이 파일이 결과로 바뀝니다. 사용자에게 알리고, 누른 뒤에 이 파일을 다시 읽으세요.'))
          return { id: '', title: '', isNew: false, warnings: [], ask: true }
        }
        const { file, tell } = o.kind === 'find' ? findEntries(core, o) : await editEntry(core, path, o)
        await tellResult(path, true, tell)
        return file
      }
      if (o) {
        const { file, more } = await run(core, path, o, !noAi() && core.settings.get(AGENT_EDIT, '') === 'true')
        await tellResult(path, true, [file.said, ...more, ...file.warnings].filter(Boolean).join('\n'))
        return file
      }
    }
    const { projects: _, ...r } = await openFile(core, path)
    return r
  } catch (e) {
    if (ordered) await tellResult(path, false, e instanceof Error ? e.message : String(e))
    throw e
  }
}

/** AI가 읽을 결과. 끝줄로 우리가 쓴 것인지 안다. 같은 이름의 다른 파일이 있으면 쓰지 않는다. 적지 못해도 넣은 것은 그대로다 */
export async function tellResult(path: string, ok: boolean, text: string): Promise<void> {
  const to = `${path}.result.txt`
  try {
    const old = await lstat(to).catch(() => null)
    if (old) {
      if (!old.isFile() || !/^(?:OK|ERROR)\n[\s\S]*\n— DotMemo\n$/.test(await readFile(to, 'utf8'))) return
      await rm(to)
    }
    await writeFile(to, `${ok ? 'OK' : 'ERROR'}\n${text}\n— DotMemo\n`, { flag: 'wx' })
  } catch {
    /* 읽기만 되는 폴더일 수 있다 */
  }
}
