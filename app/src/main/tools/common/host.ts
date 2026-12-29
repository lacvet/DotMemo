/** 도구가 앱에서 쓸 수 있는 것. 도구는 창, 메뉴, 저장소의 안쪽을 모르고 이것만 안다 */
import type { BrowserWindow, BrowserWindowConstructorOptions, MenuItemConstructorOptions, Streams } from 'electron'
import type { Tool } from '../../../shared/company'
import type { Place } from '../../../shared/tools/place'
import type { SNotionEvents } from '../../../shared/api'
import type { ToolSetting } from '../../../shared/tools/registry'
import type { Attachment, ImageForEdit, SyncState } from '../../../shared/types'
import type { Core } from '../../core'
import type { PictureRead } from '../../services/file-search/ocr'

/** 기록 안의 그림을 고치는 길. 바꿔 쓴 것을 맞추기에도 알린다 */
export interface Pictures {
  read(ref: string, entryId: string): Promise<ImageForEdit>
  /** 같은 자리에 덮어쓴다. 원래 그림과 그 레이어는 남지 않는다 */
  replace(ref: string, entryId: string, bytes: Uint8Array, stamp: string, layers: Uint8Array | null): Promise<void>
  /** 원래 그림이 남아 있을 수 있는 곳을 알리는 데 쓴다 */
  leftovers(): Promise<{ backup: boolean; sync: Pick<SyncState, 'status' | 'resume'> }>
}

export interface ToolWindow extends BrowserWindowConstructorOptions {
  /** 도구의 본 창. 자리와 크기를 기억하고, 윈도우 작업 표시줄에서 도구마다 따로 묶여 고정할 수 있다. 막대와 덮는 창에는 주지 않는다 */
  keep?: true
  /** 뒤에서 하는 일의 숨은 창. 이 창만 남으면 앱은 끝난다 */
  aside?: true
}
/** 다른 도구가 넘긴 그림. 메모리로만 건네고 파일로 남기지 않는다 */
export interface PictureJob {
  png: Uint8Array<ArrayBuffer>
  /** 달던 주석을 다시 고치는 자료(common/annotate의 pack). 가린 것은 여기에도 가리기 전의 그림이 없다 */
  layers: Uint8Array<ArrayBuffer> | null
  /** 본문의 '/' 메뉴가 기다리는 그림이면 넣을 자리. 첨부했으면 그 첨부로, 그만두면 null로 done을 꼭 한 번 부른다 */
  into: { place: Place; done(made: Attachment | null): void } | null
}
export interface Received {
  /** 열 파일. 그 도구가 받는 확장자만 온다 */
  files: string[]
  /** 다시 열 최근 작업의 key */
  work: string | null
  /** 다른 도구가 넘긴 그림. 켜는 사이에 잇달아 넘기면 여러 장이 넘긴 차례대로 온다. 가져간 뒤에는 도구가 지킨다 */
  pictures: PictureJob[]
  /** 함께 온 파일로 바로 시작할 일. '도구' 화면의 '바로 하기'에서 켰을 때만 온다 */
  job?: string
}
/** '도구' 화면의 최근 작업에 보일 것. 이 컴퓨터에만 적고 백업과 맞추기에 넣지 않는다 */
export interface Work {
  /** 도구 안에서 하나뿐인 이름. 같은 것을 다시 적으면 바꾼다 */
  key: string
  title: string
  /** 크기나 길이처럼 이름 옆에 적을 것 */
  note?: string
  /** 작은 그림을 뽑을 파일. 그림을 따로 베껴 두지 않으므로 이 파일이 없어지면 작은 그림도 없어진다 */
  preview?: string
}
/** 이 도구의 최근 작업 하나 */
export interface PastWork extends Work {
  /** 파일로 저장한 자리. 없으면 이어서 여는 것이다 */
  path?: string
  /** 마지막으로 저장하거나 고친 때 */
  at: string
  /** 가리키던 파일이 옮겨졌거나 지워졌다 */
  lost: boolean
}
/** 기록에 붙인 그림. ref: 본문에 적는 주소 */
export type Attached = Pick<Attachment, 'entryId' | 'ref' | 'fileName'>
/** 다 쓴 자리를 받거나, 임시 자리에 직접 쓴다. 큰 파일은 직접 쓴다 */
export type Writing = Uint8Array | ((part: string) => Promise<void>)

