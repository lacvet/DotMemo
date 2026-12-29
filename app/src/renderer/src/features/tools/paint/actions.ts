/** 열기, 붙여넣기, 내보내기, 닫기. 단추와 단축키가 함께 부른다 */
import type { PaintInbox } from '../../../../../shared/tools/paint'
import { api } from '../../../lib/api'
import { toast } from '../../../lib/toast'
import { confirm } from '../../../ui'
import { draftsOf, dropDrafts, got, isOwed, originOf, releaseAll, resumeDraft, setHome, setOrigin } from './drafts'
import { receive } from './handing'
import { Refusal, tellError } from './refusal'
import { saved } from './saving'
import { paint, usePaint } from './store'
import { listed, tr } from '../../../../../shared/i18n'

const ACCEPT = 'image/png,image/jpeg,image/webp,image/bmp'
/** 읽기만 하는 것까지 */
const OPENS = /\.(png|jpe?g|webp|bmp)$/i
const cannot = (name: string): Refusal => new Refusal(tr('‘{name}’은 열 수 없습니다. PNG, JPEG, WebP, BMP 그림만 엽니다.', { name }))
type Bytes = Uint8Array<ArrayBuffer>
export const guard = (work: Promise<unknown>): Promise<void> => work.then(() => {}, tellError)

