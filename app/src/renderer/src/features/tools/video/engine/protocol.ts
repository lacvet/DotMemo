/** 창과 작업자가 주고받는 말. 같은 작업자 파일을 미리 보기, 시간 줄의 그림, 내보내기에 하나씩 띄운다 */
import type { Light, SourceKind } from '../../../../../../shared/tools/video'
import type { Bytes } from '../../common/media/port'
import type { Project } from '../project/model'

export interface Probe {
  kind: SourceKind
  /** 9만분의 1초. 그림이면 0 */
  long: number
  w: number
  h: number
  sound: boolean
}
export interface FileInfo {
  kind: SourceKind
  bytes: number
  /** 미리 보기에 원본 대신 쓸 파일 */
  light?: Light
}
/** 만든 미리 보기 파일의 크기와, 마지막 장이 끝나는 때(초) */
export interface Lit {
  bytes: number
  last: number
}
/** 줄여 보기. 0은 그대로, 1은 절반 크기, 2는 절반 크기에 1초 15장 */
export type Ease = 0 | 1 | 2
export interface ExportOrder {
  project: Project
  /** 짧은 쪽의 점 수. 프로젝트보다 크게는 만들지 않는다 */
  lines: number
  bits: number
  sound: boolean
  /** 글꼴과, 그래픽 카드로 그릴지. 미리 보기와 같게 한다 */
  family: string
  gpu: boolean
}
/** 답을 기다리는 부탁 */
export interface Asks {
  /** 파일을 열어 본다 */
  probe(source: string, info: FileInfo): Probe
  /** 미리 볼 캔버스를 받는다. gpu가 false면 2D로 그린다. 쓰는 합성기의 이름을 준다 */
  screen(canvas: OffscreenCanvas, family: string, gpu: boolean): string
  /** 이 시각의 장면을 그린다. 뒤에 온 부탁이 있으면 건너뛰고 false. sel은 다 나타난 모습으로 그릴 것 */
  seek(t: number, sel?: string | null): boolean
  /** t부터 틀 준비를 한다. 첫 소리까지 만들면 답한다. 이 번호를 붙여 소리를 보낸다 */
  cue(id: number, t: number): void
  /** 장면 하나를 PNG나 JPEG로. wordless면 자막과 제목을 뺀다. 글의 견본 뒤에 지금 글이 겹치지 않게 한다 */
  still(t: number, w: number, type: 'image/png' | 'image/jpeg', wordless?: boolean): Bytes
  /** 고른 시각들의 작은 그림을 가로로 이어 붙인 것 */
  film(source: string, times: readonly number[], w: number, h: number): ImageBitmap
  /** 1초에 50개로 줄인 소리의 크기. 0에서 255 */
  wave(source: string): Bytes
  /** 이 컴퓨터에서 영상에 소리를 넣을 수 있는지 */
  canSound(): boolean
  /** 만든 파일의 크기 */
  export(order: ExportOrder): number
  /** 미리 보기에만 쓰는 540p 파일을 만든다. 진행은 progress로 알린다(초) */
  lighten(source: string): Lit
}
/** 답이 없는 말 */
export type Tells =
  | { type: 'files'; files: Record<string, FileInfo> }
  | { type: 'project'; project: Project }
  | { type: 'size'; w: number; h: number }
  /** 이 때(performance.timeOrigin을 더한 밀리초)에 t를 보인다 */
  | { type: 'go'; t: number; when: number }
  | { type: 'halt' }
  | { type: 'ease'; ease: Ease }
  /** 움직임 줄이기. 트는 동안만 따른다 */
  | { type: 'calm'; on: boolean }
  | { type: 'cancel' }
  /** 미리 보기 파일을 만드는 일을 쉬거나 잇는다 */
  | { type: 'hold'; on: boolean }

export type ToWorker =
  | { id: number; ask: keyof Asks; args: unknown[] }
  | { reply: number; value?: unknown; error?: string }
  | Tells
export type FromWorker =
  | { id: number; value?: unknown; error?: string }
  /** 창에 부탁한다. 작업자는 파일에 바로 닿지 못한다 */
  | { want: number; read: { source: string; from: number; to: number } }
  | { want: number; write: { at: number; bytes: Bytes } }
  | { type: 'sound'; cue: number; at: number; left: Float32Array<ArrayBuffer>; right: Float32Array<ArrayBuffer> }
  | { type: 'progress'; done: number; all: number }
  /** 지금 만드는 장면. 1초에 한 번쯤 */
  | { type: 'glimpse'; image: ImageBitmap }
  /** 재생이 밀린다. missed는 빠진 장의 비율 */
  | { type: 'behind'; missed: number }
  /** 그래픽 카드를 잃었다 */
  | { type: 'lost' }
  | { type: 'fault'; source: string; message: string }
  /** 미리 보기 파일을 풀지 못해 이제부터 원본을 쓴다 */
  | { type: 'dim'; source: string }
