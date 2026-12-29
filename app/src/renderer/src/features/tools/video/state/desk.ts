/** 파일을 받아 프로젝트로 열고, 이어서 열고, 닫는다. 한 번에 하나씩 한다 */
import type { Given, Taken, VideoInbox } from '../../../../../../shared/tools/video'
import { readProject } from '../../../../../../shared/tools/video-project'
import { api } from '../../../../lib/api'
import { toast, toastError } from '../../../../lib/toast'
import { confirm } from '../../../../ui'
import { unlocked } from '../../common/unlocked'
import type { Probe } from '../engine/protocol'
import { type Brought, bring, gather, nameFrom, sourceFrom, swapSource } from '../project/bring'
import { begin } from '../project/history'
import { emptyProject, mainClips, type Project } from '../project/model'
import { isCaption, readCaptions } from './captions'
import { edit } from './edit'
import { tellLost } from './fonts'
import { stopMaking } from './make'
import { again, flush, opened, paint } from './saving'
import { closeScreen, engine, filesOf, knownFiles, look, pause } from './screen'
import { clear, headAt, type Shown, shown, useHead, useVideo } from './store'
import { forgetFilm, forgetSource } from '../timeline/shots'
import { tr } from '../../../../../../shared/i18n'

/** 앱이 끝나기 전에 넘겨받은 파일을 열 시간 (ms) */
const OPENING = 2000
const PICTURE = 1500
let last: Promise<unknown> = Promise.resolve()
/** 하고 있거나 기다리는 일의 수 */
let jobs = 0
const inTurn = <R>(work: () => Promise<R>): Promise<R> => {
  jobs++
  const job = last.then(work).finally(() => { jobs-- })
  last = job.catch(() => {})
  return job
}
/** 화면을 막고 한다. 실패하면 알린다 */
async function busy<R>(label: string, work: () => Promise<R>): Promise<R | undefined> {
  useVideo.setState({ busy: label })
  try {
    return await work()
  } catch (e) {
    toastError(e)
    return undefined
  } finally {
    useVideo.setState({ busy: null })
  }
}
const add = (files: readonly Given[], state: Shown['state'] = 'ok'): void => {
  const sources = new Map(useVideo.getState().sources)
  for (const g of files) sources.set(g.source, { ...g, state })
  useVideo.setState({ sources })
  knownFiles()
}
/** 열어서 길이와 크기를 본다. 열지 못한 것은 알리고 뺀다 */
async function probe(files: readonly Given[]): Promise<Brought[]> {
  const out: Brought[] = []
  // 놓은 차례를 지키고, 큰 파일 여럿을 한꺼번에 열지 않는다
  for (const given of files) {
    try {
      const info: Probe = await engine().ask('probe', given.source, filesOf([given])[given.source]!)
      out.push({ given, probe: info })
    } catch (e) {
      toastError(new Error(tr('‘{name}’을 열지 못했습니다. {why}', { name: given.name, why: e instanceof Error ? e.message : String(e) })))
    }
  }
  return out
}
const show = (id: string, project: Project, sources: ReadonlyMap<string, Shown>): void => {
  useHead.setState({ t: 0 })
  useVideo.setState({ id, history: begin(project), sources, saved: 'done' })
  knownFiles()
}
/** 고치던 것을 적고 치운다. 적지 못했으면 그대로 두고 false */
async function putAway(): Promise<boolean> {
  const { id, making } = useVideo.getState()
  if (!id) return true
  if (making?.step === 'going') {
    if (!(await confirm({ title: tr('동영상을 만드는 중입니다. 그만두고 닫을까요?'), message: tr('만들던 파일은 남지 않습니다. 프로젝트는 저장되어 있습니다.'), confirmLabel: tr('그만두고 닫기'), danger: true }))) return false
    await stopMaking()
  }
  pause()
  // 적은 뒤에 고친 것은 갈 곳이 없으므로 화면을 막고 적는다
  return (await busy(tr('저장하는 중'), async () => {
    const why = await flush()
    if (why !== null && !(await confirm({ title: tr('저장하지 못했습니다. 그래도 닫을까요?'), message: tr('{why} 마지막으로 저장한 뒤에 고친 것이 사라집니다.', { why }), confirmLabel: tr('닫기'), danger: true }))) return false
    await Promise.race([paint(true), new Promise((r) => setTimeout(r, PICTURE))])
    closeScreen()
    forgetFilm()
    clear()
    return true
  })) ?? false
}
/** 받은 파일로 새 프로젝트를 연다 */
async function start(files: readonly Given[]): Promise<boolean> {
  if (!(await putAway())) return false
  return (await busy(files.length ? tr('영상을 여는 중') : tr('새 프로젝트를 만드는 중'), async () => {
    const got = await probe(files)
    if (files.length && !got.length) return false
    const id = await api.video.begin(got.map((x) => x.given.source))
    const project = bring(emptyProject(got[0] ? nameFrom(got[0].given.name) : tr('새 동영상')), got, null)
    show(id, project, new Map(got.map((x) => [x.given.source, { ...x.given, state: 'ok' }])))
    // 아무것도 고치지 않아도 이어서 열 수 있게 바로 적는다
    const why = await flush()
    if (why !== null) throw new Error(why)
    void paint(true)
    return true
  })) ?? false
}
async function resume(id: string): Promise<void> {
  if (id === useVideo.getState().id || !(await putAway())) return
  await busy(tr('프로젝트를 여는 중'), async () => {
    const got = await api.video.open(id)
    const project = readProject(got.json)
    opened(id, project)
    show(id, project, new Map(got.sources.map((s) => [s.source, s])))
    tellLost(project)
    if (got.recovered) toastError(new Error(tr('프로젝트 파일이 상해 {recovered}에 저장한 것으로 열었습니다. 상한 파일은 지우지 않았습니다.', { recovered: got.recovered })))
  })
}
const failed = (t: Taken): Given[] => {
  for (const why of t.failed) toastError(new Error(why))
  return t.files
}
/** 연 프로젝트가 있으면 재생 자리에 끼워 넣고, 없으면 새로 연다. at: 'end'면 맨 뒤 */
async function receive(files: readonly Given[], at?: number | 'end'): Promise<void> {
  if (!files.length) return
  const p = shown()
  if (!p) return void (await start(files))
  await busy(tr('영상을 여는 중'), async () => {
    const got = await probe(files)
    if (!got.length) return
    pause()
    add(got.map((x) => x.given))
    const t = at === 'end' || !mainClips(p).length ? null : (at ?? headAt())
    edit(tr('넣기'), (q) => bring(q, got, t))
  })
}
export const openFiles = (at?: number | 'end'): Promise<void> => inTurn(async () => receive(failed(await api.video.pick()), at)).catch(toastError)
/** 재료로 들인다. 영상이 하나도 없으면 바로 놓고, 있으면 재료의 판에서 고르게 둔다. lay: 소리는 배경음으로 깐다 */
export const openMaterials = (lay = false): Promise<void> => inTurn(async () => {
  const files = failed(await api.video.pick())
  const p = shown()
  if (!files.length || !p) return
  await busy(tr('파일을 여는 중'), async () => {
    const got = await probe(files)
    if (!got.length) return
    add(got.map((x) => x.given))
    const put = got.filter((x) => (x.given.kind === 'sound' ? lay : !mainClips(p).length))
    edit(tr('재료 가져오기'), (q) => bring(gather(q, got), put, null))
  })
}).catch(toastError)
/** 창에 끌어다 놓은 파일 */
export const dropped = (list: readonly File[], at?: number): Promise<void> =>
  inTurn(async () => {
    const words = list.filter((f) => isCaption(f.name))
    const rest = list.filter((f) => !words.includes(f))
    if (rest.length) await receive(failed(await api.video.drop(rest.map((f) => window.snotion.pathForFile(f)))), at)
    // 영상과 함께 놓았으면 영상부터 연다
    await readCaptions(words)
  }).catch(toastError)