/** 잠글 때의 일. 뜻은 ToolHost.onLock에 있다 */
export type Locking = (now: boolean) => void | null | Promise<string | null>
/** quit: 앱을 끝낸다 · move: 데이터 폴더를 옮기고 다시 켠다 */
export type Rest = (why: 'quit' | 'move') => Promise<string | null>

export interface ToolHost {
  core: Core
  pictures: Pictures
  isLocked(): boolean
  /**
   * 앱을 잠글 때 부를 일. 잠긴 동안에는 도구 창이 아무것도 부를 수 없다. 두 번 부른다.
   * now가 false면 곧 잠근다. 마저 적을 것이 있으면 약속을 돌려준다(2초까지 기다린다). 그사이 창이 새로 뜰 수 있다.
   * now가 true면 바로 잠근다. 기다리지 않는다
   */
  onLock(fn: Locking): void
  /** 잠금을 푼 뒤에 부를 일 */
  onUnlock(fn: () => void): void
  /** 설정이나 회사 정책이 바뀐 뒤에 부를 일. 잠긴 동안에도 온다 */
  onSettings(fn: () => void): void
  /** 앱을 끝내기로 정했다. 이때는 창이 닫기를 막지 않는다 */
  isQuitting(): boolean
  /**
   * 앱을 끝내거나 데이터 폴더를 옮기기 전에 부를 일. 잠글 때는 부르지 않는다. 이어 하기 파일을 마저 쓴다.
   * 5초 안에 못 끝내거나 까닭을 돌려주면, 끝낼 때는 끝낼지 사용자에게 묻고 옮길 때는 까닭을 알리고 옮기지 않는다
   */
  onQuit(fn: Rest): void
  /** 데이터 폴더를 옮기는 중이다. 이때부터 새로 만든 파일은 새 폴더에 가지 않을 수 있다 */
  isMoving(): boolean

  // ── 창 ──
  /** 도구의 창(tool.html). 이 창에서는 그 도구의 것만 부를 수 있다 */
  openWindow(page: string, o: ToolWindow): BrowserWindow
  /** aside로 만든 창을 이제 쓴다. 이때부터 보통 도구 창처럼 센다 */
  watchWindow(win: BrowserWindow): void
  /** 빌드한 화면 파일의 주소. 도구가 부를 것이 없는 숨은 창을 따로 만들 때 쓴다 */
  pageUrl(file: string): string
  /** 보이는 앱 창을 숨긴다. 숨긴 창이 없으면 null, 있으면 되돌리는 함수 */
  hideWindows(): (() => void) | null
  /** 이 창에만 화면을 한 번 읽게 한다. 다른 창은 늘 거절된다. sound: 컴퓨터에서 나는 소리도 준다 */
  allowCapture(win: BrowserWindow, video: Streams['video'] | null, sound?: boolean): void
  /** 이 창에만 잠시 마이크를 열게 한다 */
  allowMic(win: BrowserWindow): void
  /** 이 창에만 이 PC에 깔린 글꼴의 이름을 읽게 한다. 창이 닫힐 때까지다 */
  allowFonts(win: BrowserWindow): void
  /** 회사 정책이 껐는지 */
  isOff(what: Tool): boolean
  /** 회사 정책 파일이 막은 까닭. 'off'는 분명히 껐고, 'unread'는 정책을 읽지 못했다 */
  policy(what: Tool): 'off' | 'unread' | null
  /** 앱을 켤 때의 정책 읽기가 끝날 때. 그 전의 policy는 아무것도 끄지 않았다고 답한다 */
  policyRead(): Promise<unknown>
  /** 트레이에 이 도구의 줄을 낸다. null이면 표의 한 줄로 돌아간다. 돌려주는 것을 부르면 다시 그린다 */
  tray(lines: () => MenuItemConstructorOptions[] | null): () => void
  /** 편집 중인 내용을 저장시킨다. 실패하면 까닭. 기록에 붙이기(common/attach) 전에 부른다 */
  flush(): Promise<string | null>
  /** 기록 창을 앞으로 가져와 명령을 보낸다. 명령이 없으면 앞으로 가져오기만 한다. 도구만 켰으면 이때 기록 창을 만든다 */
  showMain(command?: string, arg?: string): void
  /** 모든 창에 알린다. 잠긴 동안에도 가므로 기록의 이름이나 글을 싣지 않는다 */
  announce<K extends keyof SNotionEvents>(event: K, payload: SNotionEvents[K]): void
  /**
   * 쓰는 동안에만 듣는 단축키(GlobalKey.held)를 설정에 적힌 조합으로 잡는다. 잡은 동안 다른 프로그램은 그 조합을 받지 못한다.
   * 등록하지 못하면 까닭을 돌려준다. 잡은 뒤에 설정에서 조합을 바꾸면 저절로 바꿔 잡는다. 쓰고 나면 꼭 letKey로 놓는다
   */
  holdKey(setting: ToolSetting, run: () => void): string | null
  letKey(setting: ToolSetting): void

