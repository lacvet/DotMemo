/** 설명서에 담기는 자료의 형식. 화면 만들기(capture)가 적고 재생기(player)가 읽는다. 시각은 ms, 자리는 앱 창의 CSS px */

export type Rect = readonly [x: number, y: number, w: number, h: number]
/** 커서가 at에 출발해 ms 동안 (x, y)로 간다 */
export type Move = readonly [at: number, ms: number, x: number, y: number]
/** 단추를 누르고 있는 동안. rect는 누르는 것의 테두리 */
export type Press = readonly [at: number, until: number, rect: Rect]
/** at부터 ms 동안 rect가 보이게 확대한다. null이면 화면 전체 */
export type View = readonly [at: number, ms: number, rect: Rect | null]
/** 끌고 가는 것의 모습(data URL). 커서를 따라다닌다. dx, dy는 커서에서 그림의 왼쪽 위까지 */
export interface Carry { at: number; until: number; image: string; dx: number; dy: number; w: number; h: number }

/** clear는 안이 비치는 창이다. 그림자를 넣지 않는다 */
export interface Floating { at: Rect; over?: readonly string[]; clear?: true }
export interface Scene { at: number; say: string }
/** 한 장(章)에서 화면 위에 얹는 것: 자막, 커서, 테두리, 확대 */
export interface Track {
  id: string
  title: string
  length: number
  size: readonly [w: number, h: number]
  scenes: readonly Scene[]
  moves: readonly Move[]
  presses: readonly Press[]
  views: readonly View[]
  carries: readonly Carry[]
  /** 글자를 넣을 자리의 깜박이는 막대. 녹화한 화면에는 나오지 않아 따로 적는다 */
  carets: readonly (readonly [at: number, rect: Rect | null])[]
  /** 누른 단축키 */
  keys: readonly (readonly [at: number, until: number, label: string])[]
  /** 컴퓨터가 둘 나오는 장에서 지금 보이는 컴퓨터의 이름 */
  names: readonly (readonly [at: number, name: string])[]
  /** 앱의 창 말고 다른 창이 놓이는 자리. over는 그 아래에 보이는 창이고, 없으면 앱의 창이다 */
  windows?: Readonly<Record<string, Floating>>
  /** 글자를 치는 동안에는 커서를 숨긴다 */
  typing: readonly (readonly [at: number, until: number])[]
}

/** 화면이 바뀐 일 하나. rrweb의 이벤트이고 timestamp는 장이 시작한 뒤의 ms다 */
export interface Recorded { type: number; timestamp: number; data: unknown }
/** 한 장의 화면. 컴퓨터의 이름마다 따로 있다 */
export type Reel = Readonly<Record<string, readonly Recorded[]>>
export interface Clip { track: Track; reel: Reel }

/** 한 파일로 묶을 때 함께 적는 것 */
export interface Edition { version: string; tracks: readonly Track[] }
