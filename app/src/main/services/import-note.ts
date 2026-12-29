/** 읽은 글 하나를 새 기록으로 저장하고, 본문이 가리키는 파일을 첨부로 복사한다 */
import { stat } from 'node:fs/promises'
import { basename } from 'node:path'
import { tr } from '../../shared/i18n'
import { SPAN_COLORS, SPAN_SCOPE } from '../../shared/span'
import type { EntryPriority, EntryStatus, ImportReport, OpenedFile } from '../../shared/types'
import type { Core } from '../core'
import { MAX_ATTACHMENT_BYTES } from '../repos/attachments'
import { isAttachmentRef, isFileRef, readImage, replaceDests } from './export/links'

export interface NoteIn {
  /** 알림에 적을 파일 이름 */
  from: string
  title: string
  body: string
  entryDate?: string
  /** 날짜가 파일의 시각에서 짐작한 것이다. 파일을 옮기면 달라질 수 있어 같은 기록인지 볼 때 내용도 본다 */
  guessed?: boolean
  /** 일정의 시각 'HH:mm'과 여러 날 일정의 마지막 날 */
  start?: string
  end?: string
  until?: string
  /** 하루뿐이어도 달력에 띠로 둔다. 시각이 없는 일정이다 */
  band?: boolean
  status?: EntryStatus
  priority?: EntryPriority
  /** 알림 시각(ISO) */
  remind?: string
  /** 넣을 프로젝트. 없으면 project의 이름으로 찾거나 만든다 */
  projectId?: string | null
  project?: string
  tags?: string[]
  isPinned?: boolean
  isFavorite?: boolean
  created?: string | null
  updated?: string | null
  /** 본문과 관계없이 함께 붙일 파일 */
  extra?: string[]
  /** 본문의 자리표가 가리키는 파일들. 본문이 같아도 붙인 파일이 다르면 다른 기록이다 */
  files?: string
  /** 본문이 가리키는 파일의 자리. 읽어도 되는 곳에 없으면 null */
  find(dest: string): Promise<string | null>
}

/** reuse: 제목과 본문이 같은 기록이 있으면 오류 대신 그 기록을 돌려준다. never: 찾지 않고 늘 새로 만든다. made: 이번에 함께 가져온 기록의 원래 본문 */
export async function saveNote(core: Core, note: NoteIn, report: ImportReport, made = new Map<string, string>(), reuse: boolean | 'never' = false): Promise<{ id: string; isNew: boolean; undo?: OpenedFile['undo'] }> {
  const { title, body, entryDate } = note
  const mark = body + (note.files ?? '')
  if (reuse === true) {
    // 날짜나 시각을 적었으면 그것까지 같아야 한다. 같은 이름의 회의를 여러 날에 넣을 수 있다
    const same = core.db.get<{ id: string }>("SELECT id FROM entries WHERE deleted_at IS NULL AND title = ? AND content = ? AND entry_date = COALESCE(?, entry_date) AND COALESCE(start_time, '') = COALESCE(?, start_time, '') LIMIT 1",
      [title, body, entryDate ?? null, note.start ?? null])
    if (same) return { id: same.id, isNew: false }
  } else if (!reuse) {
    // 날짜가 없거나 이번에 함께 가져온 파일은 내용까지 같아야 같은 기록으로 본다. 하루에 같은 제목으로 두 번 적을 수 있다.
    // 날짜가 다르면 내용이 같아도 다른 기록이다. 서식만 채운 주간 회의가 그렇다
    const same = core.db.all<{ id: string; content: string }>(`SELECT id, content FROM entries WHERE deleted_at IS NULL AND title = ? AND ${
      note.guessed ? '(entry_date = ? OR content = ?)' : entryDate ? 'entry_date = ?' : 'content = ?'}`, note.guessed ? [title, entryDate!, body] : [title, entryDate ?? body])
    if (same.some((e) => (made.get(e.id) ?? e.content) === (made.has(e.id) ? mark : body))) throw new Error(tr('이미 같은 기록이 있어 건너뛰었습니다.'))
    if (same.some((e) => !made.has(e.id))) throw new Error(tr('제목과 날짜가 같은 기록이 이미 있어 건너뛰었습니다. 내용은 다를 수 있습니다.'))
  }
  let project = note.projectId ?? null
  if (!project && note.project) {
    project = core.db.get<{ id: string }>("SELECT id FROM projects WHERE LOWER(name) = LOWER(?) ORDER BY status = 'archive', created_at LIMIT 1", [note.project])?.id ?? null
    if (!project) {
      project = core.renaming.create({ name: note.project }).id
      report.projects++
    }
  }
  const entry = core.entries.create({ title, content: body, entryDate, startTime: note.start, endTime: note.end, projectId: project, tags: note.tags, status: note.status, priority: note.priority, isPinned: note.isPinned, isFavorite: note.isFavorite })
  report.entries++
  made.set(entry.id, mark)

  // 여러 날이면 달력에 띠로도 둔다. 자세한 글은 기록에 있다
  const undo: { views: string[]; reminders: string[] } = { views: [], reminders: [] }
  if ((note.until && note.until > entry.entryDate) || note.band) undo.views.push(core.views.save({ name: title, scope: SPAN_SCOPE, type: 'list', config: { span: { from: entry.entryDate, to: note.until ?? entry.entryDate, color: SPAN_COLORS[0]!.value } } }).id)
  if (note.remind) undo.reminders.push(core.reminders.create({ entryId: entry.id, title, remindAt: note.remind }).id)

  const next = await attach(core, entry.id, note, report)
  for (const file of note.extra ?? [])
    await core.attachments.addFiles(entry.id, [file]).then((a) => { report.attachments += a.length }, (e: unknown) => report.warnings.push(unread(note.from, basename(file), e)))
  if (next !== body) core.entries.update(entry.id, { content: next })
  if (note.created || note.updated)
    core.db.run('UPDATE entries SET created_at = COALESCE(?, created_at), updated_at = COALESCE(?, updated_at) WHERE id = ?', [note.created ?? null, note.updated ?? null, entry.id])
  core.changed('entries', [entry.id])
  return { id: entry.id, isNew: true, undo }
}

