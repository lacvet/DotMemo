/** 동영상 편집의 IPC 계약. 창은 파일의 자리를 모르고 주 프로세스가 준 번호로만 읽고 쓴다 */
import type { Finish, ToolFrom } from './alone'
import type { AttachTo, Place } from './place'

export type Bytes = Uint8Array<ArrayBuffer>
export const VIDEO_FILES = ['mp4', 'mov', 'webm', 'mkv'] as const
export const SOUND_FILES = ['m4a', 'mp3', 'wav', 'aac', 'ogg', 'flac'] as const
export const IMAGE_FILES = ['png', 'jpg', 'jpeg', 'webp'] as const
export type SourceKind = 'video' | 'sound' | 'image'
/** '도구' 화면의 '바로 하기'. 영상을 열고 바로 시작할 일 */
export type FilmJob = 'caption' | 'trim' | 'hide'

/** 연 원본. 창은 이 번호로 읽는다 */
export interface Given {
  source: string
  name: string
  kind: SourceKind
  bytes: number
  /** 녹화할 때 적어 둔 커서의 자리와 표시가 있을 수 있다 */
  ours: boolean
}
/** 미리 보기에만 쓰는 540p 파일. 장마다의 시각이 원본과 같고 소리는 없다. 내보낼 때는 쓰지 않는다 */
export interface Light {
  /** read에 원본의 번호 대신 준다 */
  id: string
  bytes: number
}
/** lost: 파일이 없다 · changed: 같은 자리에 있지만 내용이 바뀌었다 */
export type SourceState = 'ok' | 'lost' | 'changed'
export interface Opened {
  id: string
  /** 프로젝트. shared/tools/video-project의 readProject로 읽는다 */
  json: string
  sources: (Given & { state: SourceState })[]
  /** 파일이 상해 이만큼 앞의 것으로 열었다. 그대로 열었으면 null */
  recovered: string | null
}
export interface ProjectInfo {
  id: string
  name: string
  /** 길이. 1초를 9만으로 나눈 것 */
  long: number
  /** 마지막으로 고친 때 */
  at: number
  /** 찾을 수 없는 원본의 수 */
  lost: number
  /** newer: 더 새로운 버전의 앱이 만들어 여기서는 열 수 없다 · broken: 읽지 못했다. 보이기는 해야 치울 수 있다 */
  state: 'ok' | 'newer' | 'broken'
}
export interface VideoInbox {
  /** 창을 닫으려고 한다. 마저 적고 close를 부른다 */
  closing: boolean
  /** 앱이 끝나거나 잠기려고 한다. 마저 적고 finished를 부른다 */
  quitting: boolean
  /** 데이터 폴더를 곧 바꾼다. 이제부터 고친 것은 저장되지 않으므로 화면을 막는다. 옮기지 못하면 false로 다시 온다 */
  moving: boolean
  /** 받은 파일. 새 프로젝트로 연다. got을 부를 때까지 다시 온다 */
  files: Given[]
  /** 받은 파일을 열고 바로 할 일. FilmJob이 아니면 열기만 한다 */
  job: string | null
  /** 이어서 열 프로젝트 */
  work: string | null
  failed: string[]
  /** 다 만든 뒤의 첫 단추 */
  first: Finish
}
export interface Taken {
  files: Given[]
  failed: string[]
}
/** 만든 영상. 파일 이름과 폴더만 알린다 */
export interface Made {
  id: number
  file: string
  folder: string
}
export interface Put {
  place: Place
  /** 커서 첨부하지 않고 링크로 넣었다 */
  linked: boolean
}
export interface VideoApi {
  /** 창을 연다. 이미 떠 있으면 앞으로 가져온다. from이 있으면 기록 없이 따로 켠 것이다 */
  start(from?: ToolFrom): Promise<void>
  /** 저장해 둔 프로젝트의 수. 원본은 백업에 들어가지 않는다고 알릴 때 쓴다 */
  count(): Promise<number>

  // ── 편집 창 ──
  inbox(): Promise<VideoInbox>
  /** 받은 것을 프로젝트에 넣고 저장했다 */
  got(): Promise<void>
  /** 마저 적었다. 적지 못했으면 까닭 */
  finished(why: string | null): Promise<void>
  /** 윈도우의 창 단추를 테마의 색에 맞춘다 */
  frame(color: string, symbol: string): Promise<void>
  /** 앱 잠금을 풀었으니 다시 보인다 */
  reveal(): Promise<void>
  close(): Promise<void>
  /** 화면 녹화를 켤 수 있는지. 회사 정책이 껐으면 false */
  canRecord(): Promise<boolean>
  /** 창을 접고 화면 녹화를 켠다 */
  record(): Promise<void>

