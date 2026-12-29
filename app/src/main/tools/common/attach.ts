/** 도구가 만든 것을 기록과 할 일에 붙인다. 이미 있는 글은 바꾸지 않고 끝에만 덧붙인다 */
import { tr } from '../../../shared/i18n'
import { appendCapture, appendText, captureBody } from '../../../shared/quick-note'
import { parseQuickTask } from '../../../shared/quick-task'
import { localDate } from '../../../shared/text'
import type { AttachTo, Place } from '../../../shared/tools/place'
import type { Attachment, Entry } from '../../../shared/types'
import type { Core } from '../../core'
import { appendItems } from '../../repos/task-lines'

export const placeOf = (e: Pick<Entry, 'id' | 'title'>): Place => ({ id: e.id, title: e.title })

/** 본문에 적을 그림. 이름에 빈칸이나 괄호가 있어도 그림으로 읽히게 한다 */
export const pictureText = ({ fileName, ref }: Pick<Attachment, 'fileName' | 'ref'>): string =>
  `![${fileName.replace(/\.[^.]+$/, '').replace(/[[\]\\]/g, '')}](${destOf(ref)})`
/** 본문에 적을 파일. 편집기가 첨부를 넣을 때와 같은 모양이다. 편집기는 첨부의 이름을 적힌 그대로 보이므로 역슬래시로 막지 않는다 */
export const fileText = ({ fileName, ref }: Pick<Attachment, 'fileName' | 'ref'>): string => `[${fileName.replace(/[[\]]/g, ' ')}](${destOf(ref)})`
const destOf = (ref: string): string => (/[\s()]/.test(ref) ? `<${ref}>` : ref)
/** 붙일 기록과, 그 본문에 적는 방법 */
export interface Spot {
  entry: Entry
  write(content: string, piece: string): string
}
/** name: 오늘 일지에 적을 수 없어 새 기록을 만들 때의 제목 */
export function spotOf(core: Core, to: Exclude<AttachTo, { type: 'here' }>, name: string, now = new Date()): Spot {
  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  if (to.type === 'entry') {
    const entry = core.entries.require(to.id)
    if (entry.deletedAt) throw new Error(tr('휴지통에 있는 기록입니다. 다른 기록을 고르세요.'))
    if (entry.isLocked) throw new Error(tr('편집을 막아 둔 기록입니다. 다른 기록을 고르세요.'))
    return { entry, write: appendText }
  }
  const today = core.entries.journal(localDate(now), true)!
  if (to.type === 'task') {
    // 빠른 메모처럼 '금요일까지'를 날짜로 읽고, 적지 않았으면 오늘로 한다
    const { text, due } = parseQuickTask(to.text.replace(/\s+/g, ' ').trim(), localDate(now), core.workDays())
    if (!text) throw new Error(tr('할 일을 입력하세요.'))
    if (today.isLocked) throw new Error(tr('오늘 일지가 잠겨 있습니다. 잠금을 해제한 뒤 다시 하세요.'))
    // 할 일의 둘째 줄에 둔다. 할 일 목록에는 글만 보인다
    return { entry: today, write: (content, piece) => appendItems(content, [`- [ ] ${text} >${due ?? localDate(now)}`, `  ${piece}`]) }
  }
  if (!today.isLocked) return { entry: today, write: (content, piece) => appendCapture(content, piece, time) }
  // 빠른 메모와 같이, 편집을 막아 둔 일지는 두고 새 기록에 남긴다
  const entry = core.entries.create({ title: `${localDate(now)} ${name}`, content: '' })
  return { entry, write: (_, piece) => captureBody(piece, time) }
}
/** 본문에 적는다. 적지 못하면 undo로 앞서 저장한 파일을 치운다 */
export function append(core: Core, spot: Spot, piece: string, undo: () => void): Place {
  const { id } = spot.entry
  try {
    core.entries.update(id, { content: spot.write(core.entries.require(id).content, piece) })
  } catch (e) {
    undo()
    throw e
  }
  return placeOf(spot.entry)
}

const plain = (t: string): string => t.normalize('NFC').toLowerCase().replace(/\s+/g, '')
/** 붙일 기록 찾기. 적은 글이 없으면 최근에 본 것부터 */
export function places(core: Core, query: string, limit = 8): Place[] {
  const all = core.entries.titles()
  const q = plain(query)
  if (q) return all.filter((e) => plain(e.title).includes(q)).slice(0, limit).map(placeOf)
  const recent = (core.settings.get('recent_entry_ids') ?? '').split(',').filter(Boolean)
  const seen = recent.flatMap((id) => all.find((e) => e.id === id) ?? [])
  return [...seen, ...all.filter((e) => !recent.includes(e.id))].slice(0, limit).map(placeOf)
}
