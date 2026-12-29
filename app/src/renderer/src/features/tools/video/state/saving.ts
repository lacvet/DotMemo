/** 저장. 고칠 때마다 0.5초 안에 적는다. 적지 못하면 알리고 다시 적는다 */
import { writeProject } from '../../../../../../shared/tools/video-project'
import { api } from '../../../../lib/api'
import { toastError } from '../../../../lib/toast'
import { longOf, type Project, SECOND } from '../project/model'
import { FRAME, gridDown } from '../project/time'
import { settle } from './edit'
import { engine } from './screen'
import { shown, shownOf, useVideo } from './store'
import { tr } from '../../../../../../shared/i18n'

/** 고친 뒤 이만큼 멈추면 적는다. 계속 고치고 있어도 LATEST를 넘기지 않는다 (ms) */
const PAUSE = 300
const LATEST = 500
const AGAIN = 5000
/** 작은 그림을 다시 그리는 간격과 폭 */
const PICTURE = 20_000
const PICTURE_W = 480

let timer: ReturnType<typeof setTimeout> | undefined
let since = 0
let last: Promise<string | null> = Promise.resolve(null)
/** 마지막으로 적은 것 */
let written: { id: string; project: Project } | null = null
/** 그린 것이 어느 모습인지와 그린 때 */
let drawn: { id: string; project: Project; at: number } | null = null
const textOf = (e: unknown): string => (e instanceof Error ? e.message : String(e))
const isWritten = (id: string, p: Project): boolean => written?.id === id && written.project === p

/** 막 열었다. 읽은 그대로이므로 적을 것이 없다 */
export const opened = (id: string, project: Project): void => {
  written = { id, project }
  drawn = null
}
/** 프로젝트는 그대로지만 원본의 자리가 바뀌었다. 다시 적는다 */
export const again = (): void => {
  written = null
  later(0)
}
/** 보이는 그대로 적는다. 쓰다 만 글과 끄던 것도 창이 죽었을 때 남는다 */
async function write(): Promise<string | null> {
  const { id } = useVideo.getState()
  const project = shown()
  if (!id || !project) return null
  if (isWritten(id, project)) {
    if (useVideo.getState().saved === 'waiting') useVideo.setState({ saved: 'done' })
    return null
  }
  try {
    await api.video.save(id, writeProject(project), longOf(project))
    written = { id, project }
    const now = useVideo.getState()
    if (now.id !== id) return null
    if (shownOf(now) === project) useVideo.setState({ saved: 'done' })
    // 적는 사이에 고쳤거나 되돌렸다
    else if (timer === undefined) later(PAUSE)
    return null
  } catch (e) {
    const now = useVideo.getState()
    if (now.id === id) {
      if (now.saved !== 'failed') toastError(e)
      useVideo.setState({ saved: 'failed' })
      later(AGAIN)
    }
    return textOf(e)
  }
}
const next = (): Promise<string | null> => (last = last.then(write))
function later(ms: number): void {
  clearTimeout(timer)
  timer = setTimeout(() => {
    timer = undefined
    since = 0
    void next().then(paint)
  }, ms)
}
/** 마저 적는다. 적지 못했으면 까닭 */
export async function flush(): Promise<string | null> {
  // 쓰다 만 글도 남긴다
  settle(tr('고치기'))
  clearTimeout(timer)
  timer = undefined
  since = 0
  return next()
}
/** 첫 화면에 보일 작은 그림. 자주 그리지 않는다. force: 닫기 전에 */
export async function paint(force: unknown = false): Promise<void> {
  const { id, history, playing } = useVideo.getState()
  if (!id || !history || playing) return
  const { project } = history.now
  if (drawn?.id === id && (drawn.project === project || (force !== true && Date.now() - drawn.at < PICTURE))) return
  const long = longOf(project)
  if (!long) return
  drawn = { id, project, at: Date.now() }
  try {
    // 첫 장은 빈 화면이거나 넘어가는 중일 때가 많다
    const t = gridDown(Math.min(long - FRAME, Math.max(SECOND, long / 10)))
    await api.video.picture(id, await engine().ask('still', t, PICTURE_W, 'image/jpeg'))
  } catch (e) {
    console.warn('작은 그림을 그리지 못했습니다', e)
  }
}
useVideo.subscribe((x, before) => {
  const p = shownOf(x)
  if (!x.id || !p || x.id !== before.id || p === shownOf(before) || (isWritten(x.id, p) && x.saved === 'done')) return
  if (x.saved === 'done') useVideo.setState({ saved: 'waiting' })
  since ||= performance.now()
  later(Math.max(0, Math.min(PAUSE, LATEST - (performance.now() - since))))
})