  // ── 원본 ──
  pick(): Promise<Taken>
  /** 창에 끌어다 놓은 파일 */
  drop(paths: string[]): Promise<Taken>
  read(source: string, from: number, to: number): Promise<Bytes>
  /** 옮겨진 원본을 다시 고른다. same이 false면 다른 파일이고 번호도 새것이다. 고르지 않으면 null */
  relink(source: string): Promise<{ given: Given; same: boolean; also: Given[] } | null>
  /** 내용이 바뀐 원본을 지금 모습으로 다시 연다. 번호가 새것이다 */
  renew(source: string): Promise<Given>
  /** 만들어 둔 미리 보기 파일. 없거나 원본이 바뀌었으면 null */
  light(source: string): Promise<Light | null>
  /** 미리 보기 파일을 쓸 자리를 연다. write, check, keep, stop으로 쓴다. 만들 수 없으면 null */
  makeLight(source: string): Promise<number | null>
  /** 열리지 않는 미리 보기 파일을 버린다 */
  tossLight(source: string): Promise<void>

  // ── 프로젝트 ──
  projects(): Promise<ProjectInfo[]>
  /** 작은 그림. data: 주소. 없으면 null */
  thumb(id: string): Promise<string | null>
  /** 새 프로젝트의 번호. keep: 새 프로젝트가 쓸 원본. 나머지는 놓는다 */
  begin(keep: string[]): Promise<string>
  open(id: string): Promise<Opened>
  save(id: string, json: string, long: number): Promise<void>
  /** 첫 화면에 보일 작은 그림. 가린 것은 가려진 채로 그린다 */
  picture(id: string, jpeg: Bytes): Promise<void>
  /** 컴퓨터의 휴지통으로 보낸다. 원본 영상은 지우지 않는다 */
  toss(id: string): Promise<void>
  /** 자막 파일을 고른다. 고르지 않으면 null */
  pickCaptions(): Promise<{ name: string; text: string } | null>

  // ── 내보내기 ──
  /** 쓸 파일을 연다. ask: 자리를 묻는다. 그만두면 null */
  make(name: string, ask: boolean): Promise<number | null>
  /** 기록에 붙일 파일을 연다 */
  makeFor(name: string): Promise<number>
  write(id: number, at: number, bytes: Bytes): Promise<void>
  /** 다 썼다. bytes: 파일의 크기 */
  keep(id: number, bytes: number): Promise<Made>
  /** 그만둔다. 만들던 파일은 남기지 않는다 */
  stop(id: number): Promise<void>
  /** 방금 쓴 것을 다시 읽어 확인한다 */
  check(id: number, from: number, to: number): Promise<Bytes>
  attach(made: number, to: Exclude<AttachTo, { type: 'here' }>): Promise<Put>
  show(made: number): Promise<void>
  /** 그림이나 자막처럼 작은 것을 저장 폴더에 쓴다 */
  saveSmall(name: string, bytes: Bytes): Promise<Made>
  /** 붙일 기록을 제목으로 찾는다 */
  places(query: string): Promise<Place[]>
  openEntry(id: string): Promise<void>
}
export const VIDEO_API: { [M in keyof VideoApi]: true } = {
  start: true, count: true, inbox: true, got: true, finished: true, frame: true, reveal: true, close: true, canRecord: true, record: true, pick: true, drop: true, read: true, relink: true, renew: true,
  light: true, makeLight: true, tossLight: true,
  projects: true, thumb: true, begin: true, open: true, save: true, picture: true, toss: true, pickCaptions: true, make: true, makeFor: true, write: true, keep: true,
  stop: true, check: true, attach: true, show: true, saveSmall: true, places: true, openEntry: true
}
/** 앱이 잠겨도 만들던 영상과 적던 프로젝트는 마저 쓴다 */
export const VIDEO_WHEN_LOCKED: readonly (keyof VideoApi)[] = ['read', 'save', 'write', 'keep', 'stop', 'check', 'finished']
