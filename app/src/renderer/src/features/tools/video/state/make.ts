/** 내보내기. 만드는 일은 따로 띄운 작업자가 하고, 끝나면 닫아 메모리를 놓는다 */
import type { AttachTo } from '../../../../../../shared/tools/place'
import type { Made } from '../../../../../../shared/tools/video'
import { api } from '../../../../lib/api'
import { toast, toastError } from '../../../../lib/toast'
import { confirm } from '../../../../ui'
import { Engine } from '../engine/client'
import type { FileInfo } from '../engine/protocol'
import { voicesOf } from '../engine/sounds'
import { longOf, type Project, SECOND, usesOf } from '../project/model'
import { flush } from './saving'
import { engine, filesOf, pause, port } from './screen'
import { headAt, type Making, shown, useVideo } from './store'
import { tr } from '../../../../../../shared/i18n'

const SIZES = [1080, 720, 540]
/** 1080p에서 6Mbps. 화면이 작아지면 그보다 조금 천천히 줄인다. 글자가 뭉개지지 않는 데서 정했다 */
const bitsOf = (lines: number): number => Math.round(6_000_000 * (lines / 1080) ** 1.7)
export interface Size {
  lines: number
  label: string
}
/** 고를 수 있는 크기. 원본보다 키우지는 않는다 */
export function sizesFor(p: Pick<Project, 'w' | 'h'>): Size[] {
  const own = Math.min(p.w, p.h)
  const less = SIZES.filter((x) => x < own)
  return [{ lines: own, label: SIZES.includes(own) ? `${own}p` : tr('그대로') }, ...less.map((x) => ({ lines: x, label: `${x}p` }))]
}
const SOUND_BITS = 160_000
/** 다시 읽어 볼 때 이만큼까지는 길이가 달라도 된다 */
const LOOSE = SECOND / 2
/** 만든 파일을 다시 읽을 때의 이름 */
const MADE = 'made'
export type Goal = 'file' | 'ask' | 'journal'

let maker: { engine: Engine; stopped: boolean } | null = null
/** 파일을 여는 중이다. 자리를 묻는 창이 떠 있을 수 있다 */
let asking = false
/** 만들 파일의 크기를 어림한다 (바이트) */
export const guess = (long: number, lines: number): number => (long / SECOND / 8) * (bitsOf(lines) + SOUND_BITS)
const set = (patch: Partial<Making>): void => {
  const { making } = useVideo.getState()
  if (making) useVideo.setState({ making: { ...making, ...patch } })
}
/** '12/25 회의'가 폴더로 읽혀 앞이 잘리지 않게 한다 */
export const fileName = (name: string, ext = 'mp4'): string => `${name.trim().replace(/[\\/]/g, '-') || tr('동영상')}.${ext}`

