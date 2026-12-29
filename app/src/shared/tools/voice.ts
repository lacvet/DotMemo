/** 회의 녹음의 타입과 IPC 계약. 녹음은 기록에 딸리고, 본문에는 아무것도 적지 않는다 */
import type { SpeechModel, Hearing, HearOrder } from './speech'
import type { Transcript } from './transcript'
import { lang, sentences, tr } from '../i18n'
import type { VoiceMark } from '../voice-lines'
import type { Place } from './place'

/** opening: 마이크를 여는 중 · ask: 처음 한 번의 안내를 읽는 중 · trouble: 녹음하지 못했다 */
export const VOICE_PHASES = ['opening', 'ask', 'live', 'paused', 'finishing', 'trouble'] as const
export type VoicePhase = (typeof VOICE_PHASES)[number]
export interface Mic {
  id: string
  name: string
}
/** mic: 6초째 소리가 없다 · long: 오래 조용하다. 끝내는 것을 잊었을 수 있다 */
export type Hush = 'mic' | 'long'
/** 녹음하는 창이 알리는 것 */
export interface VoiceTold {
  phase: VoicePhase
  mics: Mic[]
  /** 쓰고 있는 마이크의 id */
  mic: string | null
  /** 스스로 멈추거나 끝난 까닭 */
  why: string | null
}
/** 지금 하고 있는 녹음 */
export interface VoiceLive extends VoiceTold {
  /** 시작한 뒤에 생긴다 */
  id: string | null
  /** 잠긴 동안에는 null */
  entry: Place | null
  /** 표시한 때(ms) */
  flags: number[]
  hush: Hush | null
  /** 지난번에 끝맺지 못한 것을 마무리하는 중이다 */
  rescued: boolean
}
/** 녹음하는 동안 1초에 다섯 번쯤 알린다 */
export interface VoicePulse {
  /** 녹음한 시간(ms). 멈춘 동안은 세지 않는다 */
  now: number
  /** 새로 잰 소리의 크기. 1초에 10개, 0에서 255 */
  levels: number[]
  bytes: number
}
export const LEVELS_PER_SECOND = 10

/** 녹음하는 창이 할 일. 번호가 커진 것만 새로 한다. stay: 오래 조용해도 이어서 녹음한다 */
export type Order = { what: 'begin' | 'pause' | 'resume' | 'stop' | 'stay' } | { what: 'mic'; mic: string }
export interface VoiceDesk {
  live: VoiceLive | null
  /** 잠긴 동안에는 기록의 이름을 보이지 않는다 */
  locked: boolean
  /** 안내를 읽고 시작하겠다고 한 적이 없다 */
  first: boolean
  /** 지난번에 고른 마이크의 이름. id는 앱을 다시 켜면 달라질 수 있다 */
  mic: string
  orders: (Order & { n: number })[]
  /** 끝맺지 못한 녹음 파일. 있으면 새로 녹음하지 않고 이것을 마무리한다 */
  left: string | null
}
export interface OwnVoiceMark extends VoiceMark {
  voice: string
}
/** 화면이 아는 시각의 줄. null이면 화면에서 어느 줄에도 없다 */
export type PlacedMark = Pick<OwnVoiceMark, 'voice' | 'at' | 'kind' | 'line'>

/** 기록에 있는 녹음 하나 */
export interface Voice {
  id: string
  name: string
  startedAt: number
  /** ms */
  duration: number
  bytes: number
  /** 소리 파일이 없으면 null */
  url: string | null
  levels: Uint8Array | null
  /** 소리가 있어야 하는데 파일이 없다(첨부 휴지통, 아직 오지 않음). 지운 것이 아니다 */
  lost?: boolean
  /** 받아쓴 글(.vtt)의 첨부 id. 없으면 null. 소리를 지워도 글이 있으면 녹음은 남는다 */
  transcript: string | null
}
export interface Voices {
  voices: Voice[]
  marks: OwnVoiceMark[]
  /** 시각의 줄 번호를 센 본문을 줄인 수(digest) */
  body: number
}
/** 줄의 시각이 새로 붙었다 */
export type VoicePlaced = Pick<Voices, 'marks' | 'body'> & { entryId: string }
/** 녹음을 끝낸 뒤 알릴 것 */
export interface VoiceKept {
  id: string | null
  entryId: string | null
  duration: number
  /** note: 기록의 첨부로 옮겼다 · media: 기록이 없어졌거나 휴지통에 있어 소리만 남겼다 */
  where: 'note' | 'media'
  /** media에 남긴 파일의 이름 */
  file: string | null
  rescued: boolean
  /** 스스로 끝난 까닭 */
  why: string | null
}
/** 파일로 저장하는 중 */
export interface VoiceSaving {
  voice: string
  /** 0에서 1 */
  ratio: number
}
/** 지우는 것: 소리 / 받아쓴 글 / 둘 다 */
/**
 * 그 기록의 띠에 판을 열라고 맡기는 것. 전체 찾기와 다 됐다는 알림이 sessionStorage의 'sntn:voice-goto'에 적고 같은 이름의 사건을 낸다.
 * 모듈을 함께 쓰지 않는다: 함께 쓰는 조각이 생기면 첫 화면이 읽는 코드가 는다
 */
