/** 파일로 저장한다. 새 파일로 쓰는 것이 기본이고, 있던 파일에 덮어쓰는 것은 사람이 골랐을 때만 한다 */
import { DRAFT_LEFT, type PictureFormat, type Spot } from '../../../../../shared/tools/paint'
import { api } from '../../../lib/api'
import { toast } from '../../../lib/toast'
import { confirm } from '../../../ui'
import { formatOf } from '../common/picture'
import { addSpot, dropDrafts, homeOf, originOf, stepNow } from './drafts'
import type { FileState } from './engine/state'
import { tellError } from './refusal'
import { fileNow, markDone, whileSaving } from './saving'
import { paint } from './store'
import { askExport } from './view/ExportDialog'
import { sentences, tr } from '../../../../../shared/i18n'

/** 새 파일의 이름은 연 파일에서 이어받는다. 새로 만든 그림이면 null이고, 날짜와 시각으로 짓는다 */
const nameOf = (f: FileState): string | null => (homeOf(f.id) || originOf(f.id).named ? f.name : null)
/** 저장했으니 이어 하기에 남겨 둘 것이 없다. 지우지 못했으면 알릴 말을 돌려준다. 기록에서 연 그림은 기록에 넣을 때까지 저장한 것이 아니다 */
async function settle(file: number): Promise<string> {
  if (homeOf(file)) return ''
  await paint.files.hold(file)
  const left = await dropDrafts(file).then(() => '', (e: unknown) => {
    console.warn('이어 하기 파일을 지우지 못했습니다', e)
    return ` ${tr(DRAFT_LEFT)}`
  })
  // 파일은 저장했다. 다음에 고치면 새 이어 하기 파일에 적는다
  await paint.files.saved(file)
  return left
}
/** 가렸는데 가리기 전의 파일이 그대로 있으면 알린다 */
function told(file: number, gone: boolean, spot: Spot): string {
  const first = originOf(file).spots.find((x) => !x.made && x.id !== spot.id)
  return gone && first ? tr(' 가리지 않은 원래 파일 ‘{name}’은 그대로 있습니다.', { name: first.name }) : ''
}
const show = (spot: Spot): { label: string; run: () => void } => ({ label: tr('폴더에서 보기'), run: () => void api.paint.showSaved(spot.id).catch(tellError) })
async function made(file: number, spot: Spot, step: number | undefined, gone: boolean): Promise<void> {
  addSpot(file, spot, step)
  const left = await settle(file)
  markDone()
  toast(tr('‘{name}’으로 저장했습니다.{told}{left}', { name: spot.name, told: told(file, gone, spot), left }), show(spot))
}
/** 저장 폴더에 바로 저장한다. 묻지 않는다 */
export async function saveFile(): Promise<void> {
  const f = fileNow()
  if (!f) return
  const last = originOf(f.id).spots.find((x) => x.made)
  const step = stepNow()
  // 거듭 누르면 같은 그림이 번호를 달고 쌓인다
  if (last && last.step === step) return toast(tr('저장한 뒤로 고친 것이 없습니다. ‘{name}’에 있습니다.', { name: last.name }), show(last))
  await whileSaving(async () => {
    const { clear, gone } = await paint.save.outlook(f.id)
    const own = formatOf(f.name) ?? 'image/png'
    // JPEG에는 비치는 곳을 담을 수 없다
    const format = own === 'image/jpeg' && clear ? 'image/png' : own
    await made(f.id, await api.paint.save(nameOf(f), await paint.read.picture(format, f.id)), step, gone)
  })
}
/** 형식과 자리를 고른다 */
export async function saveFileAs(): Promise<void> {
  const f = fileNow()
  if (!f) return
  // 저장하는 사이에 다른 그림을 볼 수 있다
  const step = stepNow()
  await whileSaving(async () => {
    const outlook = await paint.save.outlook(f.id)
    const picture = await askExport({ file: f.id, format: formatOf(f.name) ?? 'image/png', clear: outlook.clear })
    const spot = picture && (await api.paint.saveAs(nameOf(f), picture))
    if (spot) await made(f.id, spot, step, outlook.gone)
  })
}
/** 덮어쓴다고 한 번 확인받은 파일 */
const sure = new Set<number>()
export async function saveOver(spot: Spot): Promise<void> {
  const f = fileNow()
  if (!f) return
  const step = stepNow()
  if (originOf(f.id).spots.find((x) => x.id === spot.id)?.step === step) return toast(tr('‘{name}’에 저장한 뒤로 고친 것이 없습니다.', { name: spot.name }))
  await whileSaving(async () => {
    const { clear } = await paint.save.outlook(f.id)
    const format = formatOf(spot.name) as PictureFormat
    const white = clear && format === 'image/jpeg'
    if (!sure.has(spot.id) || white) {
      const ok = await confirm({
        title: tr('‘{name}’을 바꿀까요?', { name: spot.name }),
        message: sentences(spot.made ? tr('방금 저장한 파일의 내용이 지금 그림으로 바뀝니다. 되돌릴 수 없고, 레이어는 파일에 남지 않습니다.') : tr('원래 파일의 내용이 지금 그림으로 바뀝니다. 되돌릴 수 없고, 레이어는 파일에 남지 않습니다.'), white && tr('JPEG라 비치는 곳은 흰색이 됩니다.')),
        confirmLabel: tr('파일 바꾸기'), danger: true
      })
      if (!ok) return
    }
    await api.paint.saveOver(spot.id, await paint.read.picture(format, f.id))
    sure.add(spot.id)
    addSpot(f.id, spot, step)
    const left = await settle(f.id)
    markDone()
    toast(tr('‘{name}’에 저장했습니다.{left}', { name: spot.name, left }), show(spot))
  })
}
