/**
 * 머리글에 `dotmemo:`가 있는 파일. AI 도구가 안내(agent-guide/text.ts)대로 만들어 앱으로 연다.
 * 종류와 값을 모두 확인한 뒤에 넣고, 하나라도 틀리면 아무것도 넣지 않는다. 넣은 결과는 파일 옆에 적어 AI가 읽고 말하게 한다.
 * `dotmemo:`가 없는 파일은 여기로 오지 않아, 다른 앱에서 만든 글이 연차나 일지로 들어가는 일이 없다.
 */
import { lstat, readFile, rm, writeFile } from 'node:fs/promises'
import { tr } from '../../shared/i18n'
import { LEAVE_DAYS, LEAVE_SCOPE, type LeaveKind, leaveDates, leaveId, MAX_LEAVE_DAYS, readLeave } from '../../shared/leave'
import { appendText } from '../../shared/quick-note'
import { addDays, localDate } from '../../shared/text'
import type { EntryPriority, EntryStatus, OpenedFile } from '../../shared/types'
import type { Core } from '../core'
import { checkText, decodeText, isDate, openFile, readYaml, tagsOf } from './import-files'

const KINDS = ['note', 'event', 'journal', 'leave'] as const
type Kind = (typeof KINDS)[number]
/** 종류마다 받는 이름. dotmemo와 date는 모두 받는다 */
const KEYS: Record<Kind, readonly string[]> = {
  note: ['title', 'project', 'tags', 'status', 'priority', 'remind', 'start', 'end', 'until'],
  event: ['title', 'project', 'tags', 'status', 'priority', 'remind', 'start', 'end', 'until'],
  journal: [],
  leave: ['leave', 'until', 'memo']
}
const STATUS: Record<string, EntryStatus> = { active: 'Active', 진행: 'Active', waiting: 'Waiting', 대기: 'Waiting', done: 'Done', 완료: 'Done', hold: 'Hold', 보류: 'Hold' }
const PRIORITY: Record<string, EntryPriority> = { low: 'Low', 낮음: 'Low', normal: 'Normal', 보통: 'Normal', high: 'High', 높음: 'High', critical: 'Critical', 긴급: 'Critical' }
const LEAVE: Record<string, LeaveKind> = { day: 'day', 연차: 'day', am: 'am', '오전 반차': 'am', pm: 'pm', '오후 반차': 'pm', quarter: 'quarter', 반반차: 'quarter' }

export interface Order {
  kind: Kind
  title: string
  date: string
  body: string
  project?: string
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
}

/** 앱에 시키는 파일이면 내용을, 아니면 null을 준다. 값이 틀리면 까닭을 모두 모아 알린다 */
export function readOrder(text: string, now = new Date()): Order | null {
  const yaml = readYaml(text)
  if (!yaml || !('dotmemo' in yaml.raw)) return null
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
    if (one(k) && !/^([01]\d|2[0-3]):[0-5]\d$/.test(one(k))) bad(k)
    return one(k) || undefined
  }
  const date = day('date')
  const until = day('until')
  const [start, end] = [clock('start'), clock('end')]
  if (!one('date') && kind !== 'note' && kind !== 'journal') wrong.push(tr('date가 있어야 합니다.'))
  if (date && until && until < date) wrong.push(tr('until이 date보다 앞입니다.'))
  if (end && (!start || end <= start)) wrong.push(tr('end는 start보다 뒤여야 합니다.'))
  const title = one('title')
  if ((kind === 'note' || kind === 'event') && !title) wrong.push(tr('title이 있어야 합니다.'))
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
  const body = text.slice(yaml.length).replace(/^(?:[ \t]*\r?\n)+/, '')
  if (kind === 'journal' && !body.trim()) wrong.push(tr('일지에 적을 글이 없습니다.'))
  if (wrong.length) throw new Error(wrong.join(' '))
  return {
    kind, title, date: date ?? localDate(now), body, tags: tagsOf(raw), start, end, until, status, priority, remind, leave: leave ?? 'day', memo: one('memo') || body.replace(/\s+/g, ' ').trim(),
    ...(one('project') && { project: one('project') })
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
async function run(core: Core, path: string, o: Order): Promise<OpenedFile> {
  if (o.kind === 'journal') return addToJournal(core, o)
  if (o.kind === 'leave') return addLeave(core, o)
  const { projects, ...r } = await openFile(core, path, {
    title: o.title, body: o.body, entryDate: o.date, start: o.start, end: o.end, until: o.until, band: o.kind === 'event' && !o.start,
    project: o.project, tags: o.tags, status: o.status, priority: o.priority, remind: o.remind
  })
  const what = describe(core, o, r.id, projects, r.isNew)
  return { ...r, kind: o.kind, said: r.isNew ? tr('넣었습니다: {what}', { what }) : tr('이미 있어 다시 넣지 않았습니다: {what}', { what }) }
}
/** 탐색기, Finder, AI 도구가 연 파일. AI 도구가 시킨 것이면 그대로 넣고, 아니면 글을 기록으로 가져온다 */
export async function openDocument(core: Core, path: string): Promise<OpenedFile> {
  let ordered = false
  try {
    if (/\.(?:md|markdown)$/i.test(path)) {
      await checkText(path)
      const text = decodeText(await readFile(path))
      ordered = 'dotmemo' in (readYaml(text)?.raw ?? {})
      const o = ordered ? readOrder(text) : null
      if (o) {
        const r = await run(core, path, o)
        await tellResult(path, true, [r.said, ...r.warnings].filter(Boolean).join('\n'))
        return r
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
