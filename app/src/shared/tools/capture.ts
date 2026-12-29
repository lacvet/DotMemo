/** 화면 캡처의 타입과 IPC 계약 */
import type { Attachment } from '../types'
import type { Finish, ToolFrom } from './alone'
import type { Area, Begin, Choice, Plan, Point } from './capture-modes'
import type { AttachTo, Place } from './place'
import type { RawPicture } from './raw'

export type { RawPicture }
/** 덮는 창이 보여 줄 얼린 화면 */
export interface Frozen extends RawPicture {
  /** 커서가 있는 화면. 팔레트를 여기에만 보인다 */
  active: boolean
  /** 얼릴 때 커서가 있던 점. 다른 모니터에 있었으면 null */
  cursor: Point | null
  /** 화면의 한 점에 든 그림의 점 */
  scale: number
}
/** 팔레트가 보일 것 */
export interface Palette extends Plan {
  /** 지난번 자리를 지금도 쓸 수 있는지 */
  canRepeat: boolean
  monitors: number
}
/** 찍은 뒤 작은 창이 바로 할 일. mark: 주석을 연다 · cover: 가리기를 고른 채로 연다 · text: 글자를 읽어 복사한다 */
export type AfterShot = 'mark' | 'cover' | 'text'
/** 그림에서 읽은 글. empty: 글자가 없다 · big: 너무 큰 그림이다 · failed: 읽지 못했다 */
export interface ShotText {
  state: 'ok' | 'empty' | 'big' | 'failed'
  text: string
  /** 오래 걸려 일부만 읽었다 */
  cut: boolean
}
export interface Shot extends RawPicture {
  id: number
  /** 본문의 '/' 메뉴에서 시작했으면 넣을 기록 */
  into: Place | null
  /** 첫 단추에 둘 일. 어디서 켰는지와 마지막에 고른 것으로 정한다. into가 있으면 쓰지 않는다 */
  first: Finish
  job?: AfterShot
  /** 비치는 곳이 있다. 자유형의 바깥이나 모니터 사이의 빈 곳 */
  clear?: boolean
  /** 커서를 그려 넣을 점과 배율 */
  cursor?: CursorMark
}
export interface CursorMark extends Point {
  scale: number
}
/**
 * 작은 창이 보일 것
 *   window: 고른 창을 이 창이 읽는다 · scroll: 고른 자리를 이 창이 이어 붙인다 · finish: 이어 붙이기를 끝낸다(단축키를 다시 눌렀다)
 *   denied: 맥의 화면 기록 권한이 없다 · error: 찍지 못한 까닭
 */
export type PanelView =
  | { type: 'shots' } | { type: 'window'; id: string } | { type: 'scroll' } | { type: 'finish' } | { type: 'leave' } | { type: 'denied' } | { type: 'error'; message: string }
/** 스크롤하는 동안 읽을 자리 */
export interface Roll {
  /** 읽을 모니터의 크기와 그 안의 자리. 실제 점이다 */
  width: number
  height: number
  area: Area
  /** 읽을 모니터의 배율. 작은 창은 배율이 다른 모니터에 떠 있을 수 있다 */
  scale: number
}
/** 캡처 속도를 잰 값의 이름. .ahead는 창을 미리 만들어 둔 때 */
export type SpeedName = 'grab.sources' | 'grab.copy' | 'cover.window' | 'cover.shown' | 'cover.shown.ahead' | 'step.saved'
/** 숫자와 운영체제, 모니터의 크기와 배율만 담는다 */
/** 덮는 창을 늘 만들어 둘지: auto(창이 느리게 뜬 적이 있는 PC만) · on · off */
export const CAPTURE_READY = 'v5_tool_capture_ready'
/** 이 PC에서 창이 느리게 뜬 적이 있다 */
export const CAPTURE_SLOW = 'v5_tool_capture_slow'
export interface SpeedReport {
  os: string
  monitors: { width: number; height: number; scale: number }[]
  /** 방금 잰 것(ms). 처음 것부터 */
  measured: Partial<Record<SpeedName, number[]>>
  /** 앱을 켠 뒤 실제로 찍을 때 걸린 것 */
  recent: Partial<Record<SpeedName, number[]>>
}
export interface Inbox {
  view: PanelView
  shots: Shot[]
  /** 그림 편집으로 넘길 수 있다. 없는 버전이거나 회사가 껐으면 단추를 보이지 않는다 */
  canEdit: boolean
}
export interface WindowItem {
  id: string
  name: string
  /** data: 주소 */
  picture: string
  icon: string | null
}
type Png = Uint8Array<ArrayBuffer>
/** 이 창이 스스로 읽을 그림의 번호와 갈 곳 */
export type Slot = Pick<Shot, 'id' | 'into' | 'first' | 'job'>