export interface VoiceGoto {
  entry: string
  /** 녹음이나 그 글의 첨부. 둘 가운데 하나를 안다 */
  voice?: string
  attachment?: string
  /** 갈 자리(ms). 없으면 찾는 칸에 초점을 둔다 */
  at: number | null
}
export type Tossed = 'sound' | 'text' | 'both'
export interface VoiceSaved {
  file: string
  folder: string
}
type Bytes = Uint8Array<ArrayBuffer>

export interface VoiceApi {
  // ── 앱 창 ──
  /** 이 기록에 녹음한다. 처음이면 안내를 보인다. 기록을 적지 않으면 새 회의 기록에 녹음한다 */
  start(entryId?: string): Promise<void>
  /** 본문의 '/' 메뉴. 본문에 넣을 것은 없다 */
  insert(entryId: string): Promise<null>
  /** 오늘 날짜의 새 회의 기록을 만들고 녹음한다 */
  meet(): Promise<void>
  /** 안내를 읽고 시작한다 */
  agree(): Promise<void>
  /** 아직 아무것도 녹음하지 않았을 때 그만둔다 */
  cancel(): Promise<void>
  order(what: Order): Promise<void>
  /** 표시. at이 없으면 지금. 적은 때를 준다. 같은 때에 다른 표시가 있으면 조금 뒤다 */
  flag(at?: number, voice?: string): Promise<number>
  unflag(voice: string, at: number): Promise<void>
  /** 새로 뜬 창이 묻는다. tail: 앞서 잰 소리의 크기 */
  live(): Promise<{ live: VoiceLive; pulse: VoicePulse } | null>
  list(entryId: string): Promise<Voices>
  /** 화면이 아는 줄을 적고, 바로잡은 시각을 돌려받는다. 그사이 본문이 바뀌었으면 null */
  place(entryId: string, body: number, known: PlacedMark[], fresh: PlacedMark[]): Promise<OwnVoiceMark[] | null>
  /** 다른 재생기에서도 열리는 파일로 저장한다. 그만두면 null */
  save(voice: string): Promise<VoiceSaved | null>
  stopSave(): Promise<void>
  /** 소리 파일을 앱의 첨부 휴지통으로 보낸다. 적은 글은 그대로다 */
  /** 첨부 휴지통으로 보낸다. 'both'면 받아쓴 글도 함께, 'text'면 받아쓴 글만 보낸다 */
  toss(voice: string, what?: Tossed): Promise<void>
  untoss(voice: string): Promise<void>
  /** 파일로 저장한 것을 폴더에서 본다. 저장한 적이 없으면 첨부에 있는 소리를 보인다 */
  reveal(voice: string): Promise<void>
  /** 기록이 없어져 남긴 소리를 폴더에서 본다 */
  revealLeft(file: string): Promise<void>
  /** 녹음하는 기록으로 간다 */
  back(): Promise<void>
  /** 앞서 켰을 때 끝맺지 못한 것을 마무리한다 */
  resume(): Promise<void>
  openSettings(): Promise<void>

  // ── 받아쓰기 파일 ──
  model(): Promise<SpeechModel>
  /** 고르게 하고 확인해 둔다. 복사가 끝나면 답한다. 그동안 model()로 얼마나 했는지 본다 */
  pickModel(): Promise<SpeechModel>
  cancelModel(): Promise<void>
  removeModel(): Promise<SpeechModel>
  /** 맡긴 받아쓰기의 지금 */
  hearing(): Promise<Hearing>
  /** voice가 null이면 ‘다시 해 보기’ */
  hear(voice: string | null, order: HearOrder): Promise<void>
  /** 받아쓴 글. 받아쓰는 중이면 지금까지의 것이고, 아니면 녹음 곁의 .vtt다. 없으면 null */
  heard(voice: string): Promise<Transcript | null>
  /** 앞서 켰을 때 맡긴 것이 있으면 잇는다. 켠 뒤 잠시 있다가 앱이 부른다 */
  wake(): Promise<void>

  // ── 받아쓰기의 숨은 창 ──
  /** 읽을 녹음과 처음 낼 자리(16kHz의 번호). 엔진으로 가는 통로를 함께 보낸다 */
  hearJob(): Promise<{ file: number; bytes: number; from: number }>
  hearEnd(detail: string): Promise<void>

