/** 화면 녹화의 타입과 IPC 계약 */
import type { Finish, ToolFrom } from './alone'
import type { AttachTo, Inserted, Place } from './place'

export const WHATS = ['region', 'window', 'screen'] as const
export type What = (typeof WHATS)[number]
/** 기록 창 밖에서 시작했다. alone에는 최근 작업에서 다시 연 것도 든다 */
export type Outside = Extract<ToolFrom, 'key' | 'alone'>
/** 다음에도 그대로 쓸 고른 것 */
export interface RecordPlan {
  what: What
  mic: boolean
  /** 컴퓨터에서 나는 소리 */
  sound: boolean
  /** 커서 둘레에 색을 깐다 */
  cursor: boolean
  /** DotMemo의 창을 숨기지 않고 함께 찍는다 */
  app: boolean
  /** 3초를 세고 시작한다 */
  wait: boolean
  /** 지난번에 고른 영역 */
  box: Box | null
}
/** 마이크는 켜야 켜진다. 모르는 사이에 말소리가 담기지 않게 한다 */
export const FIRST_RECORD: RecordPlan = { what: 'region', mic: false, sound: false, cursor: true, app: false, wait: true, box: null }

/** 모니터에서의 자리. 모두 0에서 1 사이라 배율이 달라도 맞는다 */
export interface Box {
  x: number
  y: number
  w: number
  h: number
}
export const WHOLE: Box = { x: 0, y: 0, w: 1, h: 1 }
/** 찍을 곳 */
export type Target = { type: 'monitor'; id: string; box: Box } | { type: 'window'; id: string; name: string }
export interface WindowChoice {
  id: string
  name: string
  /** data: 주소 */
  picture: string
  icon: string | null
}
/** live: 찍는 중 · trouble: 찍지 못했다 */
export const PHASES = ['pick', 'count', 'live', 'paused', 'finishing', 'done', 'trouble'] as const
export type Phase = (typeof PHASES)[number]

export { clipUrl } from './media-url'
/** 녹화한 파일 */
export interface Clip {
  /** media 폴더의 파일 이름 */
  name: string
  bytes: number
  /** 화면이 읽는 주소 */
  url: string
  at: string
}
/** 막대와 덮는 창이 보일 것 */
export interface RecordState {
  phase: Phase
  plan: RecordPlan
  target: Target | null
  /** 세는 중이면 남은 초 */
  count: number
  /** 본문의 '/' 메뉴에서 시작했으면 넣을 기록 */
  into: Place | null
  /** 기록에서 시작했으면 null */
  from: Outside | null
  /** 끝 카드의 첫 단추 */
  first: Finish
  monitors: number
  /** 화면을 읽을 권한. 맥만 묻는다 */
  granted: boolean
  /** 회사 정책이 마이크를 껐다 */
  micOff: boolean
  /** 컴퓨터 소리를 담을 수 있는 운영체제인지 */
  soundOk: boolean
  /** 막대가 영상에 찍히지 않는 운영체제인지 */
  unseen: boolean
  /** 단축키로 끝내 달라고 했다 */
  stop: boolean
  /** 지난번에 끝내지 못한 녹화 */
  left: Clip | null
  /** 최근 작업에서 다시 연 녹화 */
  shown: Clip | null
  /** 자리가 모자라면 까닭 */
  full: string | null
}
/** 덮는 창 하나가 보일 것 */
export interface AreaState {
  phase: Phase
  what: What
  /** 이 모니터에서 고른 자리 */
  box: Box | null
  count: number
  /** 커서가 있던 모니터. 안내를 여기에만 보인다 */
  here: boolean
  /** 모니터의 실제 점 */
  width: number
  height: number
}
export interface Aimed {
  /** 모니터에서 잘라 낼 곳. 창이면 null */
  box: Box | null
  /** 커서의 자리를 알 수 있는지. 창은 자리를 몰라 못 한다 */
  cursor: boolean
}
/** 자른 뒤에도 남는 것. MP4의 태그에 적는다 */
export interface RecordNotes {
  /** 표시한 시각(초) */
  marks: number[]
  /** 커서의 자리: 시각(초), 가로, 세로. 0에서 1 사이. 편집기의 '확대'가 읽는다 */
  cursor: [number, number, number][]
}
type Bytes = Uint8Array<ArrayBuffer>
/** 쓰려고 연 파일 */
export interface Draft {
  file: number
  /** 끝내지 못한 녹화로 남을 때의 이름 */
  name: string
}
export interface Attached {
  place: Place
  /** 첨부하지 않고 링크로 넣었다 */
  linked: boolean
}
export interface Listed extends Clip {
  /** 이 파일을 가리키는 기록 */
  used: Place[]
}