export interface CaptureApi {
  /** 앱 밖에서 켰으면(from) 다른 앱을 쓰던 중이라 앱 창을 숨기지 않는다. '도구' 화면에서 누른 것은 앱 창이 앞에 있으므로 숨긴다 */
  start(how: Begin, from?: ToolFrom, job?: AfterShot): Promise<void>
  /** 자리를 골라 그 안의 글자를 복사한다 */
  startText(from?: ToolFrom): Promise<void>
  /** 찍어서 이 기록에 첨부한다. 그만두면 null */
  insert(how: Begin, entryId: string): Promise<Attachment | null>
  /** insert로 받은 첨부를 본문의 그 자리에 넣지 못했을 때, 그 기록의 끝에 적는다 */
  mention(attachmentId: string): Promise<void>
  /** 덮는 창을 미리 만들어 둔다. 앱을 켠 뒤 한가할 때 주 프로세스가 부른다 */
  prepare(): Promise<void>
  /** 화면을 몇 번 읽어 걸린 시간을 잰다. 그림은 저장하지도 보이지도 않는다 */
  measure(): Promise<SpeedReport>

  // ── 덮는 창 ──
  frame(): Promise<Frozen>
  /** 그림을 그렸으니 창을 보여도 된다 */
  painted(): Promise<void>
  choose(choice: Choice): Promise<void>
  palette(): Promise<Palette>
  /** 방식이나 크기를 바꾼다. 다른 모니터의 덮는 창에도 알린다 */
  tune(change: Partial<Omit<Plan, 'last'>>): Promise<Palette>
  cancel(): Promise<void>
  windows(): Promise<WindowItem[]>

  // ── 작은 창 ──
  /** 새로 찍은 것을 가져간다. 가져간 것은 주 프로세스에 남지 않는다 */
  inbox(): Promise<Inbox>
  /** layers: 주석을 다시 고치는 자료 */
  attach(shot: number, png: Png, to: AttachTo, layers: Png | null): Promise<Place>
  places(query: string): Promise<Place[]>
  copy(shot: number, png: Png): Promise<void>
  /** 그림의 글자를 읽어 클립보드에 넣는다. 도중에 그만두었으면 null */
  text(shot: number, png: Png): Promise<ShotText | null>
  /** 읽던 것을 그만둔다. 그 뒤에는 클립보드에 넣지 않는다 */
  stopText(): Promise<void>
  /** 고친 글을 복사한다 */
  copyText(text: string): Promise<void>
  /** 읽은 글로 일정을 만들 수 있는지(AI를 이어 두었는지) */
  canPlan(): Promise<boolean>
  /** 읽은 글만 기록 창의 확인 창으로 넘긴다. 그림은 넘기지 않는다 */
  plan(text: string): Promise<void>
  /** 저장 폴더에 묻지 않고 새 파일로 쓴다. 저장한 파일의 이름만 준다 */
  save(shot: number, png: Png): Promise<string>
  /** 자리를 묻고 쓴다. 저장한 파일의 이름이고, 취소하면 null */
  saveAs(shot: number, png: Png): Promise<string | null>
  /** 그림 편집으로 넘긴다. 본문의 '/' 메뉴가 기다리던 자리도 함께 넘어간다 */
  edit(shot: number, png: Png, layers: Png | null): Promise<void>
  /** 이 그림을 저장한 파일을 폴더에서 보인다 */
  showSaved(shot: number): Promise<void>
  /** 붙이지 않고 버렸다 */
  drop(shot: number): Promise<void>
  /** 주석을 다는 동안 창을 키운다 */
  resize(large: boolean): Promise<void>
  /** 앱 잠금을 풀었으니 다시 보인다 */
  reveal(): Promise<void>
  close(): Promise<void>
  openEntry(id: string): Promise<void>

  // ── 창 찍기 ──
  /** 이 창을 찍을 준비를 하고 새 그림의 번호를 준다. 곧바로 getDisplayMedia를 부른다 */
  aim(id: string): Promise<Slot & { cursor: boolean }>
  // ── 스크롤 캡처 ──
  /** 고른 모니터를 읽을 준비를 하고 새 그림의 번호를 준다. 곧바로 getDisplayMedia를 부른다 */
  roll(): Promise<Slot & Roll>
  /** 다 읽었다. 테두리를 지우고 숨긴 앱 창을 되돌린다 */
  rolled(): Promise<void>

  // ── 맥의 권한 ──
  askPermission(): Promise<boolean>
  openSettings(): Promise<void>
}
export const CAPTURE_API: { [M in keyof CaptureApi]: true } = {
  start: true, startText: true, text: true, stopText: true, copyText: true, canPlan: true, plan: true, insert: true, mention: true,
  prepare: true, measure: true, frame: true, painted: true, choose: true, palette: true, tune: true, cancel: true, inbox: true, attach: true, places: true,
  copy: true, save: true, saveAs: true, edit: true, showSaved: true, drop: true, resize: true, reveal: true, close: true, openEntry: true, windows: true, aim: true, roll: true, rolled: true, askPermission: true, openSettings: true
}
/** 한꺼번에 들고 있을 수 있는 캡처. 원본은 메모리에만 있다 */
export const MAX_SHOTS = 5