  // ── 녹음하는 창 ──
  desk(): Promise<VoiceDesk>
  tell(told: VoiceTold): Promise<void>
  pulse(p: VoicePulse): Promise<void>
  askMic(): Promise<boolean>
  /** 고른 마이크의 이름을 다음에도 쓴다 */
  keepMic(name: string): Promise<void>
  fit(width: number, height: number): Promise<void>
  close(): Promise<void>
  /** 새 녹음 파일. of를 적으면 그것으로 만드는 새 파일이다 */
  make(of?: string): Promise<{ file: number; name: string }>
  put(file: number, at: number, bytes: Bytes): Promise<void>
  open(name: string): Promise<{ file: number; bytes: number }>
  get(file: number, from: number, to: number): Promise<Bytes>
  shut(file: number): Promise<void>
  /** 소리 파일에 넣을 시각과 숫자 */
  tag(raw: string, duration: number): Promise<string | null>
  /** 다 썼다. 이름을 붙이고 기록의 첨부로 옮긴다 */
  keep(file: number, raw: string, duration: number): Promise<void>
  /** 옮겨 적지 못했다. 녹음한 그대로 쓴다. duration: 읽지 못하는 파일이면 0 */
  keepRaw(raw: string, duration: number): Promise<void>
  // 파일로 저장하는 창
  job(): Promise<{ from: number; bytes: number; to: number }>
  jobAt(ratio: number): Promise<void>
  jobDone(error: string | null): Promise<void>
}
export const VOICE_API: { [M in keyof VoiceApi]: true } = {
  start: true, insert: true, meet: true, agree: true, cancel: true, order: true, flag: true, unflag: true, live: true, list: true, place: true, save: true, stopSave: true,
  toss: true, untoss: true, reveal: true, revealLeft: true, back: true, resume: true, openSettings: true, model: true, pickModel: true, cancelModel: true, removeModel: true,
  hearing: true, hear: true, heard: true, wake: true, hearJob: true, hearEnd: true,
  desk: true, tell: true, pulse: true, askMic: true, keepMic: true, fit: true, close: true, make: true, put: true, open: true, get: true, shut: true, tag: true, keep: true,
  keepRaw: true, job: true, jobAt: true, jobDone: true
}
/** 앱이 잠겨도 되는 것. 녹음과 받아쓰기를 이어 가고 마저 쓰는 일뿐이다. 기록의 글은 읽지 않는다 */
export const VOICE_WHEN_LOCKED: readonly (keyof VoiceApi)[] = [
  'desk', 'tell', 'pulse', 'askMic', 'keepMic', 'fit', 'close', 'make', 'put', 'open', 'get', 'shut', 'tag', 'keep', 'keepRaw', 'order', 'flag', 'back',
  'job', 'jobAt', 'jobDone', 'hearJob', 'hearEnd'
]

/** 끝맺지 못한 녹음이 있으면 적어 두는 설정. 켤 때 이것만 보고 되살릴지 정한다 */
export const OPEN_VOICE = 'v5_tool_voice_open'
/** 이어 하기 파일을 두는 곳(이 컴퓨터의 앱 폴더 아래). 여기에 파일이 남아 있으면 켠 뒤에 받아쓰기를 잇는다 */
export const HEAR_JOBS = 'Speech/jobs'
/** 안내를 읽은 컴퓨터인지 */
export const TOLD_VOICE = 'v5_tool_voice_told'
export const VOICE_MIC = 'v5_tool_voice_mic'
/** 남은 자리가 이보다 적으면 시작하지 않는다. 6시간이 90MB이고, 옮길 때 잠시 두 벌이 된다 */
export const VOICE_ROOM_TO_START = 500 * 1024 ** 2
/** 녹음하는 중에 이보다 적어지면 저장하고 끝낸다 */
export const VOICE_ROOM_TO_GO_ON = 250 * 1024 ** 2
/** 첨부는 100MB까지다 */
export const LONGEST = 6 * 3600_000
/** 적은 때보다 이만큼 앞에서 듣는다. 들은 뒤에 적기 때문이다 */
export const LEAD = 5000

/** 녹음 파일의 이름. id의 앞자리를 넣어 어느 폴더에서도 하나뿐이게 한다 */
export function voiceName(id: string, now: Date): string {
  const two = (n: number): string => String(n).padStart(2, '0')
  return `voice_${now.getFullYear()}${two(now.getMonth() + 1)}${two(now.getDate())}_${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}_${id.replace(/-/g, '').slice(0, 8)}.m4a`
}
export const isVoiceName = (name: string): boolean => /^voice_\d{8}_\d{6}_[0-9a-f]{8}(?:[ _(\d).]*)\.m4a$/i.test(name)
/** 이름에 적힌, 녹음을 시작한 때 */
export function voiceTime(name: string): number {
  const [, y, mo, d, h, mi, s] = /^voice_(\d{4})(\d\d)(\d\d)_(\d\d)(\d\d)(\d\d)_/i.exec(name)!.map(Number)
  return new Date(y!, mo! - 1, d!, h!, mi!, s!).getTime()
}
/** 1:02:03 */
export function voiceClock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const two = (n: number): string => String(n).padStart(2, '0')
  const [h, m] = [Math.floor(s / 3600), Math.floor(s / 60) % 60]
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`
}
/** 48분 12초 */
export function voiceLong(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const [h, m, n] = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
  return sentences(h && tr('{h}시간', { h }), m && tr('{m}분', { m }), !(h && m) && n && tr('{n}초', { n })) || tr('{n}초', { n: 0 })
}
/** 48분 12초를. 조사는 한국어에만 붙는다 */
export const voiceThat = (ms: number): string => `${voiceLong(ms)}${lang() !== 'ko' ? '' : voiceLong(ms).endsWith('초') ? '를' : '을'}`