/** 녹화를 원본으로 쓰는 동영상 프로젝트의 이름. unsure: 읽지 못한 프로젝트가 있어 더 있는지 모른다 */
export interface InUse {
  projects: string[]
  unsure: boolean
}
/** 저장한 파일과 그 폴더의 이름. 화면은 경로를 모른다 */
export interface Saved {
  file: string
  folder: string
}
export interface RecordApi {
  /** from이 있으면 다른 앱을 쓰던 중이라 앱 창을 건드리지 않는다. work면 그 녹화를 다시 연다. 찍는 중이면 끝낸다 */
  start(how: What | 'again', from?: ToolFrom): Promise<void>
  /** 찍어서 이 기록에 첨부한다. 그만두면 null */
  insert(how: What | 'again', entryId: string): Promise<Inserted | null>
  /** 넣으려던 본문이 그사이 다른 기록으로 바뀌었다. 원래 기록의 끝에 적는다. made: 첨부의 번호나 링크할 파일의 자리 */
  mention(made: string, entryId: string): Promise<void>
  /** 켤 때 지난번에 끝내지 못한 녹화를 보인다 */
  resume(): Promise<void>

  // ── 막대 ──
  state(): Promise<RecordState>
  tune(change: Partial<RecordPlan>): Promise<RecordState>
  windows(): Promise<WindowChoice[]>
  aim(target: Target): Promise<Aimed>
  /** 막대의 상태를 알린다. 창의 크기와 테두리가 따라 바뀐다 */
  tell(phase: Phase, count?: number): Promise<void>
  /** 커서의 자리. 찍는 곳 밖이면 null */
  cursor(): Promise<{ x: number; y: number } | null>
  askScreen(): Promise<boolean>
  askMic(): Promise<boolean>
  openSettings(what: 'screen' | 'mic'): Promise<void>
  /** 막대의 크기가 바뀌었다. 아래쪽 가운데를 그대로 두고 창을 맞춘다 */
  fit(width: number, height: number): Promise<void>
  close(): Promise<void>

  // ── 덮는 창 ──
  area(): Promise<AreaState>
  /** 덮는 창이 부르면 그 모니터에서, 막대가 부르면 고른 모니터에서 자리를 정한다 */
  setBox(box: Box): Promise<void>

  // ── 파일. 화면은 경로를 모르고 번호만 안다 ──
  /** 새 파일. of가 없으면 녹화이고, 다 쓸 때까지 끝내지 못한 녹화로 남는다. of를 적으면 그 파일로 만드는 새 파일이다 */
  make(of?: string): Promise<Draft>
  put(file: number, at: number, bytes: Bytes): Promise<void>
  /** 있는 파일을 읽으려고 연다 */
  open(name: string): Promise<{ file: number; bytes: number }>
  get(file: number, from: number, to: number): Promise<Bytes>
  /** 다 썼다. 이름을 붙인다. 끝내지 못한 녹화로 만든 것이면 그 녹화를 치운다 */
  keep(file: number): Promise<Clip>
  /** 끝내지 못한 녹화를 만들지 않고 그대로 쓴다 */
  keepRaw(name: string): Promise<Clip>
  shut(file: number): Promise<void>
  /** 찍는 동안 남은 자리(바이트) */
  room(): Promise<number>

