/** 단추와 글쇠가 부르는 일 */
import { create } from 'zustand'
import { toast } from '../../../../lib/toast'
import { confirm } from '../../../../ui'
import { TURNS } from '../engine/draw/turns'
import {
  addItem, change, cutOut, double, dress, type Held, hold, move, type NewClip, paste, type Patch, remove, reorder, setEnter, setTrack, split, trim, trimMain
} from '../project/edits'
import { type Fresh, fresh } from '../project/fresh'
import { clipOf, endOf, isCover, isLive, longOf, type MediaClip, mainClips, mainOf, type Project, SECOND, trackName, trackOf, type TurnKind } from '../project/model'
import { FRAME, grid, spoken } from '../project/time'
import { edit, select } from './edit'
import { joinOf, useMode } from './mode'
import { pause, rehearse, seek } from './screen'
import { headAt, shown, useVideo } from './store'
import { tr } from '../../../../../../shared/i18n'

const now = (): { p: Project; sel: string | null; t: number } | null => {
  const p = shown()
  return p && { p, sel: useVideo.getState().sel, t: headAt() }
}
/** 재생 자리의 영상 조각 */
const under = (p: Project, t: number): string | null => mainClips(p).find((c) => isLive(c, t))?.id ?? null
const isMain = (p: Project, id: string | null): boolean => id !== null && trackOf(p, id) === mainOf(p)

/** 고른 조각이 재생 자리에 걸쳐 있으면 그것을, 아니면 영상을 나눈다 */
export function cut(): void {
  const x = now()
  if (!x) return
  pause()
  const c = clipOf(x.p, x.sel)
  const ok = edit(tr('나누기'), (p) => split(p, headAt(), c && isLive(c, headAt()) ? c.id : null))
  if (!ok) toast(tr('나눌 곳이 없습니다. 재생 자리를 영상 위로 옮기세요.'))
}
/** 재생 자리까지의 앞(-1)이나 뒤(1)를 잘라 낸다 */
export function cutSide(side: -1 | 1): void {
  const x = now()
  if (!x) return
  pause()
  const t = headAt()
  const c = clipOf(x.p, x.sel)
  const id = c && isLive(c, t) ? c.id : under(x.p, t)
  if (!id) return
  const main = isMain(x.p, id)
  const { at } = clipOf(x.p, id)!
  const ok = edit(side < 0 ? tr('앞 잘라내기') : tr('뒤 잘라내기'), (p) => (main ? trimMain : trim)(p, id, side < 0 ? 'head' : 'tail', t))
  // 앞을 자르면 남은 것이 당겨진다. 보던 장면을 따라간다
  if (ok && main && side < 0) seek(at)
}
/** 구간이 있으면 들어내고, 아니면 고른 것을 지운다. pull: 그 줄의 뒤를 당긴다 */
export function erase(pull = false): void {
  const x = now()
  if (!x) return
  const { band } = useVideo.getState()
  if (band) {
    takeOut()
    return
  }
  if (!x.sel) return
  pause()
  const c = clipOf(x.p, x.sel)!
  const main = isMain(x.p, x.sel)
  if (edit(tr('지우기'), (p) => remove(p, c.id, pull)) && main && headAt() > c.at) seek(Math.min(c.at, longOf(shown()!)))
}
export function takeOut(): void {
  const { band } = useVideo.getState()
  if (!band) return
  pause()
  if (edit(tr('{spoken} 들어내기', { spoken: spoken(band.b - band.a) }), (p) => cutOut(p, band.a, band.b))) seek(band.a)
}
/** 넣고 고른다. 글이면 판이 바로 쓸 수 있게 초점을 받는다. whole: 처음부터 끝까지 넣는다 */
export function insert(kind: Fresh, aim: { x: number; y: number } | null = null, whole = false): void {
  const x = now()
  if (!x) return
  if (!longOf(x.p)) {
    toast(tr('먼저 영상을 넣으세요.'))
    return
  }
  pause()
  const names: Record<Fresh, string> = { zoom: tr('확대'), hide: tr('가리기'), blur: tr('흐림'), mosaic: tr('모자이크'), spot: tr('비추기'), arrow: tr('화살표'), title: tr('제목'), end: tr('마무리 글'), caption: tr('자막') }
  const made = { ...fresh(x.p, kind, headAt(), aim), ...(whole && { at: 0, long: longOf(x.p) }) }
  // 위에 얹은 것이 있는 때에 가리면 그것까지 가린다. 보이는 대로 가려져야 한다
  const cover = kind === 'hide' || kind === 'blur' || kind === 'mosaic'
  const above = cover && x.p.tracks.some((t) => t.kind === 'over' && !t.off && t.clips.some((c) => c.at < endOf(made) && endOf(c) > made.at))
  edit(tr('{names} 넣기', { names: names[kind] }), (p) => addItem(p, above ? ({ ...made, top: true } as NewClip) : made))
  const c = clipOf(shown()!, useVideo.getState().sel)
  if (!c) return
  useVideo.setState({ panel: true })
  // 자막은 가까운 빈자리에 놓일 수 있다. 넣은 것이 보이는 데로 간다
  if (!isLive(c, headAt())) seek(c.at)
  if ('text' in c) writeSoon()
}
/** 글 칸에 초점을 주고 모두 고른다 */
export function writeSoon(): void {
  requestAnimationFrame(() => {
    const box = document.querySelector<HTMLTextAreaElement>('[data-words]')
    box?.focus()
    box?.select()
  })
}
export const patch = (id: string, what: string, p: Patch): boolean => edit(what, (q) => change(q, id, p))

