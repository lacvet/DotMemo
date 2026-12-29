/** 기록 합치기. 남길 기록의 본문 끝에 다른 기록의 본문을 차례로 잇고, 딸린 것을 옮긴 뒤 원래 기록은 휴지통으로 보낸다 */
import { isTitled, showTitle } from '../../shared/day-title'
import { tr } from '../../shared/i18n'
import { randomUUID } from 'node:crypto'
import type { Entry, MergeUndo } from '../../shared/types'
import type { Core } from '../core'
import { journalDay } from './links'
import { isAttachmentRef, readImage, replaceDests } from '../services/export/links'
import { eachLine } from '../../shared/task-scan'
import { linesOf } from '../../shared/voice-lines'

const headingOf = (content: string): string | null => /^\s*#{1,6}[ \t]+(.+?)[ \t]*#*[ \t]*(?:\r?\n|$)/.exec(content)?.[1] ?? null

/** 본문 끝에 다른 본문을 잇는다. 이미 있는 글자는 바꾸지 않고, 줄바꿈은 앞 본문의 형식을 따른다 */
export function joinBodies(body: string, parts: readonly { title: string; content: string }[]): string {
  const eol = (body.trim() ? body : (parts.find((p) => p.content.includes('\n'))?.content ?? '')).includes('\r\n') ? '\r\n' : '\n'
  let out = body
  for (const { title, content } of parts) {
    // 일지처럼 본문이 제목으로 시작하면 같은 제목을 두 번 적지 않는다
    const head = title && headingOf(content) !== title ? `## ${title}` : ''
    if (!head && !content.trim()) continue
    // 끝까지 닫히지 않은 코드 블록이 있으면 이어 붙인 글까지 코드가 된다
    const fence = eachLine(out, () => {})
    if (fence) out += (out.endsWith('\n') ? '' : eol) + fence
    if (out && !/\n[ \t]*\r?\n[ \t]*$/.test(out)) out += /\n[ \t]*$/.test(out) ? eol : eol + eol
    out += head + (head && content.trim() ? eol + eol : '') + content
  }
  return out
}

export function mergeEntries(core: Core, ids: readonly string[]): MergeUndo {
  const all = [...new Set(ids)].map((id) => core.entries.require(id))
  const [target, ...sources] = all
  if (!target || !sources.length) throw new Error(tr('합칠 기록을 두 개 이상 고르세요.'))
  if (all.some((e) => e.deletedAt)) throw new Error(tr('휴지통에 있는 기록은 합칠 수 없습니다. 먼저 복원하세요.'))
  const locked = all.find((e) => e.isLocked)
  if (locked) throw new Error(tr('‘{title}’ 기록이 잠겨 있습니다. 잠금을 해제한 뒤 다시 하세요.', { title: showTitle(locked.title.trim()) || tr('제목 없음') }))
  const busy = all.find((e) => core.voices.list(e.id).some((v) => v.state === 'live' || v.attachmentId === null))
  if (busy) throw new Error(tr('‘{title}’ 기록에 끝나지 않은 녹음이 있습니다. 녹음을 끝낸 뒤 다시 하세요.', { title: showTitle(busy.title.trim()) || tr('제목 없음') }))
  const { db } = core
  return core.bulk(() => {
    const gone = new Set(sources.map((s) => s.id))
    // 제목이 같은 기록끼리는 날짜로 구분한다
    const count = (t: string): number => all.filter((e) => e.title.trim() === t).length
    const parts = sources.map((s) => {
      const title = s.title.trim()
      return { title: title && count(title) > 1 ? `${title} (${s.entryDate})` : title, content: moveRefs(core, s, target.id) }
    })
    core.snapshots.keep(target.id, target.content)

    const attachments: string[] = []
    /** 원래 첨부의 id → 새 첨부의 id */
    const copies = new Map<string, string>()
    for (const s of sources)
      for (const a of db.all('SELECT * FROM attachments WHERE entry_id = ? ORDER BY created_at, rowid', [s.id])) {
        const id = randomUUID()
        // 파일은 그대로 두고 함께 가리킨다. 원래 기록을 되살려도 첨부가 온전하다
        db.run('INSERT INTO attachments (id,entry_id,file_name,file_path,mime_type,file_size,created_at) VALUES (?,?,?,?,?,?,?)',
          [id, target.id, a['file_name'], core.attachments.resolvePath(a['file_path'], s.id) ?? a['file_path'], a['mime_type'], a['file_size'], a['created_at']])
        attachments.push(id)
        copies.set(a['id'], id)
      }
    const reminders = sources.flatMap((s) => db.all('SELECT id FROM reminders WHERE entry_id = ? AND is_done = 0', [s.id]).map((r) => ({ id: r['id'] as string, entryId: s.id })))
    for (const r of reminders) db.run('UPDATE reminders SET entry_id = ? WHERE id = ?', [target.id, r.id])

    const children = rehome(core, target, gone)
    const tags = target.tags.map((t) => t.name)
    const marks = core.voices.marks(target.id)
    core.entries.update(target.id, { content: joinBodies(target.content, parts), tags: [...new Set([...tags, ...sources.flatMap((s) => s.tags.map((t) => t.name))])] })
    // 남길 본문의 줄은 그대로이고, 다른 본문은 통째로 뒤에 온다. 견줘 볼 것 없이 어느 줄인지 안다
    core.voices.put(target.id, marks, (line) => line)
    const voices = sources.flatMap((s, k) => {
      const upTo = joinBodies(target.content, parts.slice(0, k + 1))
      return core.voices.copy(s.id, target.id, linesOf(upTo.slice(0, upTo.length - parts[k]!.content.length)).length - 1, (id) => copies.get(id))
    })
    core.entries.remove([...gone])
    const links = relink(core, target, sources)
    if (attachments.length) core.changed('attachments', [target.id])
    if (reminders.length) core.changed('reminders')
    return { id: target.id, before: target.content, after: core.entries.require(target.id).content, tags, sources: [...gone], links, children, reminders, attachments, voices }
  })
}

