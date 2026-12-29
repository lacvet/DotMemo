/** 절차 기록의 타입과 IPC 계약. 누를 때마다 화면을 한 장씩 찍고, 다듬어서 단계 번호가 든 기록으로 만든다 */
import type { ToolFrom } from './alone'
import type { Place } from './place'
import type { RawPicture } from './raw'

/** 자를 자리. 찍은 그림의 점 */
export interface StepBox {
  x: number
  y: number
  w: number
  h: number
}
/** 찍은 그림. 파일은 한 번 쓰면 고치지 않는다 */
export interface Shot {
  id: string
  width: number
  height: number
  /** 화면 배율. 보이는 곳과 표시의 크기를 맞춘다 */
  scale: number
  /** 누른 자리. 막대 위에서 찍었으면 없다 */
  at: { x: number; y: number } | null
}
/** all: 화면 전체 · wide: 누른 곳 둘레 · near: 더 가까이 · own: 직접 정한 자리 */
export const VIEWS = ['all', 'wide', 'near', 'own'] as const
export type StepView = (typeof VIEWS)[number]
/** ring: 누른 자리의 고리만 · own: 직접 단 주석. 주석은 따로 적은 파일(<단계>.marks)에 있다 */
export type StepMarks = 'ring' | 'own'
export interface Step {
  id: string
  text: string
  /** 글만 있는 단계는 null */
  shot: Shot | null
  view: StepView
  /** view가 own일 때만 쓴다 */
  crop: StepBox | null
  marks: StepMarks
}
export interface StepDoc {
  v: 1
  id: string
  title: string
  /** 시작한 때 */
  made: string
  /** 기록에서 시작했으면 그 기록. 끝낼 때 첫 단추가 된다 */
  from: string | null
  steps: Step[]
}
export const MOST_STEPS = 200
export const MOST_TITLE = 200
export const MOST_TEXT = 4000

// ── 보이는 곳 ──
/** 배율을 나눈 크기. 문서의 폭에서 화면의 글자가 읽히는 만큼이다 */
const REACH: Record<'wide' | 'near', { w: number; h: number }> = { wide: { w: 1200, h: 750 }, near: { w: 640, h: 400 } }
const clamp = (n: number, low: number, high: number): number => Math.max(low, Math.min(n, Math.max(low, high)))
/** 이 단계에서 보일 자리. null이면 전체다 */
export function viewBox({ shot, view, crop }: Pick<Step, 'shot' | 'view' | 'crop'>): StepBox | null {
  if (!shot || view === 'all') return null
  if (view === 'own') return crop
  const at = shot.at ?? { x: shot.width / 2, y: shot.height / 2 }
  const w = Math.min(shot.width, Math.round(REACH[view].w * shot.scale))
  const h = Math.min(shot.height, Math.round(REACH[view].h * shot.scale))
  if (w === shot.width && h === shot.height) return null
  return { x: Math.round(clamp(at.x - w / 2, 0, shot.width - w)), y: Math.round(clamp(at.y - h / 2, 0, shot.height - h)), w, h }
}
export const firstView = (shot: Pick<Shot, 'at'>): StepView => (shot.at ? 'wide' : 'all')

// ── 읽기 ──
const ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
export const isStepId = (x: unknown): x is string => typeof x === 'string' && ID.test(x)
const size = (x: unknown): number | null => (Number.isInteger(x) && (x as number) > 0 && (x as number) <= 100_000 ? (x as number) : null)
const obj = (x: unknown): Record<string, unknown> | null => (typeof x === 'object' && x !== null && !Array.isArray(x) ? (x as Record<string, unknown>) : null)
const num = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) ? x : null)

