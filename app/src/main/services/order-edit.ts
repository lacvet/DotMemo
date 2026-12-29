/**
 * AI 도구가 이미 있는 기록을 찾고(find) 고치는(edit) 일. 파일을 읽고 결과를 적는 것은 order-file.ts가 한다.
 * 기록의 글이 AI로 넘어가므로 사용자가 허락한 뒤에만 부른다. 지우기는 하지 않는다.
 * 고칠 때는 찾을 때 준 지문(base)으로 그사이 바뀌지 않았는지 보고, 고치기 전의 글은 버전 기록에 남긴다.
 */
import { createHash } from 'node:crypto'
import { titleDate } from '../../shared/day-title'
import { tr } from '../../shared/i18n'
import { flatName } from '../../shared/match-name'
import { appendText } from '../../shared/quick-note'
import { readSpans, SPAN_COLORS, SPAN_SCOPE, spanDays } from '../../shared/span'
import { addDays } from '../../shared/text'
import { type EditUndo, type EntryPatch, type EntrySummary, type OpenedFile, PRIORITY_LABEL, STATUS_LABEL } from '../../shared/types'
import type { Core } from '../core'
import { hiddenFromAi } from './ai/skip'
import { scanLinks } from './export/links'
import { emptyReport, finderFor } from './import-files'
import { attach } from './import-note'
import type { Order } from './order-file'
import { fitProject, fitTags, kin, toned } from './order-fit'

/** 한 번에 알려 주는 기록의 수 */
const MOST = 20
/** 값을 비우라는 말 */
export const NONE: ReadonlySet<string> = new Set(['none', '없음'])
/** AI가 읽을 글(tell)과 앱의 알림에 보일 글(said)은 다르다. 알림에는 본문을 넣지 않는다 */
export interface Done { file: OpenedFile; tell: string }

export const baseOf = (content: string): string => createHash('sha256').update(content).digest('hex').slice(0, 16)
const plain = (s: string): string => s.normalize('NFC').trim().toLowerCase()
const isJournal = (e: Pick<EntrySummary, 'title' | 'entryDate'>): boolean => titleDate(e.title) === e.entryDate
/** 이 기록의 여러 날 띠. 띠에는 기록의 id가 없다. 이름과 첫날이 같은 기록도 띠도 하나뿐일 때만 이 기록의 것으로 본다 */
const bandOf = (core: Core, e: Pick<EntrySummary, 'title' | 'entryDate'>) => {
  const found = readSpans(core.views.list(SPAN_SCOPE)).filter((s) => s.title === e.title && s.from === e.entryDate)
  if (found.length !== 1) return null
  const same = core.db.get<{ n: number }>('SELECT COUNT(*) AS n FROM entries WHERE deleted_at IS NULL AND title = ? AND entry_date = ?', [e.title, e.entryDate])!.n
  return same === 1 ? found[0]! : null
}
const projectName = (core: Core, id: string | null): string => core.projects.list().find((p) => p.id === id)?.name ?? ''

function search(core: Core, o: Order): { list: EntrySummary[]; more: number; loose?: boolean } {
  const hidden = hiddenFromAi(core)
  const open = (e: EntrySummary | null): e is EntrySummary => !!e && !e.deletedAt && !hidden.has(e.id)
  const only = (e: EntrySummary | null): { list: EntrySummary[]; more: number } => ({ list: open(e) ? [e] : [], more: 0 })
  if (o.id) return only(core.entries.get(o.id))
  const title = plain(o.title)
  const all = core.entries.list({
    archived: 'include', ...((o.text || o.title) && { text: o.text || o.title }),
    ...((o.date || o.since) && { dateFrom: o.date || o.since }), ...((o.date || o.until) && { dateTo: o.date || o.until })
  }).filter((e) => open(e) && plain(e.title).includes(title))
  // 제목이 꼭 같은 것이 하나면 그것을 말한 것이다. 날짜만 적은 제목은 그날의 일지다
  const same = title ? all.filter((e) => plain(e.title) === title) : []
  if (same.length === 1) return { list: same, more: all.length - 1 }
  if (!all.length && title && !o.text) {
    const e = core.entries.findByTitle(o.title)
    const inside = !!e && (o.date ? e.entryDate === o.date : (!o.since || e.entryDate >= o.since) && (!o.until || e.entryDate <= o.until))
    if (open(inside ? e : null)) return only(e)
    return { list: alike(core, o).filter(open), more: 0, loose: true }
  }
  return { list: all, more: 0 }
}

