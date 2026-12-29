/** 고친 그림을 기록에 넣는다. 본문은 그 그림의 주소만 바꾸고 나머지는 한 글자도 건드리지 않는다 */
import type { AddRequest, Bytes, PictureFormat, PictureHome, Put, PutRequest } from '../../../shared/tools/paint'
import type { AttachTo } from '../../../shared/tools/place'
import type { Attachment } from '../../../shared/types'
import type { Core } from '../../core'
import { pictureSpots } from '../../repos/replace'
import { append, pictureText, spotOf } from '../common/attach'
import type { Pictures } from '../common/host'
import { tr } from '../../../shared/i18n'
import { editedMark, unmarked } from '../../../shared/file-marks'

/** 주소에 붙은 크기 표기 */
const SIZE = /#snotion-width=\d+$/i
/** nth번째 자리의 그림 주소를 바꾼 본문. 그사이 줄었으면 마지막 것을 바꾼다. 그런 그림이 없으면 null */
export function swapPicture(content: string, isIt: (address: string) => boolean, nth: number, ref: string): string | null {
  const spots = pictureSpots(content).filter(([a, b]) => isIt(content.slice(a, b)))
  const spot = spots[nth] ?? spots.at(-1)
  if (!spot) return null
  const old = content.slice(...spot)
  const next = ref + (SIZE.exec(old.replace(/>$/, ''))?.[0] ?? '')
  return content.slice(0, spot[0]) + (old.startsWith('<') || /[\s()]/.test(next) ? `<${next}>` : next) + content.slice(spot[1])
}
const withType = (stem: string, format: PictureFormat): string => `${stem}.${format === 'image/jpeg' ? 'jpg' : format.slice(6)}`
/** 고친 그림의 이름. 거듭 고쳐도 한 번만 붙는다 */
export const editedName = (name: string, format: PictureFormat): string =>
  withType(unmarked(name.replace(/\.[^.]+$/, '')) + editedMark(), format)
/** 그림이 시작하는 값으로 본 형식 */
export function kindOf(b: Bytes): PictureFormat | null {
  if (b[0] === 0x89 && b[1] === 0x50) return 'image/png'
  if (b[0] === 0xff && b[1] === 0xd8) return 'image/jpeg'
  return b[0] === 0x52 && b[8] === 0x57 ? 'image/webp' : null
}

function typeOf(b: Bytes): PictureFormat {
  const format = kindOf(b)
  if (!format) throw new Error(tr('그림을 받지 못했습니다. 다시 저장해 주세요.'))
  return format
}
/** 지금 파일의 자리와, 다음에 바뀌었는지 볼 값 */
export async function homeOf(
  pictures: Pictures, ref: string, entryId: string, core: Core, nth: number, own: boolean
): Promise<{ home: PictureHome; bytes: Bytes; layers: Bytes | null }> {
  const { bytes, layers, stamp, fileName, shared, same } = await pictures.read(ref, entryId)
  const home = { entryId, title: core.entries.require(entryId).title, ref, fileName, stamp, nth, own: own || !!layers, shared, same }
  return { home, bytes: bytes as Bytes, layers: layers as Bytes | null }
}

export async function put(core: Core, pictures: Pictures, { picture, layers, home, replace }: Omit<PutRequest, 'drafts'>): Promise<Put> {
  const { entryId, ref, nth } = home
  const entry = core.entries.require(entryId)
  if (entry.deletedAt) throw new Error(tr('그림이 있던 기록이 휴지통에 있습니다. 파일로 내보내거나 기록을 되살린 뒤 다시 저장하세요.'))
  if (entry.isLocked) throw new Error(tr('편집을 막아 둔 기록입니다. 기록의 잠금을 풀거나 그림을 파일로 내보내세요.'))
  const format = typeOf(picture)
  if (replace) {
    // 닫고 다시 열라고 하면 고친 것을 잃는다
    if ((await pictures.read(ref, entryId)).stamp !== home.stamp) throw new Error(tr('그사이 기록의 그림이 바뀌어 덮어쓰지 않았습니다. 고친 것은 그대로입니다. 다른 곳에 넣거나 파일로 내보내세요.'))
    const notes: string[] = []
    try {
      await pictures.replace(ref, entryId, picture, home.stamp, layers)
    } catch (e) {
      // 그림을 바꾼 뒤의 뒷정리만 못 했으면 저장은 된 것이다. 이어 하기 파일을 지워야 하므로 마저 간다
      const now = await pictures.read(ref, entryId).catch(() => null)
      if (!now || now.stamp === home.stamp || !Buffer.from(now.bytes).equals(picture)) throw e
      notes.push(e instanceof Error ? e.message : String(e))
    }
    return { home: (await homeOf(pictures, ref, entryId, core, nth, true)).home, notes }
  }
  const file = core.attachments.resolvePath(ref, entryId)
  const a = core.attachments.addBytes(entryId, picture, editedName(home.fileName, format), format, layers)
  // 첨부를 만드는 사이에 본문이 바뀌지 않는다. 읽고 쓰는 동안 다른 일이 끼어들지 않는다
  const { content } = core.entries.require(entryId)
  const next = file && swapPicture(content, (x) => core.attachments.resolvePath(x, entryId) === file, nth, a.ref)
  if (next) core.entries.update(entryId, { content: next })
  return {
    home: (await homeOf(pictures, a.ref, entryId, core, next ? nth : 0, true)).home,
    notes: next ? [] : [tr('본문에 그 그림이 없어 첨부에만 넣었습니다.')]
  }
}
type New = Pick<AddRequest, 'picture' | 'layers' | 'name'>
const nameOf = (name: string, picture: Bytes): { file: string; type: PictureFormat } => {
  const type = typeOf(picture)
  const stem = name.replace(/\.(?:png|jpe?g|webp|bmp)$/i, '').trim() || tr('그림')
  return { file: withType(stem, type), type }
}
/** 본문의 '/' 메뉴가 기다리는 그림. 본문에는 그 기록을 연 화면이 넣는다 */
export function store(core: Core, entryId: string, { picture, layers, name }: New): Attachment {
  const { file, type } = nameOf(name, picture)
  // 휴지통에 있거나 편집을 막아 둔 기록이면 까닭을 던진다. 그림은 창에 그대로 있다
  return core.attachments.addBytes(spotOf(core, { type: 'entry', id: entryId }, '').entry.id, picture, file, type, layers)
}
export async function add(
  core: Core, pictures: Pictures, { picture, layers, name }: New, to: Exclude<AttachTo, { type: 'here' }>
): Promise<Put> {
  const { file, type } = nameOf(name, picture)
  const spot = spotOf(core, to, tr('그림'))
  const a = core.attachments.addBytes(spot.entry.id, picture, file, type, layers)
  const { id } = append(core, spot, pictureText(a), () => {
    const gone = core.attachments.remove(a.id)
    if (gone?.stored) core.attachments.removeTrash([gone.stored])
  })
  return { home: (await homeOf(pictures, a.ref, id, core, 0, true)).home, notes: [] }
}
