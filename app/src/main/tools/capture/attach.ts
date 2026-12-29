/** 찍은 그림을 저장하고 기록과 할 일에 붙인다 */
import type { AttachTo, Place } from '../../../shared/tools/place'
import type { Attachment } from '../../../shared/types'
import type { Core } from '../../core'
import { stamp } from '../../services/data/files'
import { append, pictureText, placeOf, spotOf } from '../common/attach'
import { tr } from '../../../shared/i18n'

type Png = Uint8Array<ArrayBuffer>
const HEAD = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
/** 도구 창이 보낸 것이 그림인지 */
export function checkPng(png: unknown): asserts png is Png {
  if (!(png instanceof Uint8Array) || HEAD.some((b, i) => png[i] !== b)) throw new Error(tr('그림을 받지 못했습니다. 다시 찍어 주세요.'))
}

export const pictureName = (now = new Date()): string => `capture_${stamp(now)}.png`
/** 그림과 그 그림을 다시 고치는 자료 */
export interface Drawing {
  png: Png
  layers: Uint8Array | null
}
export const store = (core: Core, entryId: string, { png, layers }: Drawing, now = new Date()): Attachment =>
  core.attachments.addBytes(core.entries.require(entryId).id, png, pictureName(now), 'image/png', layers)

/** 그림을 먼저 저장하고 본문에 적는다. 본문에 적지 못하면 그림을 남기지 않는다. 찍은 그림은 작은 창에 그대로 있다 */
export function attach(core: Core, drawing: Drawing, to: Exclude<AttachTo, { type: 'here' }>, now = new Date()): { place: Place; made: Attachment } {
  const spot = spotOf(core, to, tr('화면 캡처'), now)
  const made = store(core, spot.entry.id, drawing, now)
  return { place: append(core, spot, pictureText(made), () => discard(core, made)), made }
}
function discard(core: Core, a: Attachment): void {
  const gone = core.attachments.remove(a.id)
  if (gone?.stored) core.attachments.removeTrash([gone.stored])
}
/** 이미 그 기록에 저장한 그림을 본문 끝에 적는다 */
export function mention(core: Core, a: Attachment): Place {
  const { entry, write } = spotOf(core, { type: 'entry', id: a.entryId }, '')
  core.entries.update(entry.id, { content: write(entry.content, pictureText(a)) })
  return placeOf(entry)
}
/** 적지 못하면 그림도 치운다. 그림은 만든 창에 그대로 있다 */
export function mentionOrDrop(core: Core, a: Attachment): Place {
  try {
    return mention(core, a)
  } catch (e) {
    discard(core, a)
    throw e
  }
}