export const newProject = (): Promise<unknown> => inTurn(() => start([])).catch(toastError)
export const openProject = (id: string): Promise<void> => inTurn(() => resume(id)).catch(toastError)
/** 첫 화면으로 돌아간다 */
export const goHome = (): Promise<unknown> => inTurn(putAway).catch(toastError)

/** 옮겨진 원본을 다시 고른다 */
export const relink = (source: string): Promise<void> => inTurn(async () => {
  const got = await api.video.relink(source)
  if (!got) return
  const found = got.same ? [got.given, ...got.also] : got.also
  if (found.length) {
    add(found)
    for (const g of found) forgetSource(g.source)
    // 자리는 주 프로세스가 안다. 고친 것이 없어도 적어야 다음에도 찾는다
    again()
  }
  if (got.same) {
    useVideo.setState({ fault: null })
    look()
    return void toast(got.also.length ? tr('원본 {n}개를 다시 이었습니다', { n: got.also.length + 1 }) : tr('원본을 다시 이었습니다'))
  }
  if (await swap(source, got.given, tr('원본 바꾸기'))) toastError(new Error(tr('처음 것과 내용이 다른 파일입니다. 자른 자리와 가린 자리가 어긋나지 않았는지 보세요.')))
}).catch(toastError)
/** 열어 본 뒤에 바꾼다. 열지 못하면 앞의 것이 그대로 남는다 */
async function swap(old: string, given: Given, what: string): Promise<boolean> {
  const [x] = await probe([given])
  if (!x) return false
  add([given])
  useVideo.setState({ fault: null })
  return edit(what, (p) => swapSource(p, old, sourceFrom(x)))
}
/** 내용이 바뀐 원본을 살펴보았다. 지금 모습으로 쓴다 */
export const accept = (source: string): Promise<void> => inTurn(async () => {
  if (await swap(source, await api.video.renew(source), tr('바뀐 원본 쓰기'))) toast(tr('바뀐 원본을 씁니다'))
}).catch(toastError)

