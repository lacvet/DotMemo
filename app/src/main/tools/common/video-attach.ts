/** 만든 영상을 기록에 붙인다. 작으면 첨부하고, 크면 media 폴더에 두고 링크를 적는다 */
import { stat } from 'node:fs/promises'
import { basename } from 'node:path'
import { pathToFileURL } from 'node:url'
import { encode, fileLinkMd, readFileLink } from '../../../shared/file-link'
import type { AttachTo, Inserted, Place } from '../../../shared/tools/place'
import { type Attached, LINK_OVER } from '../../../shared/tools/record'
import type { Attachment } from '../../../shared/types'
import type { Core } from '../../core'
import { append, fileText, placeOf, spotOf } from './attach'
import { flushed, type MediaFiles } from './media-files'
import { inUse } from './media-uses'
import { tr } from '../../../shared/i18n'

function linkTo(path: string): string {
  const place = readFileLink(pathToFileURL(path).href)
  if (!place) throw new Error(tr('영상 폴더의 위치를 링크로 적을 수 없습니다.'))
  return fileLinkMd(place)
}
/**
 * 첨부 폴더로 옮긴다. 복사한 것의 크기가 같고 디스크에 다 내려갔을 때만 앞의 것을 지운다.
 * 내리지 못했거나, 동영상 프로젝트가 쓰거나 쓰는지 알 수 없으면 둘 다 둔다
 */
async function moveIn(core: Core, files: MediaFiles, name: string, entryId: string): Promise<{ made: Attachment; done(): Promise<void> }> {
  const from = files.path(name)
  const { size } = await stat(from)
  const [made] = await core.attachments.addFiles(entryId, [from])
  if (made?.fileSize !== size) throw new Error(tr('녹화를 첨부하지 못했습니다. 녹화 파일은 그대로 있습니다.'))
  const kept = core.attachments.resolvePath(made.filePath, made.entryId)
  const safe = !!kept && (await flushed(kept))
  return {
    made,
    async done() {
      const { projects, unsure } = await inUse(files, name)
      if (safe && !unsure && !projects.length) await files.remove(name)
    }
  }
}
/** 본문에 적지 못했으면 넣은 첨부를 치운다 */
function drop(core: Core, made: Attachment): void {
  const gone = core.attachments.remove(made.id)
  if (gone?.stored) core.attachments.removeTrash([gone.stored])
}
const isLarge = async (files: MediaFiles, name: string): Promise<boolean> => (await stat(files.path(name))).size > LINK_OVER

/** title: 오늘 일지에 적을 수 없어 새 기록을 만들 때의 제목 */
export async function attach(core: Core, files: MediaFiles, name: string, to: Exclude<AttachTo, { type: 'here' }>, title: string, now = new Date()): Promise<Attached> {
  const linked = await isLarge(files, name)
  const spot = spotOf(core, to, title, now)
  if (linked) return { linked, place: append(core, spot, linkTo(files.path(name)), () => {}) }
  const { made, done } = await moveIn(core, files, name, spot.entry.id)
  const place = append(core, spot, fileText(made), () => drop(core, made))
  await done()
  return { linked, place }
}
/** 이미 파일로 저장한 영상을 붙인다. 그 파일은 옮기지 않는다. 작으면 베껴 첨부하고, 크면 그 자리를 링크로 적는다 */
export async function attachFile(core: Core, path: string, to: Exclude<AttachTo, { type: 'here' }>, title: string, now = new Date()): Promise<Attached> {
  const linked = (await stat(path)).size > LINK_OVER
  const spot = spotOf(core, to, title, now)
  if (linked) return { linked, place: append(core, spot, linkTo(path), () => {}) }
  const [made] = await core.attachments.addFiles(spot.entry.id, [path])
  if (!made) throw new Error(tr('영상을 첨부하지 못했습니다. 저장한 파일은 그대로 있습니다.'))
  return { linked, place: append(core, spot, fileText(made), () => drop(core, made)) }
}
/** 본문에 넣을 것을 만든다. 적는 일은 편집기가 한다 */
export async function insertion(core: Core, files: MediaFiles, name: string, entryId: string): Promise<Inserted> {
  if (await isLarge(files, name)) return { link: files.path(name) }
  const { made, done } = await moveIn(core, files, name, core.entries.require(entryId).id)
  await done()
  return made
}

/** insertion으로 만든 것을 그 기록의 끝에 적는다. 넣으려던 본문이 그사이 없어졌을 때 쓴다. made: 첨부의 번호나 링크할 파일의 자리 */
export async function mention(core: Core, files: MediaFiles, made: string, entryId: string): Promise<Place> {
  const a = core.attachments.get(made)
  if (a && a.entryId !== entryId) throw new Error(tr('첨부를 찾지 못했습니다.'))
  const spot = spotOf(core, { type: 'entry', id: entryId }, '')
  if (a) return append(core, spot, fileText(a), () => {})
  // 화면이 준 자리를 그대로 믿지 않는다. 녹화 폴더에 있는 그 이름만 적는다
  const path = files.path(basename(made))
  await stat(path)
  return append(core, spot, linkTo(path), () => {})
}

/** 녹화를 가리키는 기록. 파일 이름으로 찾는다. 데이터 폴더를 옮겨도 이름은 그대로다 */
export function usesOf(core: Core, names: readonly string[]): Map<string, Place[]> {
  const out = new Map<string, Place[]>(names.map((n) => [n, []]))
  if (!names.length) return out
  for (const e of core.entries.mentioning('/media/')) {
    for (const n of names) if (e.content.includes(`/${encode(basename(n))}`)) out.get(n)!.push(placeOf(e))
  }
  return out
}