/** 원본이 바뀌었으면 가린 자리가 어긋났을 수 있다. 모르고 내보내지 않게 묻는다 */
async function mayMake(p: Project): Promise<boolean> {
  const { sources } = useVideo.getState()
  const [first] = p.sources.filter((s) => sources.get(s.id)?.state === 'changed' && usesOf(p, s.id).length)
  if (!first) return true
  return confirm({ title: tr('내용이 바뀐 원본이 있습니다. 그대로 만들까요?'), message: tr('‘{name}’이 마지막으로 연 뒤에 바뀌었습니다. 자른 자리와 가린 자리가 어긋났을 수 있습니다.', { name: first.name }), confirmLabel: tr('만들기'), danger: true })
}
/** 소리를 만들 수 없는 컴퓨터가 있다. 넣을지, 빼고 만들지, 그만둘지 */
async function soundFor(p: Project): Promise<'with' | 'without' | 'stop'> {
  if (!voicesOf(p).length || (await engine().ask('canSound'))) return 'with'
  const go = await confirm({
    title: tr('이 컴퓨터에서는 소리를 넣을 수 없습니다. 소리 없이 만들까요?'),
    message: tr('영상에 소리를 넣는 기능(AAC)이 이 컴퓨터에 없습니다. 그림과 글과 자막은 그대로 들어가고, 원본과 프로젝트의 소리도 그대로 남습니다.'),
    confirmLabel: tr('소리 없이 만들기')
  })
  return go ? 'without' : 'stop'
}
export async function make(lines: number, goal: Goal): Promise<void> {
  if (asking) return
  asking = true
  try {
    await run(lines, goal)
  } finally {
    asking = false
  }
}
async function run(lines: number, goal: Goal): Promise<void> {
  const p = shown()
  const { id: project } = useVideo.getState()
  if (!p || useVideo.getState().making?.step === 'going') return
  pause()
  const sound = (await mayMake(p)) ? await soundFor(p) : 'stop'
  // 묻는 창이 뜨면 내보내기 판이 닫힌다. 그만두면 고르던 데로 돌아온다
  if (sound === 'stop') return useVideo.setState({ out: true })
  // 도중에 꺼져도 지금 모습으로 돌아온다
  await flush()
  let id: number | null
  try {
    id = goal === 'journal' ? await api.video.makeFor(fileName(p.name)) : await api.video.make(fileName(p.name), goal === 'ask')
  } catch (e) {
    toastError(e)
    return
  }
  if (id === null) return
  const file = id
  // 자리를 묻는 사이에 다른 프로젝트를 열었다
  if (useVideo.getState().id !== project) return void (await api.video.stop(file).catch(() => {}))
  useVideo.setState({ making: { step: 'going', done: 0, all: Math.round(longOf(p) / (SECOND / 30)), since: Date.now(), glimpse: null, mute: sound === 'without' }, out: true })
  const read = (source: string, from: number, to: number) => (source === MADE ? api.video.check(file, from, to) : port.read(source, from, to))
  const mine = { stopped: false, engine: new Engine({ read, write: (at, bytes) => api.video.write(file, at, bytes) }, (m) => {
    if (maker !== mine) return
    if (m.type === 'progress') set({ done: m.done, all: m.all })
    if (m.type === 'glimpse') {
      useVideo.getState().making?.glimpse?.close()
      set({ glimpse: m.image })
    }
  }) }
  maker = mine
  try {
    const { sources, screen } = useVideo.getState()
    mine.engine.tell({ type: 'files', files: filesOf(sources.values()) })
    const { fontFamily } = getComputedStyle(document.body)
    const bytes = await mine.engine.ask('export', { project: p, lines, bits: bitsOf(lines), sound: sound === 'with', family: fontFamily, gpu: screen.gpu })
    // 다 쓴 뒤에 열어 본다. 열리지 않는 파일을 다 되었다고 하지 않는다
    const info: FileInfo = { kind: 'video', bytes }
    const seen = await mine.engine.ask('probe', MADE, info)
    if (Math.abs(seen.long - longOf(p)) > LOOSE) throw new Error(tr('만든 영상의 길이가 맞지 않습니다. 다시 만들어 보세요.'))
    const made = await api.video.keep(file, bytes)
    set({ step: 'done', made })
    if (goal === 'journal') await putInto({ type: 'journal' })
  } catch (e) {
    await api.video.stop(file).catch(() => {})
    if (maker !== mine) return
    if (mine.stopped) useVideo.setState({ making: null })
    else set({ step: 'failed', why: e instanceof Error ? e.message : String(e) })
  } finally {
    mine.engine.close()
    if (maker === mine) maker = null
  }
}
export async function stopMaking(): Promise<void> {
  if (!maker) return
  maker.stopped = true
  maker.engine.tell({ type: 'cancel' })
  // 작업자가 답하지 않아도 그만둔다
  const { engine: e } = maker
  const quit = setTimeout(() => e.close(), 1500)
  await new Promise<void>((done) => {
    if (useVideo.getState().making?.step !== 'going') return done()
    const off = useVideo.subscribe((x) => {
      if (x.making?.step === 'going') return
      off()
      done()
    })
  })
  clearTimeout(quit)
}
export function doneMaking(): void {
  const { making } = useVideo.getState()
  if (making?.step === 'going') return
  making?.glimpse?.close()
  useVideo.setState({ making: null })
}
/** 만든 영상을 기록에 붙인다 */
export async function putInto(to: Exclude<AttachTo, { type: 'here' }>): Promise<void> {
  const { making } = useVideo.getState()
  if (!making?.made || making.put) return
  try {
    const put = await api.video.attach(making.made.id, to)
    // 붙이는 사이에 다시 만들기 시작했으면 그것의 상태는 건드리지 않는다
    if (useVideo.getState().making?.made === making.made) set({ put })
  } catch (e) {
    toastError(e)
  }
}
export const tellSaved = (made: Made, also = ''): void =>
  toast(tr('‘{folder}’ 폴더에 저장했습니다. {file}{also}', { folder: made.folder, file: made.file, also: also && ` — ${also}` }), { label: tr('폴더에서 보기'), run: () => void api.video.show(made.id).catch(toastError) })
/** 지금 보이는 장면을 PNG로 */
export async function saveShot(): Promise<void> {
  const p = shown()
  if (!p) return
  try {
    const t = Math.max(0, Math.min(headAt(), longOf(p) - SECOND / 30))
    tellSaved(await api.video.saveSmall(fileName(p.name, 'png'), await engine().ask('still', t, p.w, 'image/png')))
  } catch (e) {
    toastError(e)
  }
}
