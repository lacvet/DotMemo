/**
 * 본문의 줄에 붙어 글을 따라다니는 핀. 본문은 바꾸지 않는다.
 * 편집기는 무엇을 붙이는지 모르고, 붙이는 쪽은 어느 편집기인지 모른다. 둘을 셸이 잇는다.
 */
export interface Pin {
  key: string
  /** 같은 묶음은 한 줄에 하나다. 여럿이 모이면 at이 이른 것이 남는다. null이면 겹쳐도 된다 */
  group: string | null
  at: number
}
/** line이 undefined이면 지금 자리를 그대로 둔다 */
export type Laid = Pin & { line: number | null | undefined }
/** 저장된 본문에서 핀마다의 줄 번호 */
export interface Lines {
  /** 본문을 줄인 수(digest) */
  body: number
  at: ReadonlyMap<string, number | null>
}
/** 화면에서의 높이. top~bottom은 첫 줄, end는 글의 끝 */
export interface Spot {
  key: string
  top: number
  bottom: number
  end: number
  /** 마지막에 적은 줄이다 */
  last: boolean
}
export interface TrackEvents {
  /** 사람이 글을 적었다. free: 묶음이 있는 핀이 없는 줄이다. 핀을 주면 그 줄에 붙인다 */
  wrote(free: boolean): Pin | null
  /** 본문을 저장했다 */
  saved(lines: Lines): void
  /** 본문을 다시 읽었다. 핀을 다시 놓아야 한다 */
  loaded(): void
  /** 핀의 자리가 달라졌을 수 있다 */
  moved(): void
}
/** 따라가는 코드는 붙일 것이 있는 기록에서만 읽는다. 부를 때 읽고, 같은 편집기에서는 늘 같은 것을 준다 */
export type OpenTrack = () => Promise<LineTrack>
export interface LineTrack {
  /** 본문이 든 상자 */
  readonly root: HTMLElement
  /** 따라가기를 시작한다. 돌려준 함수로 그만둔다 */
  start(on: TrackEvents): () => void
  /** 저장된 본문의 줄 번호로 핀을 놓는다. 이미 있는 핀은 지금 자리를 지키고, 적지 않은 핀은 치운다. 화면이 아는 본문이 아니면 false */
  lay(body: number, pins: readonly Laid[]): boolean
  /** 마지막에 적은 줄에 붙인다. 적은 줄이 없으면 false */
  pin(p: Pin): boolean
  /** 저장하지 않은 글이 없으면 지금 줄들 */
  now(): Lines | null
  /** 화면의 높이 top에서 bottom 사이에 있는 핀들 */
  spots(top: number, bottom: number): Spot[]
  /** 핀이 있는 줄의 글 */
  text(key: string): string | null
  /** 핀이 있는 줄의 화면 높이. 접힌 칸 안이면 그 칸의 머리 */
  top(key: string): number | null
}
