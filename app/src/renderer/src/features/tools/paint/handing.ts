/** 다른 화면이 넘긴 그림을 연다. 레이어가 있으면 이어서 고친다 */
import type { DraftInfo, Handed, PictureHome } from '../../../../../shared/tools/paint'
import { toast } from '../../../lib/toast'
import { confirm } from '../../../ui'
import { dress, frameOf } from '../common/annotate/look'
import { hasLook } from '../common/annotate/model'
import { unpack } from '../common/annotate/pack'
import { toBytes } from '../common/picture'
import { homeOf, leftDrafts, owe, resumeDraft, setHome, setOrigin, stepNow } from './drafts'
import { VERSION, versionOf } from './file'
import { paint, usePaint } from './store'
import { tr } from '../../../../../shared/i18n'

/** 주석 창에서 만든 레이어. 테두리와 여백은 바탕에 굽고 주석은 그만큼 민다 */
async function openMarks(name: string, layers: Uint8Array<ArrayBuffer>): Promise<number | null> {
  const work = await unpack(layers)
  if (!work) return null
  const { source, bytes, doc: { layers: marks, look, unit } } = work
  const { pad, border } = frameOf(look, unit)
  const by = Math.round(pad + border)
  const base = hasLook(look) || !bytes ? await toBytes(dress(source, look, unit), 'image/png') : bytes
  return paint.files.marked(name, base, marks.map((m) => ({ ...m, x: m.x + by, y: m.y + by })), unit)
}
async function openLayers(name: string, layers: Uint8Array<ArrayBuffer>): Promise<number | null> {
  return versionOf(layers) === VERSION ? paint.files.layered(name, layers) : openMarks(name, layers)
}
const isSame = (a: PictureHome | null, b: PictureHome): boolean => a?.entryId === b.entryId && a.ref === b.ref

/** arrival: 주 프로세스가 건넨 번호. 고른 파일에는 없다 */
export async function receive({ name, bytes, layers, crop, home, spot, into, fresh }: Handed, arrival?: number): Promise<void> {
  if (home) {
    const open = usePaint.getState().files.find((f) => isSame(homeOf(f.id), home))
    const old = open && homeOf(open.id)
    // 이미 열어 둔 그림이면 그것을 보인다. 그사이 파일이 바뀌었으면 새로 연다
    if (open && old?.stamp === home.stamp && !fresh) {
      setHome(open.id, { ...old, nth: home.nth })
      return paint.files.show(open.id)
    }
    const left = (await leftDrafts()).find((d) => isSame(d.home, home) && d.home?.stamp === home.stamp)
    if (left && !fresh && (await wantsRest(left))) return resumeDraft(left.id)
  }
  const again = layers && (await openLayers(name, layers))
  const file = again ?? (await paint.files.open(name, bytes))
  // 읽지 못한 레이어는 지우지 않는다. 저장하면 새 그림으로 넣는다
  if (home) setHome(file, { ...home, own: home.own && again !== null })
  else setOrigin(file, { named: !!spot, spots: spot ? [{ ...spot, step: stepNow() }] : [], into })
  if (crop) {
    // 그사이 다른 그림을 눌렀어도 이 그림을 자른다
    paint.send.files.show(file)
    await paint.page.crop(crop)
  }
  // 아직 어디에도 없는 그림이다. 고치지 않고 닫아도 묻고, 꺼져도 이어서 한다
  if (fresh) {
    if (arrival !== undefined) owe(file, arrival)
    await paint.files.touch(file)
  }
  if (layers && again === null) toast(tr('레이어를 읽지 못해 합친 그림을 열었습니다. 저장하면 새 그림으로 넣습니다.'))
}
const wantsRest = ({ name }: DraftInfo): Promise<boolean> =>
  confirm({ title: tr('고치던 것이 남아 있습니다'), message: tr('‘{name}’을 고치다가 저장하지 않고 앱이 꺼졌습니다. 이어서 할까요? 취소하면 기록에 있는 그림을 엽니다.', { name }), confirmLabel: tr('이어서 하기') })