  // ── 다 찍은 뒤 ──
  /** 크면 첨부하지 않고 링크로 넣는다 */
  attach(name: string, to: AttachTo): Promise<Attached>
  places(query: string): Promise<Place[]>
  /** 묻지 않고 저장 폴더에 한 벌 더 쓴다 */
  save(name: string): Promise<Saved>
  /** 자리를 묻고 쓴다. 그만두면 null */
  saveAs(name: string): Promise<Saved | null>
  /** 영상을 받는 도구가 있는지. 없으면 '편집하기'를 보이지 않는다 */
  canEdit(): Promise<boolean>
  /** job: 열고 바로 할 일 */
  edit(name: string, job?: string): Promise<void>
  /** copy면 파일로 저장한 자리를 보인다 */
  reveal(name: string, copy?: boolean): Promise<void>
  inUse(name: string): Promise<InUse>
  /** 컴퓨터의 휴지통으로 보낸다. sure가 아니면 동영상 프로젝트가 쓰는 것은 보내지 않고 까닭을 알린다 */
  toss(name: string, told?: InUse): Promise<void>
  openEntry(id: string): Promise<void>
  list(): Promise<Listed[]>
}
export const RECORD_API: { [M in keyof RecordApi]: true } = {
  start: true, insert: true, mention: true, resume: true, state: true, tune: true, windows: true, aim: true, tell: true, cursor: true, askScreen: true, askMic: true,
  openSettings: true, fit: true, close: true, area: true, setBox: true, make: true, put: true, open: true, get: true, keep: true,
  keepRaw: true, shut: true, room: true,
  attach: true, places: true, save: true, saveAs: true, canEdit: true, edit: true, reveal: true, inUse: true, toss: true, openEntry: true, list: true
}
/** 앱이 잠겨도 되는 것. 찍던 파일을 마저 쓰는 일뿐이고 기록은 읽지 않는다 */
export const RECORD_WHEN_LOCKED: readonly (keyof RecordApi)[] = [
  'state', 'tell', 'fit', 'close', 'cursor', 'make', 'put', 'open', 'get', 'keep', 'keepRaw', 'shut', 'room', 'area'
]

/** 이보다 크면 첨부하지 않고 링크로 넣는다. 맞추기와 백업이 커지지 않게 한다 */
export const LINK_OVER = 20 * 1024 * 1024
/** 쓰는 중인 녹화가 있으면 적어 두는 설정. 켤 때 이것만 보고 되살릴지 정한다 */
export const OPEN_RECORD = 'v5_tool_record_open'
/** 남은 자리가 이보다 적으면 시작하지 않는다 */
export const ROOM_TO_START = 2 * 1024 ** 3
/** 찍는 중에 이보다 적어지면 저장하고 끝낸다 */
export const ROOM_TO_GO_ON = 500 * 1024 ** 2

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null
/** 화면이나 설정에서 온 것을 읽는다. 모르는 값은 base를 쓴다 */
export function recordPlanOf(x: unknown, base: RecordPlan = FIRST_RECORD): RecordPlan {
  let v = x
  if (typeof x === 'string') {
    try {
      v = JSON.parse(x)
    } catch {
      return base
    }
  }
  if (!isRecord(v)) return base
  const flag = (k: 'mic' | 'sound' | 'cursor' | 'app' | 'wait'): boolean => (typeof v[k] === 'boolean' ? v[k] : base[k])
  return {
    what: WHATS.find((w) => w === v['what']) ?? base.what, mic: flag('mic'), sound: flag('sound'), cursor: flag('cursor'),
    app: flag('app'), wait: flag('wait'), box: boxOf(v['box']) ?? base.box
  }
}
const inUnit = (n: unknown): n is number => typeof n === 'number' && n >= 0 && n <= 1
/** 화면에서 온 자리. 어긋나면 null */
export function boxOf(x: unknown): Box | null {
  if (!isRecord(x)) return null
  const { x: left, y: top, w, h } = x
  if (!inUnit(left) || !inUnit(top) || !inUnit(w) || !inUnit(h) || !w || !h) return null
  // 끝까지 끈 자리는 소수점 아래에서 1을 넘을 수 있다
  return { x: left, y: top, w: Math.min(w, 1 - left), h: Math.min(h, 1 - top) }
}