function shotOf(x: unknown): Shot | null {
  const o = obj(x)
  const [width, height, scale] = [size(o?.['width']), size(o?.['height']), num(o?.['scale'])]
  if (!o || !isStepId(o['id']) || !width || !height || !scale || scale < 0.25 || scale > 16) return null
  const at = obj(o['at'])
  const [ax, ay] = [num(at?.['x']), num(at?.['y'])]
  return { id: o['id'], width, height, scale, at: ax !== null && ay !== null ? { x: clamp(ax, 0, width), y: clamp(ay, 0, height) } : null }
}
function cropOf(x: unknown, shot: Shot): StepBox | null {
  const o = obj(x)
  const [bx, by, w, h] = [num(o?.['x']), num(o?.['y']), size(o?.['w']), size(o?.['h'])]
  return bx !== null && by !== null && w && h && bx >= 0 && by >= 0 && bx + w <= shot.width && by + h <= shot.height ? { x: bx, y: by, w, h } : null
}
function stepOf(x: unknown): Step | null {
  const o = obj(x)
  if (!o || !isStepId(o['id'])) return null
  const shot = shotOf(o['shot'])
  // 그림이 있다고 적혔는데 읽지 못하면 이 단계는 믿을 수 없다
  if (o['shot'] && !shot) return null
  const crop = shot && cropOf(o['crop'], shot)
  const view = VIEWS.find((v) => v === o['view']) ?? 'all'
  return {
    id: o['id'], text: String(o['text'] ?? '').slice(0, MOST_TEXT), shot, crop, view: view === 'own' && !crop ? 'all' : view,
    marks: o['marks'] === 'own' && shot ? 'own' : 'ring'
  }
}
/** 파일이나 화면에서 온 초안. 하나라도 모르는 것이 있으면 null이다. 일부만 읽고 다시 적으면 나머지를 잃는다 */
export function stepDocOf(x: unknown): StepDoc | null {
  const o = obj(x)
  if (!o || o['v'] !== 1 || !isStepId(o['id']) || typeof o['title'] !== 'string' || Number.isNaN(Date.parse(String(o['made']))) || !Array.isArray(o['steps'])) return null
  const steps = o['steps'].map(stepOf)
  if (steps.length > MOST_STEPS || steps.includes(null) || new Set(steps.map((s) => s!.id)).size !== steps.length) return null
  return { v: 1, id: o['id'], title: o['title'].slice(0, MOST_TITLE), made: String(o['made']), from: typeof o['from'] === 'string' ? o['from'] : null, steps: steps as Step[] }
}

// ── 막대 ──
/** live: 찍는 키를 듣는다 · left: 앞서 끝내지 못한 것이 있다 · denied: 맥이 화면을 읽지 못하게 한다 */
export type StepsPhase = 'live' | 'paused' | 'left' | 'denied'
export interface StepsState {
  phase: StepsPhase
  /** 기록하는 초안 */
  id: string | null
  /** 디스크에 적은 단계의 수 */
  count: number
  /** 읽었거나 적는 중인 장수 */
  pending: number
  /** 너무 빨라 찍지 못한 수 */
  missed: number
  /** 방금 찍은 단계의 그림. 작은 그림을 읽는 이름 */
  last: string | null
  /** 찍는 키와, 듣지 못하는 까닭 */
  keys: string
  broken: string | null
  /** 몇 초 뒤 찍기를 세는 중이면 남은 초 */
  wait: number
  /** 마지막으로 찍지 못한 까닭 */
  why: string | null
  /** 다듬다가 한 단계만 다시 찍으러 왔으면 그 번호 */
  only: number | null
  /** 막대가 찍은 그림에 들지 않는 운영체제인지 */
  unseen: boolean
  /** 앞서 끝내지 못한 것 */
  left: StepsLeft | null
  /** 최근 작업에서 켰거나 다듬다가 왔다. 막대에 끝내는 말이 달라진다 */
  more: boolean
  /** 방금 찍은 그림이 거의 다 검다. 캡처를 막은 앱일 수 있다 */
  black: boolean
}
/** 끝내지 않은 절차. 목록에 보인다 */
export interface StepsLeft {
  id: string
  title: string
  made: string
  /** 마지막으로 고친 때 */
  at: string
  count: number
  /** 그 가운데 그림이 있는 수 */
  pictures: number
  /** 디스크에서 쓰는 크기 */
  bytes: number
  /** 첫 그림. 작은 그림을 읽는 이름 */
  first: string | null
  /** 파일이 깨져 이어서 할 수 없다 */
  broken: boolean
}
/** 막대의 화면이 PNG로 만들 그림 */
export interface RawShot {
  id: string
  picture: RawPicture
}

// ── 다듬기 창 ──
export interface StepsInbox {
  /** 창을 닫으려고 한다 */
  closing: boolean
  /** 앱을 끝내거나 잠그려고 한다. 다 적고 finished를 부른다 */
  quitting: boolean
  /** 새로 열 것, 또는 더 찍고 돌아온 것. 없으면 그대로 둔다 */
  doc: StepDoc | null
  /** 기록에서 시작했으면 그 기록 */
  from: Place | null
}
/** 기록에 적을 단계 하나. picture: 앞서 넘긴 그림의 번호 */
export interface MadeStep {
  text: string
  picture: number | null
}
export interface MakeSteps {
  title: string
  /** 비우면 새 기록 */
  to: string | null
  steps: MadeStep[]
}
export interface StepsApi {
  start(from?: ToolFrom): Promise<void>
  /** 이 기록의 끝에 붙일 절차를 시작한다 */
  here(entryId?: string): Promise<void>
  /** 본문의 '/' 메뉴. 끝낼 때 붙이므로 바로 돌아온다 */
  insert(entryId: string): Promise<null>
  /** 앞서 켰을 때 끝내지 못한 것이 있으면 막대를 보인다 */
  resume(): Promise<boolean>

