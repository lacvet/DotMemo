/** 클립보드 모음의 모양, 기간과 한도. 화면과 주 프로세스가 함께 쓴다 */

/** 켜 둔 것. 무작위 번호를 적고 Clips/on에도 같은 것을 적는다. 둘이 같을 때만 모은다(백업을 되돌린 다른 컴퓨터에서 저절로 켜지지 않게) */
export const CLIPS_ON = 'v5_tool_clips_on'
export const CLIPS_PERIOD = 'v5_tool_clips_period'
/** 'false'면 그림을 모으지 않는다 */
export const CLIPS_PICTURES = 'v5_tool_clips_pictures'
/** 'true'면 휴대전화 번호도 가린다 */
export const CLIPS_MOBILE = 'v5_tool_clips_mobile'
export const CLIPS_KEY = 'v5_tool_clips_key'
/** 여러 개를 합쳐 복사할 때 사이에 넣는 것. 마지막에 쓴 것을 기억한다 */
export const CLIPS_SEP = 'v5_tool_clips_sep'
export const CLIP_SEPS = { line: '\n', blank: '\n\n', comma: ', ', tab: '\t' } as const
export type ClipSep = keyof typeof CLIP_SEPS

/** 'restart'는 앱을 다시 켤 때까지. 'once'는 다음 것 하나만 뺀다. 'none'은 다시 모은다. 'toggle'은 명령이 부른다 */
export type PauseFor = '10' | '60' | 'restart' | 'once' | 'none' | 'toggle'
/** 모으지 못하는 까닭. 회사 정책이 껐다, 정책 파일을 읽지 못했다, 윈도우의 그룹 정책이 껐다, 확인하지 못했다 */
export type ClipBlock = 'company' | 'company-unread' | 'windows' | 'windows-unread'
export interface ClipsState {
  on: boolean
  /** 회사가 막았다. 까닭을 적은 화면을 보인다 */
  block: ClipBlock | null
  /** 이 컴퓨터에 지울 것이 남아 있을 수 있다 */
  stored: boolean
  period: ClipPeriod
  /** 암호를 쓸 수 있는지. 없으면 '앱을 끌 때까지'로만 켠다 */
  canKeep: boolean
  /** 파일로 남기고 있는지 */
  files: boolean
  count: number
  /** until은 다시 모으는 때. 앱을 다시 켤 때까지면 null */
  paused: { until: number | null } | null
  once: boolean
  /** 알림이 멈췄다. 모으지 못하고 있다 */
  stopped: boolean
  /** 열쇠 파일이 없어 전에 모은 것을 비웠다 */
  lost: boolean
  /** 모아 둔 것이 있는데 열지 못했다. 파일은 그대로 두고 메모리에만 모으는 중이다 */
  shut: boolean
  /** 단축키를 잡지 못한 까닭 */
  keyError: string | null
  /** 오늘 표시가 있어 읽지 않고 넘어간 수 */
  skipped: number
  /** 방금 것이 한도를 넘어 남기지 않았다 */
  big: boolean
  /** 그림도 모은다. 회사가 화면 캡처를 껐으면 false */
  pictures: boolean
  sep: ClipSep
  /** 운영체제가 읽지 못하게 해 모으기를 멈췄다 */
  blocked: boolean
  /** 방금 기록으로 보내 되돌릴 수 있는 것의 말 */
  undo: string | null
  /** 보낸 뒤의 알약에 적을 말 */
  said: string
}
/** 보낼 기록. journal: 오늘 일지, new: 새 기록 */
export type SendTo = { type: 'journal' } | { type: 'new' } | { type: 'entry'; id: string }
export interface ClipPlace {
  id: string
  title: string
  /** 편집을 막아 둔 기록 */
  locked?: boolean
}
/** 앱의 스니펫을 목록에 섞을 때의 번호 머리 */
export const SNIPPET = 'snip:'