/** 꼭 같은 말이 없을 때 띄어쓰기와 부호를 빼고, 낱말의 차례와 사이에 낀 말도 보지 않고 찾는다. ‘점검 보고’로 ‘설비 점검 결과 보고서’를 찾는다 */
function alike(core: Core, o: Order): EntrySummary[] {
  const words = o.title.split(/\s+/).map(flatName).filter(Boolean)
  if (!words.length || words.join('').length < 2) return []
  return core.db.all<{ id: string; title: string }>(
    'SELECT id, title FROM entries WHERE deleted_at IS NULL AND entry_date >= ? AND entry_date <= ? ORDER BY entry_date DESC, updated_at DESC', [o.date || o.since || '', o.date || o.until || '9999'])
    .filter((r) => { const t = flatName(r.title ?? ''); return words.every((w) => t.includes(w)) })
    .slice(0, MOST + 1).flatMap((r) => core.entries.get(r.id) ?? [])
}

const line = (core: Core, e: EntrySummary): string =>
  [`- id: ${e.id}`, `${e.entryDate}${e.startTime ? ` ${e.startTime}` : ''}`, isJournal(e) ? `${e.title} (${tr('일지')})` : e.title || tr('제목 없음'), projectName(core, e.projectId)].filter(Boolean).join(' · ')

/** 하나면 본문까지, 여럿이면 제목과 날짜만 준다 */
export function findEntries(core: Core, o: Order): Done {
  const { list, more, loose } = search(core, o)
  const about = loose && tr('제목이 꼭 같은 것은 없어 비슷한 것을 찾았습니다. 맞는 것인지 제목을 보세요.')
  const file = { id: '', title: '', isNew: false, warnings: [], kind: 'find' as const }
  if (!list.length) throw new Error(tr('조건에 맞는 기록이 없습니다. 보내지 않을 태그가 붙은 기록과 휴지통의 기록은 찾아 주지 않습니다.'))
  if (list.length > 1) {
    const rows = list.slice(0, MOST).map((e) => line(core, e))
    if (list.length > MOST) rows.push(tr('외 {n}건', { n: list.length - MOST }))
    const said = tr('AI 도구가 기록 {n}건의 제목과 날짜를 보았습니다.', { n: Math.min(list.length, MOST) })
    return { file: { ...file, said }, tell: [tr('기록 {n}건을 찾았습니다. 하나를 골라 id로 다시 찾으세요.', { n: list.length }), about, '', ...rows].filter((x) => x !== false && x !== undefined).join('\n') }
  }
  const e = core.entries.require(list[0]!.id)
  const band = bandOf(core, e)
  const project = projectName(core, e.projectId)
  const head = [
    `id: ${e.id}`, `base: ${baseOf(e.content)}`, `title: ${e.title}`, `date: ${e.entryDate}`, e.startTime && `start: "${e.startTime}"`, e.endTime && `end: "${e.endTime}"`,
    band && `until: ${band.to}`, project && `project: ${project}`, e.tags.length > 0 && `tags: [${e.tags.map((t) => t.name).join(', ')}]`,
    `status: ${tr(STATUS_LABEL[e.status])}`, `priority: ${tr(PRIORITY_LABEL[e.priority])}`
  ].filter(Boolean)
  const near = kin(core, e.id)
  const notes = [
    about,    isJournal(e) && tr('그날의 일지입니다. 제목과 날짜는 바꿀 수 없습니다.'), e.isLocked && tr('편집을 막아 둔 기록이라 고칠 수 없습니다.'),
    more > 0 && tr('제목에 같은 말이 든 기록이 {n}건 더 있습니다.', { n: more })
  ].filter(Boolean)
  return {
    file: { ...file, said: tr('AI 도구가 ‘{title}’ 기록을 읽었습니다.', { title: e.title || tr('제목 없음') }) },
    tell: [tr('기록 1건을 찾았습니다.'), ...notes, '', ...head, ...(near.length ? ['', tr('연관된 기록(잇고 싶으면 본문에 [[제목]]으로 적습니다):'), ...near.map((k) => `- ${k.date} · ${k.title}`)] : []), '', '=== body ===', e.content].join('\n')
  }
}

