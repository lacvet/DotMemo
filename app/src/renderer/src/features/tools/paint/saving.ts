/** 기록에 저장한다. 기록에서 연 그림은 그 자리에, 아니면 고른 곳에 넣는다. 가린 것이 있으면 원래 그림의 자리에 덮어쓰는 것이 기본이다 */
import { type AddRequest, type Bytes, MAX_PICTURE, type PictureFormat, type PictureHome, type Put, type PutRequest } from '../../../../../shared/tools/paint'
import { api } from '../../../lib/api'
import { toast } from '../../../lib/toast'
import { confirm } from '../../../ui'
import { fileSize } from '../../../lib/format'
import { PLAIN } from '../common/annotate/model'
import { pack } from '../common/annotate/pack'
import { formatOf } from '../common/picture'
import { draftsOf, forgetDrafts, homeOf, originOf, setHome, setOrigin } from './drafts'
import type { Made, Outlook } from './engine/parts/save'
import type { FileState } from './engine/state'
import { Refusal, tellError } from './refusal'
import { paint, usePaint } from './store'
import { askPlace } from './view/PlaceDialog'
import { askHow } from './view/SaveDialog'
import { sentences, tr } from '../../../../../shared/i18n'

/** 저장하는 동안에는 고치지 못한다 */
export async function whileSaving(work: () => Promise<void>): Promise<void> {
  if (usePaint.getState().saving) return
  usePaint.setState({ saving: true })
  try {
    await work()
  } catch (e) {
    tellError(e)
  } finally {
    usePaint.setState({ saving: false })
  }
}
/** 저장하는 중이면 끝날 때까지 기다린다 */
export const saved = (): Promise<void> => new Promise((done) => {
  if (!usePaint.getState().saving) return done()
  const off = usePaint.subscribe((x) => {
    if (x.saving) return
    off()
    done()
  })
})

/** 레이어를 파일 하나로. 너무 크면 합친 그림만 저장할지 묻는다. 그만두면 undefined */
async function layersOf({ layers, width, height }: Made, format: PictureFormat): Promise<Bytes | null | undefined> {
  if (!layers) return null
  let all: Bytes | null
  if (layers instanceof Uint8Array) all = layers
  else {
    const { base, marks, unit } = layers
    all = await pack({
      source: Object.assign(document.createElement('canvas'), { width, height }),
      bytes: base, doc: { layers: marks, crop: null, look: PLAIN, unit }
    }, format)
  }
  if (!all || all.byteLength <= MAX_PICTURE) return all
  const flat = await confirm({
    title: tr('레이어를 함께 저장하기에는 너무 큽니다'),
    message: tr('레이어가 {fileSize}입니다. {fileSize2}까지 저장할 수 있습니다. 레이어를 몇 장 합치고 다시 저장하거나, 합친 그림만 저장하세요. 합친 그림만 저장하면 닫은 뒤에는 레이어를 고칠 수 없습니다.', { fileSize: fileSize(all.byteLength), fileSize2: fileSize(MAX_PICTURE) }),
    confirmLabel: tr('합친 그림만 저장')
  })
  return flat ? null : undefined
}
/** 새 첨부의 형식. JPEG에는 비치는 곳을 담을 수 없다 */
const formatFor = (name: string, { clear }: Outlook, replace: boolean): PictureFormat => {
  const format = formatOf(name)
  if (!format) throw new Refusal(tr('이 형식의 그림은 바꿔 저장할 수 없습니다. 파일로 내보내세요.'))
  return format === 'image/jpeg' && clear && !replace ? 'image/png' : format
}
/** 만들어 보내고, 저장한 자리를 적어 둔다. 레이어가 너무 커서 그만두면 null */
async function send(file: number, format: PictureFormat, put: (r: Pick<PutRequest, 'picture' | 'layers' | 'drafts'>) => Promise<Put>): Promise<Put | null> {
  const made = await paint.save.make(file, format)
  let ok = false
  try {
    const layers = await layersOf(made, format)
    if (layers === undefined) return null
    const done = await put({ picture: made.picture, layers, drafts: draftsOf(file) })
    ok = true
    forgetDrafts(file)
    setHome(file, done.home)
    await paint.files.rename(file, done.home.fileName)
    return done
  } finally {
    await paint.save.done(ok)
  }
}
const tell = (said: string, { home, notes }: Put): void =>
  toast(sentences(said, ...notes), { label: tr('기록 열기'), run: () => void api.paint.openEntry(home.entryId).catch(tellError) })

async function putBack(file: number, home: PictureHome): Promise<void> {
  const outlook = await paint.save.outlook(file)
  const white = outlook.clear && formatOf(home.fileName) === 'image/jpeg'
  const asks = outlook.gone || (home.own && (home.shared || white))
  const how = asks ? await askHow(home, outlook) : { replace: home.own }
  if (!how) return
  const { replace } = how
  const done = await send(file, formatFor(home.fileName, outlook, replace), (r) => api.paint.put({ ...r, home, replace }))
  if (!done) return
  const twins = replace && outlook.gone && done.home.same.length ? tr(' 가리지 않은 같은 그림이 앱에 더 있습니다.') : ''
  markDone()
  tell(replace ? tr('기록의 그림을 바꿨습니다.{twins}', { twins }) : tr('고친 그림을 기록에 넣었습니다. 원래 그림은 첨부에 남습니다.'), done)
}
/** 저장이 끝났다고 알린다. 단추와 그림판이 보고 움직인다 */
export const markDone = (): void => usePaint.setState((x) => ({ done: x.done + 1 }))
async function putNew(file: number, name: string, known: AddRequest['to'] | null): Promise<void> {
  const outlook = await paint.save.outlook(file)
  const to = known ?? (await askPlace(outlook))
  if (!to) return
  const format = formatFor(formatOf(name) ? name : `${name}.png`, outlook, false)
  const done = await send(file, format, (r) => api.paint.add({ ...r, name, to }))
  if (!done) return
  setOrigin(file, { into: to.type === 'here' ? null : originOf(file).into })
  markDone()
  tell(to.type === 'task' ? tr('할 일을 만들고 그림을 붙였습니다.') : to.type === 'here' ? tr('‘{title}’에 넣었습니다.', { title: done.home.title || tr('제목 없음') }) : tr('‘{title}’에 붙였습니다.', { title: done.home.title || tr('제목 없음') }), done)
}
export const fileNow = (): FileState | undefined => {
  const { files, doc } = usePaint.getState()
  return files.find((x) => x.id === doc?.file)
}
/** 그림이 있던 기록에 저장한다. 본문의 '/' 메뉴가 기다리면 그 자리에 넣는다 */
export async function putPicture(): Promise<void> {
  const f = fileNow()
  if (!f) return
  const home = homeOf(f.id)
  const { into } = originOf(f.id)
  if (home && !f.changed) return toast(tr('저장한 뒤로 고친 것이 없습니다.'))
  await whileSaving(() => (home ? putBack(f.id, home) : putNew(f.id, f.name, into && { type: 'here', into: into.id })))
}
/** 어디에 붙일지 묻는다 */
export async function placePicture(): Promise<void> {
  const f = fileNow()
  if (f) await whileSaving(() => putNew(f.id, f.name, null))
}
