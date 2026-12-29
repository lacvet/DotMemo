/**
 * 모은 것을 기록, 할 일, 스니펫으로 보내고 되돌린다. 있던 본문은 한 글자도 바꾸지 않고 끝에만 덧붙인다.
 * 보낸 것은 보통 기록이다. 백업과 맞추기에 들어간다
 */
import { cells } from '../../../shared/clips/find'
import { tr } from '../../../shared/i18n'
import { csvToTable } from '../../../shared/markdown-table'
import { captureTitle } from '../../../shared/quick-note'
import { parseQuickTask } from '../../../shared/quick-task'
import { localDate } from '../../../shared/text'
import { type Clip, type ClipPlace, type ClipSep, CLIP_SEPS, type SendTo } from '../../../shared/tools/clips'
import type { Entry } from '../../../shared/types'
import type { Core } from '../../core'
import { appendItems } from '../../repos/task-lines'
import { pictureText, places, type Spot, spotOf } from '../common/attach'

/** 보낼 것 하나. 그림이면 png */
export interface Part { clip: Clip; png?: Uint8Array }
/** 보낸 것을 되돌리는 데 필요한 것. made: 함께 만든 첨부 */
export interface Back { entryId: string; before: string; after: string; made: string[]; created: boolean }
/** said: 알약에 적을 말 */
export interface Sent { said: string; back: Back }

const titleOf = (title: string): string => title || tr('제목 없음')
const entryLocked = (e: Entry): Error => new Error(tr('‘{title}’ 기록이 잠겨 있습니다. 잠금을 해제한 뒤 다시 하세요.', { title: titleOf(e.title) }))
/** 편집을 막아 둔 일지에는 넣지 않는다. 다른 기록을 대신 만들지도 않는다 */
function journal(core: Core, now: Date): Entry {
  const today = core.entries.journal(localDate(now), true)!
  if (today.isLocked) throw new Error(tr('오늘 일지가 잠겨 있습니다. 잠금을 해제한 뒤 다시 하세요.'))
  return today
}
const fileName = (now: Date): string => {
  const two = (n: number): string => String(n).padStart(2, '0')
  return `clip_${localDate(now).replaceAll('-', '')}_${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}.png`
}
function discard(core: Core, id: string): void {
  const gone = core.attachments.remove(id)
  if (gone?.stored) core.attachments.removeTrash([gone.stored])
}

interface Block { text: string; plain: boolean }
/** 글은 서식 없이, 표는 Markdown 표로, 그림은 첨부로. 글끼리는 고른 것을 사이에 두고 표와 그림은 빈 줄로 나눈다 */
const joined = (blocks: readonly Block[], sep: ClipSep): string =>
  blocks.reduce((out, b, i) => out + (i === 0 ? '' : b.plain && blocks[i - 1]!.plain ? CLIP_SEPS[sep] : '\n\n') + b.text, '')

function destination(core: Core, parts: readonly Part[], to: SendTo, now: Date): { spot: Spot; created: boolean } {
  if (to.type === 'journal') {
    journal(core, now)
    return { spot: spotOf(core, { type: 'journal' }, '', now), created: false }
  }
  if (to.type === 'entry') {
    const entry = core.entries.require(to.id)
    if (entry.isLocked && !entry.deletedAt) throw entryLocked(entry)
    return { spot: spotOf(core, to, '', now), created: false }
  }
  const first = parts.find((p) => p.clip.kind === 'text' || p.clip.kind === 'link')
  const title = (first && captureTitle(first.clip.text)) || `${localDate(now)} ${tr('클립보드 모음')}`
  return { spot: { entry: core.entries.create({ title, content: '' }), write: (_, piece) => piece }, created: true }
}

export function toRecord(core: Core, parts: readonly Part[], to: SendTo, sep: ClipSep, now: Date): Sent {
  const { spot, created } = destination(core, parts, to, now)
  const { id } = spot.entry
  const before = core.entries.require(id).content
  const made: string[] = []
  try {
    const blocks = parts.map(({ clip, png }): Block => {
      if (clip.kind === 'image') {
        const a = core.attachments.addBytes(id, png!, fileName(now), 'image/png')
        made.push(a.id)
        return { text: pictureText(a), plain: false }
      }
      if (clip.kind === 'table') return { text: csvToTable(cells(clip.text)).replace(/\s+$/, ''), plain: false }
      return { text: clip.text.replace(/\s+$/, ''), plain: true }
    })
    if (!created) core.snapshots.keepRecent(id, before)
    core.entries.update(id, { content: spot.write(before, joined(blocks, sep)) })
  } catch (e) {
    for (const a of made) discard(core, a)
    if (created) core.entries.remove([id])
    throw e
  }
  const name = to.type === 'journal' ? tr('오늘 일지') : titleOf(spot.entry.title)
  const said = created ? tr('새 기록을 만들어 붙였습니다.') : tr('‘{title}’에 붙였습니다.', { title: name })
  return { said, back: { entryId: id, before, after: core.entries.require(id).content, made, created } }
}

const read = (core: Core, input: string, now: Date): { text: string; due: string | null } =>
  parseQuickTask(input.replace(/\s+/g, ' ').trim(), localDate(now), core.workDays())
/** 그 글을 할 일로 적으면 읽힐 날짜 */
export const dueOf = (core: Core, input: string, now: Date): string | null => read(core, input, now).due

/** 빠른 메모처럼 '금요일까지'를 날짜로 읽고, 적지 않았으면 오늘로 한다 */
export function toTask(core: Core, input: string, now: Date): Sent {
  const { text, due } = read(core, input, now)
  if (!text) throw new Error(tr('할 일을 입력하세요.'))
  const today = journal(core, now)
  const before = today.content
  core.snapshots.keepRecent(today.id, before)
  core.entries.update(today.id, { content: appendItems(before, [`- [ ] ${text} >${due ?? localDate(now)}`]) })
  const after = core.entries.require(today.id).content
  return { said: tr('오늘 일지에 할 일로 적었습니다.'), back: { entryId: today.id, before, after, made: [], created: false } }
}

/** 보낸 뒤에 기록이 바뀌었으면 건드리지 않는다. 새로 만든 기록은 휴지통으로 보낸다 */
export function takeBack(core: Core, back: Back): void {
  const entry = core.entries.get(back.entryId)
  if (!entry || entry.deletedAt || entry.content !== back.after) {
    throw new Error(tr('그 뒤에 기록이 바뀌어 되돌리지 않았습니다. 기록에서 직접 지워 주세요.'))
  }
  if (entry.isLocked) throw entryLocked(entry)
  if (back.created) {
    core.entries.remove([entry.id])
    return
  }
  core.entries.update(entry.id, { content: back.before })
  // 첨부는 휴지통으로 간다
  for (const id of back.made) core.attachments.remove(id)
}

export const recordPlaces = (core: Core, query: string): ClipPlace[] =>
  places(core, query, 6).map((p) => (core.entries.require(p.id).isLocked ? { ...p, locked: true } : p))

/** 있는 줄임말의 글은 덮지 않는다 */
export function saveSnippet(core: Core, text: string, keyword: string): void {
  const key = keyword.trim()
  if (!key) throw new Error(tr('단축어를 입력하세요.'))
  if (Object.hasOwn(core.snippets.all(), key) || Object.hasOwn(core.snippets.stored(), key)) {
    throw new Error(tr('같은 줄임말이 이미 있습니다. 다른 말을 적어 주세요.'))
  }
  core.snippets.save(key, text)
}