/** 복사해 둔 것 */
export const useHeld = create<{ held: Held | null }>(() => ({ held: null }))
export function copy(): boolean {
  const x = now()
  const held = x && hold(x.p, x.sel)
  if (held) useHeld.setState({ held })
  return !!held
}
export function cutAway(): void {
  if (copy()) erase()
}
export function pasteHere(): void {
  const what = useHeld.getState().held
  if (!what) return
  pause()
  // 붙일 조각의 원본이 이 프로젝트에 없으면 붙일 수 없다
  if (what.clip.kind === 'media' && !shown()?.sources.some((s) => s.id === (what.clip as { source: string }).source)) return
  edit(tr('붙이기@@복사한 것'), (p) => paste(p, what, headAt()))
}
/** 복사한 것의 색과 효과, 글이면 모양만 고른 것에 입힌다 */
export function pasteLook(): void {
  const x = now()
  const { held } = useHeld.getState()
  if (!x || !held || !clipOf(x.p, x.sel)) {
    toast(held ? tr('효과를 붙일 조각을 먼저 고르세요.') : tr('효과를 가져올 조각을 고르고 먼저 복사하세요.'))
    return
  }
  if (!edit(tr('효과와 모양 붙이기'), (p) => dress(p, x.sel!, held.clip))) toast(tr('바뀌는 것이 없습니다. 영상은 영상끼리, 자막은 자막끼리 붙일 수 있습니다.'))
}
export function twice(): void {
  const { sel } = useVideo.getState()
  if (sel) edit(tr('하나 더'), (p) => double(p, sel))
}
/** 고른 조각을 한 장이나 1초씩 옮긴다. 영상 조각은 전문가 모드에서 앞뒤 조각과 차례를 바꾼다 */
export function nudge(by: number): void {
  const x = now()
  const c = x && clipOf(x.p, x.sel)
  if (!c) return
  if (!isMain(x.p, c.id)) edit(tr('옮기기'), (p) => move(p, c.id, Math.max(0, c.at + by)))
  else if (useMode.getState().expert) edit(tr('차례 바꾸기'), (p) => reorder(p, c.id, mainClips(p).findIndex((m) => m.id === c.id) + Math.sign(by)))
}
/** 이웃한 자른 자리로 */
export function hop(way: -1 | 1): void {
  const x = now()
  if (!x) return
  const all = [...new Set([0, ...mainClips(x.p).map((c) => c.at), longOf(x.p)])].sort((a, b) => a - b)
  const to = way < 0 ? all.findLast((a) => a < x.t) : all.find((a) => a > x.t)
  if (to !== undefined) seek(to)
}
export const unpick = (): void => {
  select(null)
  useVideo.setState({ band: null })
}

/** 전환을 처음 넣을 때의 길이 */
const TURN_LONG = 0.8 * SECOND
let lastTurn: TurnKind = 'fade'
/** 고른 이음매나 재생 자리에서 가장 가까운 이음매에 넣고 그 앞뒤를 틀어 보인다. 갈래를 주지 않으면 마지막에 쓴 것이다 */
export function addTurn(kind = lastTurn): void {
  const x = now()
  if (!x) return
  const c = clipOf(x.p, joinOf(x.p, useMode.getState().join)) as MediaClip | undefined
  if (!c) {
    toast(tr('이어 붙인 자리가 없습니다. 영상을 하나 더 이어 붙이거나 나눈 뒤에 넣으세요.'))
    return
  }
  const long = c.enter?.long ?? Math.min(TURN_LONG, grid(c.long / 2) || FRAME)
  lastTurn = kind
  edit(tr('전환 {name}', { name: tr(TURNS[kind].name) }), (p) => setEnter(p, c.id, { kind, long }))
  useMode.setState({ join: c.id, panel: 'turns' })
  void rehearse(c.at - 0.5 * SECOND, c.at + long + 0.4 * SECOND)
}
/** 줄을 끄고 켠다. 가리기가 든 줄을 끄면 숨긴 것이 드러나므로 먼저 묻는다 */
export async function flipLane(id: string): Promise<void> {
  const t = shown()?.tracks.find((x) => x.id === id)
  if (!t) return
  const covers = t.off ? 0 : t.clips.filter(isCover).length
  if (covers && !(await confirm({
    title: tr('가린 것이 드러납니다'), message: tr('이 줄을 끄면 가리기 {covers}개가 함께 꺼져, 만든 영상에도 숨긴 내용이 그대로 나옵니다.', { covers }), confirmLabel: tr('그래도 끄기'), danger: true
  }))) return
  edit(t.off ? tr('{name} 켜기', { name: trackName(t) }) : tr('{name} 끄기', { name: trackName(t) }), (p) => setTrack(p, id, { off: !t.off }))
}
/** 고른 것이 놓인 줄 */
export function hideLane(): void {
  const x = now()
  const t = x && trackOf(x.p, x.sel ?? '')
  if (!t) toast(tr('숨길 줄에 놓인 것을 먼저 고르세요.'))
  else if (t === mainOf(x.p)) toast(tr('주 영상의 줄은 숨길 수 없습니다.'))
  else void flipLane(t.id)
}
export const zoomBy = (k: number): void => useVideo.setState(({ zoom }) => ({ zoom: Math.max(1, zoom * k) }))
export const zoomIn = (): void => zoomBy(1.6)
export const zoomOut = (): void => zoomBy(1 / 1.6)
export const zoomAll = (): void => useVideo.setState({ zoom: 1 })
