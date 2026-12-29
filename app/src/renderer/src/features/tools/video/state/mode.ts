/** 간단 모드와 전문가 모드. 같은 프로젝트를 다르게 보일 뿐이라 바꿔도 자료는 그대로다. 고른 쪽을 이 컴퓨터가 기억한다 */
import { create } from 'zustand'
import { spotOf, type Spot } from '../../../../lib/motion'
import { FILM } from '../../common/modes'
import { mainClips, type Project, trackOf } from '../project/model'
import { select } from './edit'
import { headAt, shown, useVideo } from './store'

export type PanelId = 'media' | 'words' | 'captions' | 'turns' | 'looks' | 'marks' | 'sounds'
const kept = (): boolean => { try { return localStorage.getItem(FILM) === '1' } catch { return false } }

export const useMode = create<{
  expert: boolean
  /** 왼쪽에서 고른 판 */
  panel: PanelId
  /** 좁은 창에서 그 판을 띄웠는지 */
  shelf: boolean
  /** 고른 이음매. 뒤 조각의 번호 */
  join: string | null
}>(() => ({ expert: kept(), panel: 'media', shelf: false, join: null }))

/** 모드를 바꾸기 바로 앞의 자리. 새 자리로 이어서 움직인다 */
let was: { spots: Map<string, Spot>; until: number } | null = null
/** 옮겨 가는 동안만 준다. 크기는 바뀐 뒤 한 번 더 재므로 여러 번 부른다 */
export const spotBefore = (name: string): Spot | null => (was && performance.now() < was.until ? (was.spots.get(name) ?? null) : null)

/** 간단 모드의 시간 줄에 없는 것은 고를 수 없다 */
const hidden = (p: Project | null, sel: string | null): boolean => !!p && sel !== null && trackOf(p, sel)?.kind === 'over'
export function setExpert(expert: boolean): void {
  if (useMode.getState().expert === expert) return
  const all = [...document.querySelectorAll<HTMLElement>('[data-move]')]
  was = { spots: new Map(all.map((el) => [el.dataset['move']!, spotOf(el)])), until: performance.now() + 200 }
  if (!expert && hidden(shown(), useVideo.getState().sel)) select(null)
  useVideo.setState({ band: null })
  useMode.setState({ expert, shelf: false })
  try { localStorage.setItem(FILM, expert ? '1' : '0') } catch { /* 다음에 다시 고르면 된다 */ }
}
/** 도구 화면이나 녹화를 끝낸 카드에서 모드를 고르면 떠 있는 이 창도 바꾼다. 이 창이 적은 것은 알려 오지 않는다 */
export function followMode(): () => void {
  const on = (e: StorageEvent): void => { if (e.key === FILM && e.newValue !== null) setExpert(e.newValue === '1') }
  window.addEventListener('storage', on)
  return () => window.removeEventListener('storage', on)
}
export function openPanel(panel: PanelId): void {
  // 좁은 창에서는 판 하나만 띄운다. 넓은 창의 속성 판은 이 값을 보지 않는다
  useVideo.setState({ panel: false })
  useMode.setState({ panel, shelf: true })
}
/** 고른 이음매. 고르지 않았거나 없어졌으면 재생 자리에서 가장 가까운 것 */
export function joinOf(p: Project, join: string | null, t = headAt()): string | null {
  const all = mainClips(p).slice(1)
  if (join !== null && all.some((c) => c.id === join)) return join
  return all.reduce<(typeof all)[number] | null>((best, c) => (!best || Math.abs(c.at - t) < Math.abs(best.at - t) ? c : best), null)?.id ?? null
}
