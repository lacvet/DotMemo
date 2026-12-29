/** 고치기를 되돌리기 목록에 적는 곳. 화면은 여기를 거쳐서만 프로젝트를 바꾼다 */
import type { Made } from '../project/edits'
import { push, redo as again, undo as back, type History } from '../project/history'
import { clipOf, longOf, type Project } from '../project/model'
import { headAt, useHead, useVideo } from './store'
import { tr } from '../../../../../../shared/i18n'

const nowOf = (): Project | null => useVideo.getState().history?.now.project ?? null
/** 없어진 조각은 고르지 않은 것으로, 끝을 넘은 재생 자리는 끝으로 */
function put(history: History, sel = useVideo.getState().sel): void {
  const p = history.now.project
  const last = longOf(p)
  if (headAt() > last) useHead.setState({ t: last })
  useVideo.setState({ history, draft: null, band: null, sel: clipOf(p, sel) ? sel : null })
}
/** 한 번에 끝나는 고치기. 바뀐 것이 없으면 false */
export function edit(what: string, f: (p: Project) => Project | Made): boolean {
  const { history, draft } = useVideo.getState()
  if (!history) return false
  // 쓰다 만 글이 있으면 그것부터 한 단계로 남긴다
  const h = draft ? push(history, draft, tr('고치기')) : history
  const got = f(h.now.project)
  const made = 'project' in got ? got : null
  const p = made ? made.project : (got as Project)
  if (p === h.now.project && h === history) return false
  put(push(h, p, what), made?.ids.at(-1))
  return true
}
/** 끄거나 쓰는 동안. 늘 처음 모습에서 다시 계산해 되돌리기에 남지 않는다 */
export function draft(f: (p: Project) => Project): void {
  const p = nowOf()
  if (!p) return
  const next = f(p)
  useVideo.setState({ draft: next === p ? null : next })
}
/** 끌던 것을 놓았다. 한 단계로 남긴다 */
export function settle(what: string): void {
  const { history, draft: d } = useVideo.getState()
  if (history && d) put(push(history, d, what))
}
export const drop = (): void => { if (useVideo.getState().draft) useVideo.setState({ draft: null }) }
export function undo(): void {
  settle(tr('고치기'))
  const { history } = useVideo.getState()
  if (history?.past.length) put(back(history))
}
export function redo(): void {
  const { history, draft: d } = useVideo.getState()
  if (history?.next.length && !d) put(again(history))
}
export const select = (sel: string | null): void => { if (useVideo.getState().sel !== sel) useVideo.setState({ sel, band: null }) }
