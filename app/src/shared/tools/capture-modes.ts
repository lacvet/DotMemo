/**
 * 찍는 방식의 표. 글과 이름만 둔다. 방식을 더할 때는 여기에 한 줄을 적고 두 곳에 파일을 하나씩 만든다.
 *   main/tools/capture/modes/<id>.ts                       고른 것을 그림 한 장으로 바꾼다
 *   renderer/…/tools/capture/cover/modes/<id>.ts           고르는 방법
 */
import { tr, trLater } from '../i18n'
export interface Area {
  x: number
  y: number
  w: number
  h: number
}
export interface Point {
  x: number
  y: number
}
/** 팔레트에서 고르는 방식. 차례가 곧 숫자 키다 */
export const MODES = [
  { id: 'region', name: trLater('영역'), note: trLater('끌어서 고릅니다') },
  { id: 'window', name: trLater('창'), note: trLater('목록에서 창을 고릅니다') },
  { id: 'screen', name: trLater('전체'), note: trLater('모니터 하나를 찍습니다') },
  { id: 'scroll', name: trLater('스크롤'), note: trLater('내리면서 길게 이어 붙입니다') },
  { id: 'free', name: trLater('자유형'), note: trLater('손으로 그린 모양대로 찍습니다') }
] as const
export type ModeId = (typeof MODES)[number]['id']
export const isMode = (x: unknown): x is ModeId => MODES.some((m) => m.id === x)

/** 덮는 창에서 고른 것. 자리는 모두 그 모니터 그림의 점이다 */
export type Choice =
  | { mode: 'region'; area: Area }
  | { mode: 'free'; points: Point[] }
  /** 고른 모니터 하나 */
  | { mode: 'screen' }
  /** 모든 모니터를 한 장으로 */
  | { mode: 'all' }
  /** 지난번에 찍은 자리 */
  | { mode: 'last' }
  | { mode: 'window'; id: string }
  /** 덮은 창을 닫고, 이 자리를 내리는 동안 계속 읽는다 */
  | { mode: 'scroll'; area: Area }
  /** 덮은 창을 닫고 이만큼 뒤에 다시 얼린다 */
  | { mode: 'delay'; seconds: Seconds }

/**
 * 시작하는 방법. palette는 지난번에 쓴 방식으로 팔레트를 연다. 방식의 이름이면 그 방식을 골라 둔다.
 * now-로 시작하는 것은 고르지 않고 바로 찍는다
 */
export type Begin = 'palette' | ModeId | 'delay' | 'now-screen' | 'now-last'

/** 고르는 상자. free는 마음대로, size는 정한 크기를 옮겨 놓기, ratio는 비율을 지키며 끌기 */
export type Frame = { type: 'free' } | { type: 'size' | 'ratio'; w: number; h: number }
export const SIZES: readonly (readonly [number, number])[] = [[1920, 1080], [1280, 720], [800, 600]]
export const RATIOS: readonly (readonly [number, number])[] = [[16, 9], [4, 3], [1, 1]]
export const SECONDS = [3, 5, 10] as const
export type Seconds = (typeof SECONDS)[number]

export interface LastPlace {
  /** 모니터의 이름과 크기. 달라졌으면 쓰지 않는다 */
  monitor: string
  width: number
  height: number
  area: Area
}
/** 다음에 열 때도 그대로인 것. 설정 하나에 함께 적는다 */
export interface Plan {
  mode: ModeId
  frame: Frame
  cursor: boolean
  /** DotMemo의 창을 숨기지 않고 함께 찍는다 */
  app: boolean
  seconds: Seconds
  /** 팔레트의 가운데. 화면의 크기에 견준 자리(0~1). null이면 아래 가운데 */
  bar: Point | null
  last: LastPlace | null
}
export const FIRST_PLAN: Plan = { mode: 'region', frame: { type: 'free' }, cursor: false, app: false, seconds: 3, bar: null, last: null }