// ── 주 프로세스가 알리는 것 ──
let unopened = 0
/** begin: 받은 파일을 연 뒤에 바로 할 일을 시작한다 */
export async function take(got: VideoInbox, begin: (job: string | null) => void): Promise<void> {
  const { closing, quitting, moving, files, job, work, failed: why, first } = got
  useVideo.setState({ first, moving })
  for (const f of why) toastError(new Error(f))
  if (files.length) unopened++
  if (work || files.length) {
    void inTurn(async () => {
      if (work) await resume(work)
      if (!files.length) return
      const done = await start(files)
      unopened--
      if (done) begin(job)
      // 적었거나, 열 수 없다고 알렸다. 닫지 못해 열지 않았으면 다시 받게 둔다
      if (done || !useVideo.getState().id) await unlocked(() => api.video.got())
    }).catch(toastError)
  }
  if (quitting) return finish(moving)
  await last
  useVideo.setState({ ready: true })
  if (closing) await close()
}
/** 앱이 끝나거나 잠기기를 기다리고 있다. 마저 적고 답한다. moving: 이 뒤로는 적을 수 없다 */
async function finish(moving: boolean): Promise<void> {
  if (unopened || (moving && jobs)) await Promise.race([last, new Promise((r) => setTimeout(r, OPENING))])
  const why = await flush()
  const left = unopened ? tr('동영상 편집이 넘겨받은 영상을 아직 열지 못했습니다.') : moving && jobs ? tr('동영상 편집에서 하던 일이 아직 끝나지 않았습니다.') : null
  await api.video.finished(why ?? left).catch(() => {})
}
export async function close(): Promise<void> {
  if (await inTurn(putAway)) await api.video.close()
}