/** 파일 이름만 적은 첨부는 기록마다 다른 파일을 가리킨다. 옮긴 뒤에 다른 파일이 되거나 못 찾게 될 것만 고친다 */
function moveRefs(core: Core, from: Entry, to: string): string {
  const known = new Set(core.attachments.list(from.id).map((a) => a.fileName))
  return replaceDests(from.content, known, (l) => {
    if (!isAttachmentRef(l)) return null
    const { dest } = readImage('', l.dest)
    const file = core.attachments.resolvePath(dest, from.id)
    return file && core.attachments.resolvePath(dest, to) !== file ? core.attachments.toRef(file) + l.dest.slice(dest.length) : null
  })
}

/** 없어질 기록의 하위 기록을 남길 기록 아래로 옮긴다. 남길 기록이 그 하위에 있었으면 한 단계 위로 꺼낸다 */
function rehome(core: Core, target: Entry, gone: ReadonlySet<string>): MergeUndo['children'] {
  const parentOf = (id: string): string | null => core.db.get('SELECT parent_id FROM entries WHERE id = ?', [id])?.['parent_id'] ?? null
  const line = new Set<string>()
  for (let id: string | null = target.id; id && !line.has(id); id = parentOf(id)) line.add(id)
  const moved: MergeUndo['children'] = []
  for (const id of gone)
    for (const c of core.db.all('SELECT id FROM entries WHERE parent_id = ? AND deleted_at IS NULL', [id])) if (!gone.has(c['id'])) moved.push({ id: c['id'], parentId: id })
  // 위쪽부터 옮겨야 서로의 하위가 되는 일이 없다
  for (const c of moved.toSorted((a, b) => +line.has(b.id) - +line.has(a.id))) {
    let up: string | null = target.id
    if (line.has(c.id)) for (up = parentOf(c.parentId!); up && gone.has(up); ) up = parentOf(up)
    core.entries.update(c.id, { parentId: up })
  }
  return moved
}

/** 없어진 기록을 가리키던 링크를 남긴 기록으로 고친다. 같은 제목의 기록이 남아 있으면 그 기록의 링크일 수 있어 두고, 설정에서 껐으면 고치지 않는다 */
function relink(core: Core, target: Entry, sources: readonly Entry[]): MergeUndo['links'] {
  const to = target.title.trim()
  if (!to || /[[\]|#]/.test(to) || core.settings.get('v5_update_links_on_rename') === 'false') return []
  const out = new Map<string, MergeUndo['links'][number]>()
  for (const title of new Set(sources.map((s) => s.title.trim()))) {
    if (!title || isTitled(core.entries.findByTitle(title), title)) continue
    const day = sources.find((s) => s.title.trim() === title && journalDay(title, s.entryDate))?.entryDate
    for (const r of core.links.renamed(title, to, day).items) {
      const e = core.entries.require(r.id)
      core.entries.update(r.id, { content: r.content }, 'replaced')
      if (r.id !== target.id) out.set(r.id, { id: r.id, title: e.title, before: out.get(r.id)?.before ?? e.content, after: r.content })
    }
  }
  return [...out.values()]
}

/** 합치기 전으로 되돌린다. 그 뒤에 고쳐 링크를 되돌리지 못한 기록의 제목을 돌려준다 */
export function undoMerge(core: Core, u: MergeUndo): string[] {
  const now = core.entries.get(u.id)
  if (!now || now.content !== u.after) throw new Error(tr('합친 뒤에 본문을 고쳐 되돌리지 않았습니다. 합치기 전 기록은 휴지통에, 본문은 버전 기록에 있습니다.'))
  if (u.sources.some((id) => !core.entries.get(id))) throw new Error(tr('원래 기록이 영구 삭제되어 되돌릴 수 없습니다.'))
  return core.bulk(() => {
    core.entries.restore(u.sources)
    for (const id of u.voices ?? []) core.voices.remove(id)
    const marks = core.voices.marks(u.id)
    core.entries.update(u.id, { content: u.before, tags: u.tags })
    core.voices.put(u.id, marks, (line) => line)
    // 먼저 모두 떼어 놓아야 되돌리는 순서 때문에 서로의 하위가 되지 않는다
    const back = u.children.filter((c) => core.entries.get(c.id))
    for (const c of back) core.entries.update(c.id, { parentId: null })
    for (const c of back) core.entries.update(c.id, { parentId: c.parentId })
    for (const r of u.reminders) core.db.run('UPDATE reminders SET entry_id = ? WHERE id = ?', [r.entryId, r.id])
    for (const id of u.attachments) core.db.run('DELETE FROM attachments WHERE id = ?', [id])
    if (u.reminders.length) core.changed('reminders')
    if (u.attachments.length) core.changed('attachments', [u.id])
    return core.revert(u.links)
  })
}
