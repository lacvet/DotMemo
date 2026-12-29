/** 이어 하기: 작업자가 부탁한 것을 파일에 적고, 남은 것을 연다. 연 그림마다 파일 하나다 */
import type { DraftInfo, PictureHome, Spot } from '../../../../../shared/tools/paint'
import { api } from '../../../lib/api'
import { unlocked } from '../common/unlocked'
import type { Ask } from './engine/state'
import { tilesIn } from './file'
import { Refusal } from './refusal'
import { answerWith, type Origin, paint, usePaint } from './store'
import { tr } from '../../../../../shared/i18n'

/** 연 그림(번호)마다 이어 하기 파일과, 저장할 자리 */
const drafts = new Map<number, string>()
/** 이어서 하는 그림이 처음 있던 파일. 새 파일에 다 적으면 지운다 */
const before = new Map<number, string>()

export const homeOf = (file: number): PictureHome | null => usePaint.getState().homes.get(file) ?? null
export const setHome = (file: number, home: PictureHome | null): void => {
  const homes = new Map(usePaint.getState().homes)
  if (home) homes.set(file, home)
  else homes.delete(file)
  usePaint.setState({ homes })
}
const NOWHERE: Origin = { named: false, spots: [], into: null }
export const originOf = (file: number): Origin => usePaint.getState().origins.get(file) ?? NOWHERE
export function setOrigin(file: number, o: Partial<Origin> | null): void {
  const origins = new Map(usePaint.getState().origins)
  if (o) origins.set(file, { ...originOf(file), ...o })
  else origins.delete(file)
  usePaint.setState({ origins })
}
/** 보고 있는 그림의 지금 때 */
export const stepNow = (): number | undefined => {
  const { doc } = usePaint.getState()
  return doc?.steps[doc.at]?.id
}
/** 덮어쓸 수 있는 파일. 방금 저장한 것은 마지막 하나만 둔다 */
export const addSpot = (file: number, spot: Spot, step: number | undefined): void =>
  setOrigin(file, { spots: [...originOf(file).spots.filter((x) => x.id !== spot.id && !(x.made && spot.made)), { ...spot, step }] })
/** 저장한 뒤에 지울 파일들 */
export const draftsOf = (file: number): string[] => [drafts.get(file), before.get(file)].filter((x) => x !== undefined)
export function forgetDrafts(file: number): void {
  release(file)
  setKept(file, false)
  drafts.delete(file)
  before.delete(file)
}
function setKept(file: number, yes: boolean): void {
  const { kept } = usePaint.getState()
  if (kept.has(file) === yes) return
  usePaint.setState({ kept: new Set(yes ? [...kept, file] : [...kept].filter((x) => x !== file)) })
}
/** 저장하지 않고 버렸거나, 파일로 내보냈다 */
export async function dropDrafts(file: number): Promise<void> {
  release(file)
  setKept(file, false)
  const failed: unknown[] = []
  // 하나를 지우지 못해도 나머지는 지운다. 못 지운 것은 기억해 두었다가 다음에 다시 지운다
  for (const ids of [drafts, before]) {
    const id = ids.get(file)
    if (id) await api.paint.draftDrop(id).then(() => ids.delete(file), (e: unknown) => failed.push(e))
  }
  if (failed.length) throw failed[0]
}

// ── 넘겨받은 그림 ──
/** 열었지만 아직 이어 하기에 적지 않은 그림과, 건네받은 번호. 다 적을 때까지 주 프로세스도 들고 있다 */
const owed = new Map<number, number>()
export const owe = (file: number, id: number): void => void owed.set(file, id)
export const isOwed = (id: number): boolean => [...owed.values()].includes(id)
/** 주 프로세스가 들고 있지 않아도 된다고 알린다 */
export async function got(ids: number[]): Promise<void> {
  if (ids.length) await unlocked(() => api.paint.got(ids)).catch((e: unknown) => console.warn('받아 둔 그림을 알리지 못했습니다', e))
}
function release(file: number): void {
  const id = owed.get(file)
  if (id === undefined) return
  owed.delete(file)
  void got([id])
}
/** 연 그림을 모두 버린다. 알리지 못한 것이 남으면 창이 닫히지 않으므로 이미 알린 것까지 다시 알린다 */
export async function releaseAll(ids: number[]): Promise<void> {
  owed.clear()
  await got(ids)
}