const refs = (md: string): Set<string> => new Set(scanLinks(md, new Set()).map((l) => l.dest))
const sameValue = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)
/** 지금 값. 되돌릴 때와 견줄 때 쓴다 */
const now = (core: Core, id: string, keys: readonly (keyof EntryPatch)[]): EntryPatch | null => {
  const e = core.entries.get(id)
  if (!e || e.deletedAt) return null
  return Object.fromEntries(keys.map((k) => [k, k === 'tags' ? e.tags.map((t) => t.name).sort() : e[k as keyof typeof e]])) as EntryPatch
}

export async function editEntry(core: Core, path: string, o: Order): Promise<Done> {
  const e = o.id ? core.entries.get(o.id) : null
  if (!e || e.deletedAt || hiddenFromAi(core).has(e.id)) throw new Error(tr('id에 맞는 기록이 없습니다. dotmemo: find로 다시 찾으세요.'))
  if (e.isLocked) throw new Error(tr('‘{title}’ 기록은 편집을 막아 두었습니다. 앱에서 푼 뒤 다시 하세요.', { title: e.title }))
  const has = (...keys: string[]): boolean => keys.some((k) => o.has.has(k))
  if (isJournal(e) && has('title', 'date', 'start', 'end', 'until')) throw new Error(tr('그날의 일지입니다. 제목과 날짜는 바꿀 수 없습니다.'))
  const body = o.body.trimEnd()
  if (body && !o.put) throw new Error(tr('본문을 고치려면 put에 replace(전체 바꾸기)나 append(끝에 더하기)를 적어야 합니다.'))
  if (!body && o.put) throw new Error(tr('put을 적었는데 본문이 없습니다.'))
  if (o.put === 'replace' && o.base !== baseOf(e.content)) throw new Error(tr('찾은 뒤에 기록이 바뀌었거나 base가 다릅니다. dotmemo: find로 다시 읽고 고치세요.'))

  const date = o.date || e.entryDate
  const band = bandOf(core, e)
  const to = o.until ?? (band ? addDays(date, spanDays(band) - 1) : date)
  if (to < date) throw new Error(tr('until이 date보다 앞입니다.'))

  // 허락한 뒤에만 여기로 온다
  const project = o.project ? fitProject(core, o.project, o.newProject, { tell: true }) : undefined
  const report = emptyReport()
  /** 이번에 붙인 첨부. 그사이 사용자가 붙인 것은 들어가지 않는다 */
  const added: string[] = []
  try {
    const patch: EntryPatch = {}
    if (body) {
      const next = await attach(core, e.id, { from: tr('본문'), body, find: await finderFor(path, true) }, report, refs(e.content), added)
      const whole = o.put === 'append' ? `${appendText(e.content, next)}\n` : `${next}\n`
      // 원래 글의 줄바꿈을 따른다
      patch.content = e.content.includes('\r\n') ? whole.replace(/\r?\n/g, '\r\n') : whole.replace(/\r\n/g, '\n')
    }
    if (o.title) patch.title = o.title
    if (o.date) patch.entryDate = o.date
    if (o.has.has('start')) Object.assign(patch, { startTime: o.start ?? null, endTime: o.end ?? null })
    if (o.has.has('tags')) patch.tags = fitTags(core, o.tags).tags.sort()
    if (o.status) patch.status = o.status
    if (o.priority) patch.priority = o.priority
    return core.db.tx(() => {
      // 파일을 붙이는 동안 사용자가 고치거나 잠그거나 지웠을 수 있다. 잠그기는 고친 때를 바꾸지 않아 따로 본다
      const cur = core.entries.require(e.id)
      if (cur.isLocked || cur.deletedAt || hiddenFromAi(core).has(e.id)) throw new Error(tr('찾은 뒤에 기록이 바뀌었거나 base가 다릅니다. dotmemo: find로 다시 읽고 고치세요.'))
      if (cur.content !== e.content || cur.updatedAt !== e.updatedAt) throw new Error(tr('찾은 뒤에 기록이 바뀌었거나 base가 다릅니다. dotmemo: find로 다시 읽고 고치세요.'))
      let made = false
      if (o.has.has('project')) {
        const found = project && core.db.get<{ id: string }>("SELECT id FROM projects WHERE LOWER(name) = LOWER(?) ORDER BY status = 'archive', created_at LIMIT 1", [project.name])?.id
        made = !!project && !found
        patch.projectId = found || (project ? core.renaming.create({ name: project.name }).id : null)
      }
      const before = now(core, e.id, Object.keys(patch) as (keyof EntryPatch)[])!
      for (const k of Object.keys(patch) as (keyof EntryPatch)[]) if (sameValue(before[k], patch[k])) { delete patch[k]; delete before[k] }
      const undo: EditUndo = { id: e.id, before, after: patch, views: [], bands: [], files: added }
      const moved = band ? patch.title !== undefined || date !== band.from || to !== band.to : to > date
      const at = { id: e.id, title: o.title || e.title, warnings: report.warnings, kind: 'edit' as const }
      if (!Object.keys(patch).length && !moved) {
        const same = tr('이미 그대로라 고치지 않았습니다: {what}', { what: at.title })
        return { file: { ...at, isNew: false, said: same }, tell: same }
      }
      if (patch.content !== undefined) core.snapshots.keep(e.id, e.content)
      if (Object.keys(patch).length) core.entries.update(e.id, patch)
      if (moved) {
        const row = band && core.views.list(SPAN_SCOPE).find((v) => v.id === band.id)
        if (row) undo.views.push(row)
        const span = { color: SPAN_COLORS[0]!.value, ...row?.config.span, from: date, to }
        undo.bands.push(core.views.save({ ...(row ?? { type: 'list' }), name: at.title, scope: SPAN_SCOPE, config: { ...row?.config, span } }))
      }
      // 시각은 앱이 다듬을 수 있어 적힌 대로 다시 읽는다
      undo.after = now(core, e.id, Object.keys(patch) as (keyof EntryPatch)[])!
      const said = tr('고쳤습니다: {what}', { what: changes(e.content, patch, at.title, date, to, made) })
      const gone = patch.content === undefined ? 0 : [...refs(e.content)].filter((r) => !refs(patch.content!).has(r)).length
      const lost = gone > 0 && tr('본문에 있던 그림과 링크 {n}개가 빠졌습니다. 일부러 뺀 것이 아니면 다시 넣으세요.', { n: gone })
      return { file: { ...at, isNew: true, said, undo: { edit: undo } }, tell: [said, project?.note, lost, ...toned(core, o.body), ...report.warnings, `base: ${baseOf(core.entries.require(e.id).content)}`].filter(Boolean).join('\n') }
    })
  } catch (err) {
    // 고치지 못했으면 이번에 붙인 파일도 뺀다
    for (const id of added) core.attachments.remove(id)
    throw err
  }
}
function changes(was: string, p: EntryPatch, title: string, date: string, to: string, made: boolean): string {
  const time = p.startTime ? ` ${p.startTime}${p.endTime ? `-${p.endTime}` : ''}` : ''
  return [
    `‘${title}’`, `${date}${to > date ? ` ~ ${to}` : ''}${time}`, made && tr('프로젝트를 새로 만들었습니다'),
    p.content !== undefined && tr('본문 {from}자 → {to}자', { from: was.length.toLocaleString('en'), to: p.content.length.toLocaleString('en') })
  ].filter(Boolean).join(' · ')
}

/** 고친 뒤에 사용자가 더 고쳤으면 되돌리지 않고 false를 준다. 고치기 전의 글은 버전 기록에 있다 */
export function undoEdit(core: Core, u: EditUndo): boolean {
  return core.db.tx(() => {
    const cur = now(core, u.id, Object.keys(u.after) as (keyof EntryPatch)[])
    if (!cur || !sameValue(cur, u.after) || core.entries.require(u.id).isLocked) return false
    const bands = core.views.list(SPAN_SCOPE)
    const kept = (b: (typeof bands)[number]): boolean => bands.some((v) => v.id === b.id && v.name === b.name && sameValue(v.config, b.config))
    if (!u.bands.every(kept)) return false
    if (Object.keys(u.before).length) core.entries.update(u.id, u.before)
    for (const v of u.views) core.views.save(v)
    // 앞의 값이 없는 띠는 이번에 만든 것이다
    for (const b of u.bands) if (!u.views.some((v) => v.id === b.id)) core.views.remove(b.id)
    for (const id of u.files) core.attachments.remove(id)
    return true
  })
}