  // ── 목록 ──
  list(): Promise<StepsLeft[]>
  open(id: string): Promise<void>
  toss(id: string): Promise<void>
  /** 작은 그림. 막대와 다듬기 창도 쓴다 */
  small(id: string, shot: string): Promise<Uint8Array<ArrayBuffer> | null>

  // ── 막대 ──
  state(): Promise<StepsState>
  fit(width: number, height: number): Promise<void>
  /** 아직 PNG로 만들지 않은 그림. 없으면 null */
  raw(): Promise<RawShot | null>
  /** 만든 PNG를 적는다. 이때부터 한 단계로 센다 */
  /** black: 거의 다 검게 찍혔다 */
  put(id: string, png: Uint8Array<ArrayBuffer>, small: Uint8Array<ArrayBuffer>, black: boolean): Promise<void>
  /** 그림으로 만들지 못했다 */
  lost(id: string, why: string): Promise<void>
  /** 지금 찍는다. seconds: 이만큼 센 뒤 */
  shoot(seconds: number): Promise<void>
  pause(): Promise<void>
  goOn(): Promise<void>
  /** 방금 찍은 것을 뺀다 */
  undo(): Promise<void>
  /** 몇 초 뒤 찍기를 그만둔다 */
  unshoot(): Promise<void>
  /** 새 찍는 키를 듣는 동안 지금 키를 놓는다 */
  hush(on: boolean): Promise<void>
  finish(): Promise<void>
  /** 끝내지 못한 것을 두고 새로 시작한다 */
  fresh(): Promise<void>
  /** 다시 찍지 않고 다듬기로 돌아가거나, 막대를 닫는다. 찍은 것은 남는다 */
  leave(): Promise<void>
  askScreen(): Promise<boolean>
  openSettings(): Promise<void>
  /** 찍는 키를 바꾼다. 쓸 수 없으면 까닭을 던진다 */
  setKeys(keys: string): Promise<void>

  // ── 누른 자리의 고리 ──
  ring(): Promise<{ n: number; kind: 'shot' | 'missed' } | null>

  // ── 다듬기 창 ──
  inbox(): Promise<StepsInbox>
  picture(shot: string): Promise<Uint8Array<ArrayBuffer>>
  marks(step: string): Promise<Uint8Array<ArrayBuffer> | null>
  /** 바뀐 주석을 먼저 적고 초안을 적는다 */
  save(doc: StepDoc, marks: Record<string, Uint8Array<ArrayBuffer>>): Promise<void>
  finished(why?: string | null): Promise<void>
  /** 이어서 더 찍는다. step: 이 단계만 다시 찍는다 */
  more(step?: string): Promise<void>
  places(query: string): Promise<Place[]>
  /** 기록에 넣을 그림 하나를 넘긴다 */
  made(n: number, png: Uint8Array<ArrayBuffer>, layers: Uint8Array<ArrayBuffer> | null): Promise<void>
  /** 넘긴 그림을 치운다. 만들기를 그만두었다 */
  unmake(): Promise<void>
  /** 기록에 적는다. 다 적으면 초안을 지우고 그 기록을 연다 */
  make(x: MakeSteps): Promise<Place>
  /** 초안을 버리고 창을 닫는다 */
  drop(): Promise<void>
  frame(color: string, symbol: string): Promise<void>
  reveal(): Promise<void>
  close(): Promise<void>
}
export const STEPS_API: { [K in keyof StepsApi]: true } = {
  start: true, here: true, insert: true, resume: true, list: true, open: true, toss: true, small: true,
  state: true, fit: true, raw: true, put: true, lost: true, shoot: true, pause: true, goOn: true, undo: true, unshoot: true, hush: true, finish: true, fresh: true, leave: true,
  askScreen: true, openSettings: true, setKeys: true, ring: true,
  inbox: true, picture: true, marks: true, save: true, finished: true, more: true, places: true, made: true, unmake: true, make: true,
  drop: true, frame: true, reveal: true, close: true
}
/** 앱이 잠겨도 되는 것. 찍어 둔 그림을 마저 적는 일뿐이다. 새로 찍지 않고 적어 둔 것을 읽어 주지도 않는다 */
export const STEPS_WHEN_LOCKED: readonly (keyof StepsApi)[] = ['raw', 'put', 'lost', 'fit', 'finished']

/** 끝내지 못한 절차가 있으면 그 번호를 적어 둔다. 켤 때 이것만 보고 이어서 할지 묻는다 */
export const OPEN_STEPS = 'v5_tool_steps_open'
/** 찍는 키 */
export const SHOT_KEY = 'v5_tool_steps_shot'