async function openFile(f: File, aside = false): Promise<number> {
  if (!OPENS.test(f.name)) throw cannot(f.name)
  const id = await paint.files.open(f.name, new Uint8Array(await f.arrayBuffer()), aside)
  setOrigin(id, { named: true })
  return id
}
export async function takeFiles(files: Iterable<File>): Promise<void> {
  for (const f of files) await guard(openFile(f))
}
/** 이렇게 고르거나 끌어다 놓은 파일은 자리를 알 수 없어 덮어쓰지 못한다. 얹거나 붙일 그림을 고를 때 쓴다 */
async function choose(): Promise<File[]> {
  const input = document.createElement('input')
  Object.assign(input, { type: 'file', accept: ACCEPT, multiple: true })
  return new Promise((done) => {
    input.onchange = () => done([...(input.files ?? [])])
    input.oncancel = () => done([])
    input.click()
  })
}
/** 고른 파일을 열고, 연 것이 있는지 돌려준다 */
export async function openFiles(): Promise<boolean> {
  const was = usePaint.getState().files.length
  await guard(api.paint.pick().then(async ({ pictures, failed }) => {
    for (const why of failed) tellError(new Refusal(why))
    for (const p of pictures) await guard(receive(p))
  }))
  return usePaint.getState().files.length > was
}
/** 보던 그림을 그대로 두고 옆에 연다. 연 것의 번호를 돌려준다 */
export async function openAside(): Promise<number[]> {
  const out: number[] = []
  for (const f of await choose()) await guard(openFile(f, true).then((id) => { out.push(id) }))
  return out
}
/** 연 그림에 새 레이어로 넣는다. 더 크면 바탕을 넓힐지 묻는다 */
async function addLayer(name: string, bytes: Bytes): Promise<void> {
  const { view, room } = usePaint.getState()
  const at = { x: (room.w / 2 - view.x) / view.z, y: (room.h / 2 - view.y) / view.z }
  const big = await paint.files.layer(name, bytes, at)
  if (big) {
    const grow = await confirm({
      title: tr('넣을 그림이 더 큽니다'), message: tr('넣을 그림은 {w} × {h}입니다. 바탕을 그만큼 넓힐까요? 넓히지 않으면 넘치는 곳이 잘립니다.', { w: big.w, h: big.h }), confirmLabel: tr('넓히기')
    })
    await paint.files.layer(name, bytes, at, grow)
  }
  usePaint.setState({ tool: 'move' })
}
/** 연 그림이 있으면 새 레이어로, 없거나 fresh면 새 그림으로 */
export async function pastePicture(fresh: boolean): Promise<void> {
  await guard((async () => {
    const bytes = await api.paint.paste()
    if (!bytes) throw new Refusal(tr('클립보드에 그림이 없습니다. 그림을 복사한 뒤 다시 붙여넣으세요.'))
    if (fresh || !usePaint.getState().doc) await paint.files.open(tr('붙여넣은 그림'), bytes)
    else await addLayer(tr('붙여넣은 그림'), bytes)
  })())
}
export async function openAsLayer(): Promise<void> {
  for (const f of await choose()) await guard(f.arrayBuffer().then((b) => addLayer(f.name.replace(/\.\w+$/, ''), new Uint8Array(b))))
}
/** 고른 곳을 복사한다. 자르면 그 자리를 지운다 */
export async function copyPiece(cut: boolean): Promise<void> {
  await guard((async () => {
    await api.paint.copy(await paint.files.piece())
    if (cut) await paint.select.erase(tr('잘라내기'), 'x')
  })())
}
export async function copyPicture(): Promise<void> {
  if (!usePaint.getState().doc) return
  await guard(paint.read.picture('image/png').then(api.paint.copy).then(() => toast(tr('합친 그림을 복사했습니다.'))))
}
async function shut(id: number): Promise<void> {
  await paint.files.close(id)
  await dropDrafts(id)
  setHome(id, null)
  const { into } = originOf(id)
  setOrigin(id, null)
  if (into) await api.paint.letGo(into.id)
}
export async function closeFile(id: number): Promise<void> {
  const f = usePaint.getState().files.find((x) => x.id === id)
  if (!f) return
  const drop = !f.changed || (await confirm({ title: tr('\'{name}\'을 닫을까요?', { name: f.name }), message: tr('저장하지 않은 것이 사라집니다. 되돌릴 수 없습니다.'), confirmLabel: tr('버리고 닫기'), danger: true }))
  if (drop) await guard(shut(id))
}
/** 창을 닫으려고 할 때 */
async function closeWindow(): Promise<void> {
  await saved()
  const changed = usePaint.getState().files.filter((f) => f.changed)
  const drop = !changed.length || (await confirm({
    title: tr('저장하지 않은 그림이 {n}장 있습니다', { n: changed.length }), message: tr('{map}\n닫으면 고친 것이 사라집니다.', { map: listed(changed.map((f) => f.name)) }), confirmLabel: tr('버리고 닫기'), danger: true
  }))
  if (!drop) return
  for (const f of usePaint.getState().files) if (draftsOf(f.id).length) await shut(f.id)
  await releaseAll([...opened])
  await api.paint.close()
  // 묻는 사이에 그림이 더 와서 닫히지 않았다. 버리기로 한 것만 닫고, 온 것을 이어서 연다
  for (const f of usePaint.getState().files) await shut(f.id)
}
/** 다른 창이 넘긴 것을 받는다. 앞의 것을 다 연 뒤에 다음 것을 연다 */
let last: Promise<void> = Promise.resolve()
/** 받았지만 아직 열지 못한 그림의 수. 캡처한 그림은 열기 전까지 메모리에만 있다 */
let unopened = 0
/** 이 창이 열었거나 열지 못했다고 알린 그림의 번호 */
const opened: number[] = []
export function take({ closing, pictures, quitting, resume, coming, failed, first, shoots }: PaintInbox): Promise<void> {
  usePaint.setState({ coming, first, shoots })
  unopened += pictures.length
  last = last.then(async () => {
    for (const why of failed) tellError(new Refusal(why))
    for (const p of pictures) {
      // 저장할지 묻는 동안 보던 그림을 바꾸지 않는다
      await saved()
      await receive(p, p.id).catch((e: unknown) => {
        tellError(e)
        // 본문이 기다리던 그림이면 바로 답한다
        if (p.into) void api.paint.letGo(p.into.id).catch(() => {})
      })
      unopened--
      opened.push(p.id)
      // 이어 하기에 적을 것이 있으면 다 적은 뒤에 알린다
      if (!isOwed(p.id)) void got([p.id])
    }
    for (const id of resume) {
      await saved()
      await guard(resumeDraft(id))
    }
    if (closing && !quitting) await guard(closeWindow())
  })
  return quitting ? finish() : last
}
/** 끝내기 전에 넘겨받은 그림을 열 시간 (ms). 앞에 묻는 창이 떠 있으면 열지 못한다 */
const OPENING = 2000
/** 앱이 끝나기를 기다리고 있다. 저장하던 것은 마저 저장하고, 메모리에만 있는 그림은 열어서 이어 하기에 적는다 */
async function finish(): Promise<void> {
  await saved()
  if (unopened) await Promise.race([last, new Promise((r) => setTimeout(r, OPENING))])
  const why = await paint.files.finish().catch((e: unknown) => (e instanceof Error ? e.message : String(e)))
  // 잠긴 뒤라면 답할 수 없다. 풀린 뒤에 다시 묻는다
  await api.paint.finished(why ?? (unopened ? tr('그림 편집이 넘겨받은 그림 {unopened}장을 아직 열지 못했습니다.', { unopened }) : null)).catch(() => {})
}