const isNumber = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
const within = (x: unknown, max: number): x is number => isNumber(x) && x >= 1 && x <= max
/** 가장 큰 크기. 이보다 큰 모니터는 없다 */
export const MAX_SIDE = 20_000
export function frameOf(x: unknown): Frame {
  const f = x as Partial<{ type: unknown; w: unknown; h: unknown }> | null
  if ((f?.type === 'size' || f?.type === 'ratio') && within(f.w, MAX_SIDE) && within(f.h, MAX_SIDE)) return { type: f.type, w: Math.round(f.w), h: Math.round(f.h) }
  return { type: 'free' }
}
function areaFrom(x: unknown): Area | null {
  const a = x as Partial<Area> | null
  return a && [a.x, a.y, a.w, a.h].every(isNumber) && a.w! >= 1 && a.h! >= 1 && a.x! >= 0 && a.y! >= 0 ? { x: a.x!, y: a.y!, w: a.w!, h: a.h! } : null
}
/** 설정에 적힌 글이나 화면이 보낸 것에서 아는 것만 받는다. 모르는 것은 base의 값을 쓴다 */
export function planOf(x: unknown, base: Plan = FIRST_PLAN): Plan {
  let p: Record<string, unknown>
  try {
    p = (typeof x === 'string' ? JSON.parse(x || '{}') : x) ?? {}
  } catch {
    return base
  }
  const bar = p['bar'] as Partial<Point> | null | undefined
  const last = p['last'] as Partial<LastPlace> | null | undefined
  const area = areaFrom(last?.area)
  return {
    mode: isMode(p['mode']) ? p['mode'] : base.mode,
    frame: 'frame' in p ? frameOf(p['frame']) : base.frame,
    cursor: typeof p['cursor'] === 'boolean' ? p['cursor'] : base.cursor,
    app: typeof p['app'] === 'boolean' ? p['app'] : base.app,
    seconds: SECONDS.find((s) => s === p['seconds']) ?? base.seconds,
    bar: 'bar' in p ? (bar && isNumber(bar.x) && isNumber(bar.y) ? { x: Math.min(1, Math.max(0, bar.x)), y: Math.min(1, Math.max(0, bar.y)) } : null) : base.bar,
    last: 'last' in p
      ? (area && typeof last?.monitor === 'string' && isNumber(last.width) && isNumber(last.height)
        ? { monitor: last.monitor, width: last.width, height: last.height, area }
        : null)
      : base.last
  }
}

const pointFrom = (x: unknown): Point | null => {
  const p = x as Partial<Point> | null
  return p && isNumber(p.x) && isNumber(p.y) ? { x: p.x, y: p.y } : null
}
/** 이보다 많은 점은 받지 않는다. 오래 멈추지 않게 한다 */
const MAX_POINTS = 20_000
/** 방식마다 화면이 보낸 것을 확인한다 */
const CHOICES: { [K in Choice['mode']]: (x: Record<string, unknown>) => Extract<Choice, { mode: K }> | null } = {
  region: (x) => {
    const area = areaFrom(x['area'])
    return area && { mode: 'region', area }
  },
  free: (x) => {
    const list = Array.isArray(x['points']) && x['points'].length <= MAX_POINTS ? x['points'].map(pointFrom) : []
    return list.length > 2 && list.every((p) => p !== null) ? { mode: 'free', points: list } : null
  },
  screen: () => ({ mode: 'screen' }),
  all: () => ({ mode: 'all' }),
  last: () => ({ mode: 'last' }),
  window: (x) => (typeof x['id'] === 'string' ? { mode: 'window', id: x['id'] } : null),
  scroll: (x) => {
    const area = areaFrom(x['area'])
    return area && { mode: 'scroll', area }
  },
  delay: (x) => {
    const seconds = SECONDS.find((n) => n === x['seconds'])
    return seconds ? { mode: 'delay', seconds } : null
  }
}
export function choiceOf(x: unknown): Choice {
  const c = x as Record<string, unknown> | null
  const read = c && typeof c['mode'] === 'string' && Object.hasOwn(CHOICES, c['mode']) ? CHOICES[c['mode'] as Choice['mode']] : null
  const choice = read?.(c!)
  if (!choice) throw new Error(tr('고른 곳을 알 수 없습니다. 다시 고르세요.'))
  return choice
}
