/** 작은 창과 작업자가 주고받는 것 */
import type { Roll } from '../../../../../../shared/tools/capture'
import type { Piece } from './sheet'
import type { State } from './stitch'

export interface Progress {
  /** 이은 그림의 크기 */
  width: number
  height: number
  state: State
  /** 이어지지 않은 곳의 수 */
  breaks: number
  repeated: boolean
  /** 한 번이라도 내렸는지 */
  moved: boolean
  /** 더 받지 않는 까닭. long: 가장 긴 길이까지 이었다 · black: 캡처를 막은 화면이 나왔다 · size: 화면의 크기가 바뀌었다 */
  stop: 'long' | 'black' | 'size' | null
}
/** 미리 보기의 크기와 색 */
export interface Look {
  width: number
  height: number
  accent: string
  warning: string
}
export type ToWorker = { type: 'open'; roll: Roll } | { type: 'frame'; frame: VideoFrame; look: Look } | { type: 'end' }
export type FromWorker =
  | { type: 'seen'; seen: Progress; view: ImageBitmap | null }
  | { type: 'done'; pieces: Piece[]; seen: Progress | null }
  | { type: 'failed'; message: string }
