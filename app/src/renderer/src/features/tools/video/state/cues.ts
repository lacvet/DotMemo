/** 자막 판의 상태: 어느 탭인지와, 찾아 바꾸기 */
import { create } from 'zustand'
import { toast } from '../../../../lib/toast'
import { afterSwap, captionClips, findWords, type Hit, swapAll, swapOne } from '../project/edits'
import { endOf, isLive } from '../project/model'
import { edit, select, undo } from './edit'
import { openPanel } from './mode'
import { pause, seek } from './screen'
import { headAt, shown, useVideo } from './store'
import { tr } from '../../../../../../shared/i18n'

export const useCues = create<{
  tab: 'text' | 'look'
  finding: boolean
  words: string
  to: string
  /** 찾은 곳 가운데 지금 보는 것의 차례 */
  at: number
  /** 지금 보는 곳으로 재생 자리를 옮겼다 */
  seen: boolean
  /** 부를 때마다 하나 는다. 칸에 초점을 준다 */
  called: number
}>()(() => ({ tab: 'text', finding: false, words: '', to: '', at: 0, seen: false, called: 0 }))

const LONGEST = 200
/** 글을 쓰는 칸에서 고른 말. 고른 채 부르면 그것을 찾는다 */
function chosen(): string {
  const el = document.activeElement
  if (!(el instanceof HTMLTextAreaElement)) return ''
  const text = el.value.slice(el.selectionStart, el.selectionEnd)
  return text.length > LONGEST || text.includes('\n') ? '' : text
}
/** 재생 자리의 자막이나 그 뒤에서 처음 나오는 것. 없으면 처음부터 */
function nearest(words: string): number {
  const p = shown()
  if (!p) return 0
  const ends = new Map(captionClips(p).map((c) => [c.id, endOf(c)]))
  return Math.max(0, findWords(p, words).findIndex((x) => ends.get(x.id)! > headAt()))
}
export function openFind(): void {
  const words = chosen() || useCues.getState().words
  openPanel('captions')
  useCues.setState((x) => ({ tab: 'text', finding: true, words, at: nearest(words), seen: false, called: x.called + 1 }))
}
export const closeFind = (): void => useCues.setState({ finding: false })
export const lookFor = (words: string): void => useCues.setState({ words, at: nearest(words), seen: false })

const hits = (): Hit[] => {
  const p = shown()
  return p ? findWords(p, useCues.getState().words) : []
}
/** 그 자막을 고르고, 나오는 때로 간다 */
function show(all: readonly Hit[], at: number): void {
  useCues.setState({ at, seen: true })
  const c = captionClips(shown()!).find((x) => x.id === all[at]?.id)
  if (!c) return
  pause()
  select(c.id)
  if (!isLive(c, headAt())) seek(c.at)
}
/** 다음이나 앞의 것으로. 처음 누르면 지금 가리키는 것을 보인다 */
export function hopFind(by: 1 | -1): void {
  const all = hits()
  const { at, seen } = useCues.getState()
  if (all.length) show(all, seen ? (Math.min(at, all.length - 1) + by + all.length) % all.length : Math.min(at, all.length - 1))
}
export function swapNow(): void {
  const { at, words, to } = useCues.getState()
  const hit = hits().at(Math.min(at, hits().length - 1))
  if (!hit) return
  const time = captionClips(shown()!).find((c) => c.id === hit.id)!.at
  edit(tr('자막에서 바꾸기'), (p) => swapOne(p, hit, to))
  const p = shown()!
  show(hits(), afterSwap(p, words, hit, to, time))
}
export function swapEvery(): void {
  const { words, to } = useCues.getState()
  const [n, before] = [hits().length, captionClips(shown()!).length]
  if (!edit(tr('자막에서 모두 바꾸기'), (p) => swapAll(p, words, to))) return
  const gone = before - captionClips(shown()!).length
  const { history } = useVideo.getState()
  useCues.setState({ at: 0, seen: false })
  toast(`${tr('{n}군데를 바꿨습니다.', { n })}${gone ? tr(' 빈 자막 {gone}개는 지웠습니다.', { gone }) : ''}`, { label: tr('되돌리기'), run: () => { if (useVideo.getState().history === history) undo() } })
}