async function answer(ask: Ask): Promise<unknown> {
  const { file } = ask
  if (ask.what === 'drop') return dropDrafts(file)
  if (ask.what === 'start') {
    const name = usePaint.getState().files.find((f) => f.id === file)?.name ?? tr('그림')
    // 저장한 뒤에 지우지 못한 파일이 있으면 다음에 다시 지운다
    const stuck = drafts.get(file)
    if (stuck && !before.has(file)) before.set(file, stuck)
    drafts.set(file, await unlocked(() => api.paint.draftStart({ name, home: homeOf(file) })))
    return undefined
  }
  const id = drafts.get(file)
  if (!id) throw new Error(tr('이어 하기 파일이 없습니다.'))
  if (ask.what === 'tile') return unlocked(() => api.paint.draftTile(id, ask.n, ask.bytes))
  if (ask.what === 'read') return unlocked(() => api.paint.draftRead(id, ask.n))
  if (ask.what === 'tidy') return unlocked(() => api.paint.draftTidy(id, ask.keep))
  await unlocked(() => api.paint.draftState(id, ask.json))
  setKept(file, true)
  release(file)
  soon(file, id)
  // 새 파일만으로 돌아올 수 있게 되었다
  const old = before.get(file)
  // 지우지 못했으면 기억해 두었다가 다음에 적거나 저장할 때 다시 지운다
  if (old) await api.paint.draftDrop(old).then(() => before.delete(file), (e: unknown) => console.warn('앞의 이어 하기 파일을 지우지 못했습니다', e))
  return undefined
}

answerWith((ask) => answer(ask).catch((e: unknown) => {
  // 적지 못했다. 까닭은 작업자가 알린다
  setKept(ask.file, false)
  throw e
}))

// ── 작은 그림 ──
/** 첫 화면에 보일 작은 그림의 긴 쪽 */
const SMALL = 480
/** 이만큼 손을 놓고 있으면 작은 그림을 다시 만든다 (ms). 그리는 동안에는 만들지 않는다 */
const REST = 2500
const waiting = new Map<number, ReturnType<typeof setTimeout>>()
function soon(file: number, id: string): void {
  clearTimeout(waiting.get(file))
  waiting.set(file, setTimeout(() => {
    waiting.delete(file)
    // 없어도 이어서 할 수 있다
    if (drafts.get(file) === id) picture(file, id).catch((e: unknown) => {
      // 그사이 닫은 그림이면 만들 것이 없다
      if (!(e instanceof Refusal)) console.warn('이어 하기의 작은 그림을 만들지 못했습니다', e)
    })
  }, REST))
}
async function picture(file: number, id: string): Promise<void> {
  const small = await paint.read.small(SMALL, file)
  const canvas = new OffscreenCanvas(small.width, small.height)
  canvas.getContext('bitmaprenderer')!.transferFromImageBitmap(small)
  const png = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer())
  if (drafts.get(file) === id) await api.paint.draftPicture(id, png)
}

// ── 남은 것 ──
/** 지금 열어 둔 그림의 것은 뺀다 */
export async function leftDrafts(): Promise<DraftInfo[]> {
  const busy = new Set([...drafts.values(), ...before.values()])
  return (await api.paint.drafts()).filter((d) => !busy.has(d.id))
}
export async function resumeDraft(id: string): Promise<void> {
  // 지금 열어 둔 그림의 것이면 그것을 보인다
  const open = [...drafts, ...before].find(([, x]) => x === id)
  if (open) return paint.files.show(open[0])
  const { name, home, state } = await api.paint.draftOpen(id)
  try {
    const tiles = new Map<number, Uint8Array<ArrayBuffer>>()
    for (const n of tilesIn(state)) tiles.set(n, await api.paint.draftRead(id, n))
    const file = await paint.files.resume(name, state, tiles)
    setHome(file, home)
    before.set(file, id)
  } catch (e) {
    // 목록에 다시 나오게 손을 뗀다
    await api.paint.draftClose(id).catch(() => {})
    throw e
  }
}