export type ClipFilter = 'all' | 'text' | 'table' | 'image' | 'link' | 'pin'
export const CLIP_FILTERS: readonly ClipFilter[] = ['all', 'text', 'table', 'image', 'link', 'pin']
/** 목록에 보낼 앞부분의 글자 수. 전체 글은 고른 것만 보낸다 */
export const CLIP_HEAD = 200
/** 목록의 한 줄. 'hidden'은 비밀번호로 보인 것이다(글은 보내지 않고 길이만 보낸다). 'snippet'은 앱의 스니펫이고 name이 줄임말이다 */
export interface ClipRow {
  id: string
  at: number
  kind: ClipKind | 'hidden' | 'snippet'
  head: string
  length: number
  pinned?: boolean
  name?: string
  masked?: boolean
  /** 표의 크기 */
  table?: { rows: number; cols: number }
  /** 그림의 크기 */
  picture?: { width: number; height: number }
  /** 숨긴 것을 지우는 때 */
  until?: number
}
export interface ClipList {
  rows: ClipRow[]
  /** 거르기 전의 수. 0이면 비어 있고, 아니면 찾은 것이 없다 */
  total: number
}
/** 고른 것의 전체 모습. 서식(HTML)은 보내지 않는다 */
export interface ClipDetail {
  text: string
  /** 표의 앞부분 */
  table?: string[][]
}
/** 'rich'는 서식까지, 'plain'은 글만, 'markdown'은 표를 Markdown 표로 */
export type CopyAs = 'rich' | 'plain' | 'markdown'
/** 클립보드에 적을 것 */
export interface ClipOut {
  text?: string
  html?: string
  png?: Uint8Array
}
export interface ClipsApi {
  /** 도구의 창을 연다. key: 여는 단축키다. 열려 있으면 닫는다 */
  open(from?: 'key'): Promise<void>
  close(): Promise<void>
  state(): Promise<ClipsState>
  /** false면 지금 데이터의 것이 아닌 모음이 남아 있다. 물은 뒤 wipe로 다시 부른다 */
  enable(period: ClipPeriod, wipe?: boolean): Promise<boolean>
  /** 모은 것을 모두 지우고 끈다 */
  disable(): Promise<void>
  pause(how: PauseFor): Promise<void>
  /** 멈춘 알림을 다시 시작한다 */
  restart(): Promise<void>
  /** 최근 것부터(고정한 것이 앞). q는 글, 이름, 날짜로 찾는다 */
  list(q: string, kind: ClipFilter): Promise<ClipList>
  /** 고른 것의 전체 글. 숨긴 것과 없는 것은 null */
  detail(id: string): Promise<ClipDetail | null>
  /** 그림의 작은 그림(data: 주소) */
  thumb(id: string): Promise<string | null>
  /** 클립보드에 넣고 창을 닫는다. 여러 개면 고른 차례로 sep을 사이에 두고 합친다 */
  copy(ids: string[], as: CopyAs, sep?: ClipSep): Promise<void>
  /** 비밀번호로 보인 것을 남긴다 */
  keep(id: string): Promise<void>
  pin(id: string, on: boolean, name?: string): Promise<void>
  remove(ids: string[]): Promise<void>
  /** 최근 그 시간에 복사한 것을 지운다. 고정한 것은 남는다 */
  removeRecent(minutes: 10 | 60): Promise<void>
  /** 고정한 것까지 모두 지운다. 모으기는 이어 간다 */
  removeAll(): Promise<void>
  /** '비웠습니다', '너무 큽니다' 띠를 닫는다 */
  dismiss(): Promise<void>
  /** 열지 못한 것을 다시 연다. 암호를 다시 묻는다 */
  retry(): Promise<void>
  /** 열지 못한 것을 지우고 새로 시작한다 */
  reset(): Promise<void>
  /** 앱을 켤 때. 켜 둔 컴퓨터면 다시 모은다 */
  resume(): Promise<void>
  /** 붙일 기록. 적은 글이 없으면 최근 것부터 */
  places(query: string): Promise<ClipPlace[]>
  /** 고른 차례로 기록의 끝에 적고 창을 닫는다. 적지 못하면 까닭을 던지고 창은 그대로다 */
  send(ids: string[], to: SendTo, sep?: ClipSep): Promise<void>
  /** 오늘 일지에 할 일로 적고 창을 닫는다 */
  task(text: string): Promise<void>
  /** 그 글을 할 일로 적으면 읽힐 날짜. 적지 않았으면 null */
  due(text: string): Promise<string | null>
  /** 모은 글을 그 줄임말의 스니펫으로 저장한다. 있는 줄임말이면 거절한다 */
  snip(id: string, keyword: string): Promise<void>
  /** 마지막으로 보낸 것. apply면 되돌리고, 아니면 잊는다 */
  undo(apply: boolean): Promise<void>
  /** keys: 설정의 클립보드 모음(단축키를 정하는 곳), paste: 운영체제의 붙여넣기 권한 */
  settings(what: 'keys' | 'paste' | 'company'): Promise<void>
  /** 기간을 그렇게 바꾸면 바로 지워질 수 */
  expiring(period: ClipPeriod): Promise<number>
  setPeriod(period: ClipPeriod): Promise<void>
  /** 모은 수, 그 가운데 고정한 수, 차지하는 크기 */
  usage(): Promise<ClipUsage>
}
export interface ClipUsage { count: number; pins: number; bytes: number }
export const CLIPS_API: { [M in keyof ClipsApi]: true } = {
  open: true, close: true, state: true, enable: true, disable: true, pause: true, restart: true, dismiss: true, retry: true, reset: true, resume: true,
  list: true, detail: true, thumb: true, copy: true, keep: true, pin: true, remove: true, removeRecent: true, removeAll: true,
  places: true, send: true, task: true, due: true, snip: true, undo: true, settings: true,
  expiring: true, setPeriod: true, usage: true
}

