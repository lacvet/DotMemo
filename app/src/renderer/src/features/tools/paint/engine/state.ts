/** 작업자가 화면에 알리는 것. 그림의 점은 넘기지 않는다 */
import type { Box, Layer as Mark } from '../../common/annotate/model'
import type { Blend } from '../model'

/** 작은 그림의 크기. 두 배 화면에서도 또렷하다 */
export const THUMB = { w: 108, h: 72 }

export interface LayerState {
  id: number
  name: string
  kind: 'pixels' | 'mark'
  hidden: boolean
  locked: boolean
  opacity: number
  blend: Blend
  /** 주석이면 다시 고칠 자료 */
  mark?: Mark
  unit?: number
  turn?: number
}
export interface SelState {
  box: Box
  /** 둘레의 선분 x1, y1, x2, y2, … */
  lines: Int32Array
}
export interface DocState {
  file: number
  w: number
  h: number
  /** 아래에서 위로 */
  layers: LayerState[]
  active: number
  sel: SelState | null
  steps: { id: number; label: string; icon: string }[]
  at: number
}
export interface FileState {
  id: number
  name: string
  /** 저장하지 않은 것이 있다 */
  changed: boolean
}
/** 작업자가 창에 부탁하는 일: 이어 하기 파일에 적고 읽기. 답은 desk.given으로 받는다 */
export type Ask =
  | { what: 'start'; file: number }
  | { what: 'drop'; file: number }
  | { what: 'tile'; file: number; n: number; bytes: Uint8Array<ArrayBuffer> }
  | { what: 'state'; file: number; json: string }
  | { what: 'read'; file: number; n: number }
  | { what: 'tidy'; file: number; keep: number[] }
export type Note =
  | { type: 'state'; files: FileState[]; doc: DocState | null }
  /** 작은 그림. layer가 없으면 탭의 것이다 */
  | { type: 'thumb'; file: number; layer?: number; image: ImageBitmap }
  | { type: 'busy'; label: string | null; done: number }
  | { type: 'error'; message: string; bug: boolean }
  | { type: 'ask'; id: number; ask: Ask }