const unread = (basename: string, dest: string, e: unknown): string => tr('{basename}: 파일을 읽지 못해 붙이지 않았습니다. {dest} ({why})', { basename, dest, why: e instanceof Error ? e.message : String(e) })

/** 본문이 가리키는 파일을 첨부로 복사하고, 첨부를 가리키게 바꾼 본문을 돌려준다. kept는 이미 붙어 있는 것이라 그대로 둔다. added에는 새로 붙인 첨부의 id를 더한다 */
export async function attach(core: Core, entryId: string, { from, body, find }: Pick<NoteIn, 'from' | 'body' | 'find'>, report: ImportReport,
  kept: ReadonlySet<string> = new Set(), added: string[] = []): Promise<string> {
  const done = new Map<string, string>()
  const wanted: string[] = []
  const links = new Set<string>()
  replaceDests(body, new Set(), (l) => {
    const { dest } = readImage('', l.dest)
    if (isFileRef(l.dest) && !kept.has(l.dest) && !wanted.includes(dest)) wanted.push(dest)
    if (!isAttachmentRef(l)) links.add(dest)
    return null
  })
  const one = async (dest: string): Promise<void> => {
    const file = await find(dest)
    if (!file) {
      // 밖에 있는 파일의 링크는 링크로 남는다
      if (!links.has(dest)) report.warnings.push(tr('{basename}: 연결된 파일을 찾지 못했습니다. {dest}', { basename: from, dest }))
      return
    }
    if ((await stat(file)).size > MAX_ATTACHMENT_BYTES) {
      report.warnings.push(tr('{basename}: 100MB보다 큰 파일은 첨부하지 않았습니다. {basename2}', { basename: from, basename2: basename(file) }))
      return
    }
    const [a] = await core.attachments.addFiles(entryId, [file])
    if (a) { done.set(dest, a.ref); added.push(a.id) }
  }
  // 파일 하나가 상했다고 기록과 나머지 파일까지 놓치지 않는다
  const failed = new Map<string, string>()
  for (const dest of wanted) await one(dest).catch((e: unknown) => {
    report.warnings.push(unread(from, basename(dest), e))
    // 자리표(notes-in/links.ts)는 뜻이 없는 주소다. 원래 파일의 이름을 남긴다
    if (/^in\/\d+\//.test(dest)) failed.set(dest, basename(dest))
  })
  report.attachments += done.size
  return done.size + failed.size ? replaceDests(body, new Set(), (l) => {
    const { dest } = readImage('', l.dest)
    const ref = done.get(dest) ?? failed.get(dest)
    return ref ? ref + l.dest.slice(dest.length) : null
  }) : body
}