/** 'quit'은 앱을 끌 때까지. 파일을 만들지 않는다. 나머지는 날수다 */
export const CLIP_PERIODS = ['quit', '1', '7', '30'] as const
export type ClipPeriod = (typeof CLIP_PERIODS)[number]
export const DEFAULT_PERIOD: ClipPeriod = '7'

export const CLIP_LIMITS = {
  /** 고정하지 않은 것의 수 */
  items: 300,
  pins: 50,
  /** 글자 수. 넘으면 남기지 않는다 */
  text: 100_000,
  /** 글이 이 바이트를 넘으면 서식(HTML)은 읽지 않는다 */
  htmlAfter: 200_000,
  /** 서식 글자 수 */
  html: 1_000_000,
  image: 10 * 1024 * 1024,
  pixels: 40_000_000,
  /** 그림 모두의 바이트 */
  images: 200 * 1024 * 1024
} as const
/** 비밀번호로 보인 것을 메모리에만 두는 시간 */
export const HIDE_MS = 10 * 60_000

export type ClipKind = 'text' | 'table' | 'link' | 'image'
export interface Picture {
  png: Uint8Array
  /** 목록에 보일 작은 그림(PNG) */
  thumb: Uint8Array
  width: number
  height: number
}
/** 모은 것 하나. 그림의 바이트는 따로 둔다 */
export interface Clip {
  id: string
  /** 복사한 때(ms) */
  at: number
  kind: ClipKind
  /** 그림이면 빈 글 */
  text: string
  /** 서식이 있던 글. 다시 넣을 때만 쓰고 화면에 그리지 않는다 */
  html?: string
  /** 그림의 크기와 바이트 */
  picture?: { width: number; height: number; bytes: number; hash: string }
  /** 개인정보 번호를 가린 글이다 */
  masked?: boolean
  pinned?: boolean
  /** 고정한 것에 붙인 이름 */
  name?: string
}
/** 새로 넣을 것. 번호와 시각은 저장하는 쪽이 붙인다 */
export type NewClip = Pick<Clip, 'kind' | 'text' | 'html' | 'masked'>

/**
 * 운영체제의 클립보드를 읽는 자리. 형식 목록 말고는 부른 것만 읽는다.
 * 비밀번호 표시가 있으면 flag 말고는 아무것도 부르지 않는다
 */
export interface ClipSource {
  /** 지금 있는 형식의 이름. 내용은 읽지 않는다 */
  formats(): Promise<string[]>
  /** text/uri-list의 주소 목록. 복사한 파일인지 링크인지 가리는 데만 쓴다 */
  uris(): Promise<string>
  /** 표시 하나의 값. 네 바이트짜리 표시에만 쓴다 */
  flag(format: string): Promise<Uint8Array>
  text(): Promise<string>
  html(): Promise<string>
  image(): Promise<Picture | undefined>
}
