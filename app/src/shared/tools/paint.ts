/** 그림 편집의 IPC 계약. 그림의 점은 창 안에서만 다루고, 주 프로세스는 파일과 기록만 맡는다 */
import type { SameImage, SyncState } from '../types'
import type { Finish, ToolFrom } from './alone'
import type { AttachTo, Place } from './place'
import { trLater } from '../i18n'

export type Bytes = Uint8Array<ArrayBuffer>
/** 저장할 수 있는 그림과 레이어 자료의 크기. 첨부 하나의 한도와 같다 */
export const MAX_PICTURE = 100 * 1024 * 1024
export type PictureFormat = 'image/png' | 'image/jpeg' | 'image/webp'

/** 그림이 들어 있는 기록. 저장하면 그 자리의 그림을 바꾼다 */
export interface PictureHome {
  entryId: string
  /** 기록의 제목 */
  title: string
  /** 첨부 폴더 안의 자리 */
  ref: string
  fileName: string
  /** 연 뒤에 파일이 바뀌었는지 보는 값 */
  stamp: string
  /** 본문에 같은 그림이 여럿이면 몇 번째인지 */
  nth: number
  /** 그림 편집이나 주석으로 만든 첨부다. 다시 저장하면 이 파일을 바꾼다 */
  own: boolean
  /** 다른 기록도 이 파일을 쓴다 */
  shared: boolean
  /** 가리지 않은 같은 그림이 남아 있는 다른 파일 */
  same: SameImage[]
}
/** 저장은 했지만 이어 하기 파일이 남았을 때 덧붙이는 말 */
export const DRAFT_LEFT = trLater('저장했지만 이어 하기 파일을 지우지 못했습니다. 고치기 전의 그림이 이 컴퓨터에 남아 있습니다. 앱을 다시 켜면 그림 편집에서 버릴 수 있습니다.')
/** 켤 때 받은 파일이나 방금 만든 파일. 자리는 화면에 알리지 않고 번호로 부른다 */
export interface Spot {
  id: number
  name: string
  /** 그림 편집이 만든 파일이다. 아니면 사용자가 연 원래 파일이다 */
  made: boolean
  /** 이 형식으로 다시 쓸 수 있다. BMP는 읽기만 한다 */
  writable: boolean
}
/** 본문의 '/' 메뉴가 기다리는 자리 */
export interface Into {
  id: number
  place: Place
}
/** 창에 넘기는 그림 */
export interface Handed {
  name: string
  bytes: Bytes
  /** 다시 고칠 레이어. 주석 창에서 만든 것과 그림 편집에서 만든 것이 있다 */
  layers: Bytes | null
  /** 레이어를 얹은 뒤에 자를 자리 */
  crop: Piece | null
  home: PictureHome | null
  /** 연결 프로그램이나 최근 그림으로 연 파일 */
  spot: Spot | null
  into: Into | null
  /** 아직 어디에도 저장하지 않은 그림이다. 고치지 않고 닫아도 묻는다 */
  fresh: boolean
}
/** 창에 건넨 그림. 창이 받아 두었다고 알릴 때(got)까지 주 프로세스도 들고 있다 */
export interface Arrival extends Handed {
  id: number
}
/** 그림의 네모난 자리. 왼쪽 위에서 잰 점 */
export interface Piece {
  x: number
  y: number
  w: number
  h: number
}
/** 주석 창에서 달고 아직 저장하지 않은 것 */
export interface Marks {
  /** 다시 고칠 주석. 모두 지웠으면 null */
  layers: Bytes | null
  /** 주석을 모두 지웠을 때의 바탕 */
  base: Bytes | null
  crop: Piece | null
  /** 기록에 있던 레이어를 모두 담았다. 아니면 그 그림을 바꾸지 않고 새 그림으로 넣는다 */
  whole: boolean
}
export interface Picked {
  pictures: Handed[]
  /** 열지 못한 까닭 */
  failed: string[]
}
export interface PaintInbox {
  /** 창을 닫으려고 한다. 저장하지 않은 것이 있으면 묻고 close를 부른다 */
  closing: boolean
  /** 앱이 끝나려고 한다. 이어 하기를 마저 적고 finished를 부른다 */
  quitting: boolean
  pictures: Arrival[]
  /** 이어서 할 이어 하기 파일 */
  resume: string[]
  /** 파일을 읽는 중이다. 곧 pictures로 온다 */
  coming: boolean
  /** 열지 못한 까닭 */
  failed: string[]
  /** 기록에서 오지 않은 그림의 첫 단추 */
  first: Finish
  /** 그림을 고르게 하고 바로 시작할 일. '바로 하기'의 id */
  job: string | null
  /** 화면 캡처를 쓸 수 있다. 회사가 끄면 아니다 */
  shoots: boolean
}
/** 이어 하기 파일에 함께 적는 것 */
export interface DraftHead {
  name: string
  home: PictureHome | null
}
export interface DraftInfo extends DraftHead {
  id: string
  /** 마지막으로 고친 때 */
  at: number
  /** 작은 그림. data: 주소 */
  picture: string | null
}
/** 전에 파일로 저장한 그림 */
export interface RecentPicture {
  id: number
  name: string
  at: number
}
export interface PutRequest {
  picture: Bytes
  layers: Bytes | null
  home: PictureHome
  /** 원래 그림의 자리에 덮어쓴다. 가린 그림은 이렇게 해야 원래 그림이 남지 않는다 */
  replace: boolean
  /** 저장한 뒤에 지울 이어 하기 파일 */
  drafts: string[]
}
/** 새로 붙인다 */
export interface AddRequest extends Omit<PutRequest, 'home' | 'replace'> {
  name: string
  /** here: 본문의 '/' 메뉴가 기다리는 자리(Into의 번호) */
  to: Exclude<AttachTo, { type: 'here' }> | { type: 'here'; into: number }
}
export interface Put {
  home: PictureHome
  /** 저장은 했지만 알려야 할 것 */
  notes: string[]
}
export interface PaintApi {
  /** 창을 연다. 이미 떠 있으면 앞으로 가져온다. from이 있으면 기록 없이 따로 켠 것이다. job: 그림을 고르게 하고 바로 시작할 '바로 하기'의 id */
  start(from?: ToolFrom, job?: string): Promise<void>
  /** 기록 안의 그림을 연다. nth: 본문에 같은 그림이 여럿이면 몇 번째인지. layers: 주석 창에서 달던, 아직 저장하지 않은 주석 */
  edit(ref: string, entryId: string, nth: number, marks?: Marks): Promise<void>

