/** 문서를 읽는 함수들이 함께 쓰는 모양 */
import type { FilePlaceKind, FileWhy } from '../../../../shared/file-search'
import { chunker } from '../pieces'

export interface Part {
  place: FilePlaceKind
  /** 쪽이나 슬라이드 번호 */
  no?: number
  /** 시트 이름 */
  name?: string
  hidden?: boolean
  text: string
  /** 줄마다 시트의 행 번호 */
  rows?: number[]
  /** 그림의 줄마다 자리 [x, y, 폭, 높이]. 그림 크기의 천분율이고 text의 줄 차례다 */
  boxes?: number[][]
}
/** 조각을 받는다. false를 돌려주면(한도) 거기서 멈춘다 */
export type Out = (part: Part) => boolean
/** 앞부분만 읽었으면 true */
export type Reader = (file: string, out: Out) => Promise<boolean | void>

export class ReadFailure extends Error {
  constructor(readonly why: FileWhy, cause?: unknown) {
    super(why, { cause })
  }
}

/** 같은 자리의 줄을 차례로 받아 조각으로 내보낸다 */
export const placed = (out: Out, at: Omit<Part, 'text' | 'rows'>): ReturnType<typeof chunker> => chunker((piece) => out({ ...at, ...piece }))
