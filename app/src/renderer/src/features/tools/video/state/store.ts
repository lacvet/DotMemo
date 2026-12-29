/** 창 하나의 상태. 고치기의 정본은 history에 있고, 끄는 동안의 모습은 draft에 있다 */
import { create } from 'zustand'
import type { Finish } from '../../../../../../shared/tools/alone'
import type { FilmJob, Given, Light, Made, Put, SourceState } from '../../../../../../shared/tools/video'
import type { Ease } from '../engine/protocol'
import type { History } from '../project/history'
import { longOf, type Project } from '../project/model'
import { tr } from '../../../../../../shared/i18n'

export type Shown = Given & { state: SourceState }
export type Saved = 'done' | 'waiting' | 'failed'
/** 만드는 중이거나 다 만든 영상 */
export interface Making {
  step: 'going' | 'done' | 'failed'
  done: number
  all: number
  /** 시작한 때 */
  since: number
  glimpse: ImageBitmap | null
  made?: Made
  put?: Put
  why?: string
  /** 이 컴퓨터에서 소리를 만들 수 없어 빼기로 했다 */
  mute: boolean
}
export interface VideoState {
  /** 받은 것을 다 읽어 첫 화면을 보여도 된다 */
  ready: boolean
  /** 화면을 막고 하는 일: '영상을 여는 중' */
  busy: string | null
  /** 데이터 폴더를 옮기고 있어 고칠 수 없다 */
  moving: boolean
  first: Finish
  id: string | null
  history: History | null
  draft: Project | null
  sel: string | null
  /** 들어낼 구간 */
  band: { a: number; b: number } | null
  playing: boolean
  saved: Saved
  sources: ReadonlyMap<string, Shown>
  /** 미리 볼 때 원본 대신 쓰는 540p 파일 */
  lights: ReadonlyMap<string, Light>
  /** 그것을 만드는 중이면 얼마나 했는지. 0에서 1 */
  lighting: number | null
  /** 재생이 밀려 줄여 보고 있다 */
  ease: Ease
  /** 이 장면을 보이지 못하는 까닭 */
  fault: string | null
  /** 캔버스를 새로 만들 때마다 는다. gpu가 false면 2D로 그린다 */
  screen: { n: number; gpu: boolean; /** 쓰고 있는 합성기의 이름 */ painter: string | null }
  /** 끝에 붙기 */
  snap: boolean
  /** 1이면 시간 줄에 모두 보인다 */
  zoom: number
  /** 좁은 창에서 속성 판을 띄웠는지 */
  panel: boolean
  making: Making | null
  /** 내보내기 판이 열렸는지 */
  out: boolean
  /** '바로 하기'로 시작한 일과 그때까지 고친 횟수. 더 고치면 안내를 접는다 */
  job: { what: FilmJob; past: number } | null
}
const EMPTY = {
  id: null, history: null, draft: null, sel: null, band: null, playing: false, saved: 'done', sources: new Map(), lights: new Map(), lighting: null, ease: 0, fault: null, zoom: 1, panel: false,
  making: null, out: false, job: null
} satisfies Partial<VideoState>
export const useVideo = create<VideoState>(() => ({ ready: false, busy: null, moving: false, first: 'file', screen: { n: 0, gpu: true, painter: null }, snap: true, ...EMPTY }))
export const clear = (): void => useVideo.setState(EMPTY)

/** 화면을 막은 까닭. 막지 않았으면 null */
export const shutOf = (x: VideoState): string | null => (x.moving ? tr('데이터 폴더를 옮기는 중입니다. 곧 앱이 다시 켜집니다') : x.busy)

/** 보이는 프로젝트. 끄는 동안에는 끄는 모습이다 */
export const shownOf = (x: VideoState): Project | null => x.draft ?? x.history?.now.project ?? null
export const shown = (): Project | null => shownOf(useVideo.getState())
/** 프로젝트가 열려 있을 때만 그리는 화면에서 쓴다 */
export const useProject = (): Project => useVideo((x) => shownOf(x)!)

/** 재생 자리. 재생하는 동안 1초에 30번 바뀌므로 따로 둔다 */
export const useHead = create<{ t: number }>(() => ({ t: 0 }))
export const headAt = (): number => useHead.getState().t
export const end = (): number => { const p = shown(); return p ? longOf(p) : 0 }