  // ── 편집 창 ──
  /** 새로 열 그림을 가져간다. 같은 그림은 한 번만 온다 */
  inbox(): Promise<PaintInbox>
  /** 그림을 이어 하기에 적었거나, 열지 못한 까닭을 알렸거나, 사용자가 버렸다. 이제 주 프로세스가 들고 있지 않아도 된다 */
  got(ids: number[]): Promise<void>
  /** 이어 하기를 다 적었다. 적지 못했으면 까닭 */
  finished(why: string | null): Promise<void>
  /** 클립보드의 그림. 없으면 null */
  /** 운영체제의 창에서 파일을 고르게 한다 */
  pick(): Promise<Picked>
  paste(): Promise<Bytes | null>
  copy(png: Bytes): Promise<void>
  /** 저장 폴더에 새 파일로 쓴다. 묻지 않고, 있는 파일은 덮어쓰지 않는다. name: 연 파일의 이름. 새로 만든 그림이면 null */
  save(name: string | null, picture: Bytes): Promise<Spot>
  /** 자리를 묻고 쓴다. 취소하면 null */
  saveAs(name: string | null, picture: Bytes): Promise<Spot | null>
  /** 연 파일이나 방금 만든 파일에 덮어쓴다. 사람이 골랐을 때만 부른다 */
  saveOver(spot: number, picture: Bytes): Promise<void>
  /** 폴더에서 보기 */
  showSaved(spot: number): Promise<void>
  recents(): Promise<RecentPicture[]>
  /** 최근 그림의 작은 그림. data: 주소. 뽑을 수 없으면 null */
  recentPicture(id: number): Promise<string | null>
  openRecent(id: number): Promise<void>
  /** 그림이 있던 기록에 저장한다 */
  put(r: PutRequest): Promise<Put>
  /** 오늘 일지, 할 일, 다른 기록, 쓰던 자리에 새로 붙인다 */
  add(r: AddRequest): Promise<Put>
  /** 쓰던 자리에 넣지 않고 닫았다 */
  letGo(into: number): Promise<void>
  /** 붙일 기록을 제목으로 찾는다 */
  places(query: string): Promise<Place[]>
  /** 원래 그림이 남아 있을 수 있는 곳. 백업을 만들었는지, 맞추기를 쓰는지 */
  leftovers(): Promise<{ backup: boolean; sync: Pick<SyncState, 'status' | 'resume'> }>
  openEntry(id: string): Promise<void>
  /** 윈도우의 창 단추를 테마의 색에 맞춘다 */
  frame(color: string, symbol: string): Promise<void>
  /** 앱 잠금을 풀었으니 다시 보인다 */
  reveal(): Promise<void>
  /** 창을 닫는다. 그사이 온 그림이 있으면 닫지 않는다 */
  close(): Promise<void>

  // ── 이어 하기 ──
  drafts(): Promise<DraftInfo[]>
  draftStart(head: DraftHead): Promise<string>
  draftTile(id: string, n: number, bytes: Bytes): Promise<void>
  draftState(id: string, json: string): Promise<void>
  /** 첫 화면에 보일 작은 그림 */
  draftPicture(id: string, png: Bytes): Promise<void>
  draftRead(id: string, n: number): Promise<Bytes>
  draftTidy(id: string, keep: number[]): Promise<void>
  draftOpen(id: string): Promise<DraftHead & { state: string }>
  /** 지우지 않고 손만 뗀다 */
  draftClose(id: string): Promise<void>
  draftDrop(id: string): Promise<void>
}
export const PAINT_API: { [M in keyof PaintApi]: true } = {
  start: true, edit: true, inbox: true, got: true, finished: true, pick: true, paste: true, copy: true,
  save: true, saveAs: true, saveOver: true, showSaved: true, recents: true, recentPicture: true, openRecent: true,
  put: true, add: true, letGo: true, places: true, leftovers: true, openEntry: true, frame: true, reveal: true, close: true,
  drafts: true, draftStart: true, draftTile: true, draftState: true, draftPicture: true, draftRead: true, draftTidy: true, draftOpen: true,
  draftClose: true, draftDrop: true
}