  // ── 따로 쓰기 ──
  /**
   * 켤 때 함께 온 것을 가져간다. 가져가면 비운다. 여러 번 빠르게 부르면 첫 번이 모두 가져가고 나머지는 빈손이다.
   * 잠겨 있으면 가져가지 말고 showMain()만 부른다. 그러면 잠금을 푼 뒤에 다시 켜 준다.
   */
  received(): Received
  /** 창을 열지 못한 까닭처럼 도구의 창에 보일 수 없는 것을 알린다. 창이 있으면 창에서 알린다. 잠긴 동안에는 미룬다 */
  tell(why: string): void
  /**
   * 저장 폴더에 새 파일로 쓰고 그 자리를 돌려준다. 묻지 않는다. 같은 이름이 있으면 번호를 붙이고 덮어쓰지 않는다.
   * 임시 자리에 다 쓴 뒤 이름을 붙이므로 도중에 그만두면 남는 것이 없다. 최근 작업에는 저절로 적힌다.
   */
  saveFile(name: string, data: Writing): Promise<string>
  /** 자리를 묻고 쓴다('다른 이름으로 저장'). 취소하면 null */
  saveAs(owner: BrowserWindow | null, name: string, data: Writing): Promise<string | null>
  /** 폴더에서 보기 */
  showFile(path: string): void
  /** 이어서 할 수 있는 것을 최근 작업에 적는다. 다시 열면 from이 work로 온다 */
  keepWork(work: Work): void
  /** 기록에 붙인 그림을 최근 작업에 적는다. 다시 열면 그 기록의 그림을 그림 편집으로 연다. was: 고쳐서 새로 붙였으면 그 앞의 주소 */
  keepAttached(made: Attached, was?: string): void
  /** 이어서 할 것이 없어졌다. 파일로 저장한 것은 그대로 둔다 */
  dropWork(key: string): void
  /**
   * 이 도구의 최근 작업. 새것부터 온다. 잠긴 동안에는 비어 있다.
   * 파일로 저장한 것은 key도 경로다. 화면에는 path와 key를 주지 말고 번호를 붙여 이름과 작은 그림만 준다.
   */
  works(): PastWork[]

  /** AI를 이어 두었는지. 읽은 글로 일정을 만드는 단추를 보일 때 쓴다 */
  aiReady(): Promise<boolean>
  /** 그림의 글자를 이 컴퓨터에서 읽는다. 그림도 글도 어디에 적지 않는다. 그만두었으면 null */
  readPicture(png: Uint8Array, stopped: () => boolean): Promise<PictureRead | null>

  // ── 다른 도구로 ──
  /** 그림 편집으로 넘길 수 있는지. 없거나 회사가 껐으면 단추를 보이지 않는다 */
  canEditPicture(): boolean
  editPicture(job: PictureJob): void
  /** 다른 도구를 따로 켠 것처럼 여는 함수. 이 버전에 없거나 회사가 껐으면 null */
  opener(id: string): (() => void) | null
  /** 이 파일을 받는 도구로 연다. 받는 도구가 없으면 false. job: 열고 바로 할 일 */
  openFile(path: string, job?: string): boolean
}
