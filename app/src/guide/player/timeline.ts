/** 시각 하나에 무엇이 보이는지 정한다. 화면을 건드리지 않는 계산만 둔다 */
import type { Carry, Rect, Track } from '../format'
import { ease, PACE } from '../timing'
import { frame, mix, type Point } from '../view'

export interface Look {
  /** 화면을 되살릴 시각 */
  at: number
  scene: number
  cursor: Point
  /** 0이면 숨긴다 */
  shown: number
  /** 누르는 것의 테두리. 끌 때는 잡은 자리에 잠깐만 보인다 */
  ring: Rect | null
  /** 단추를 누르고 있는지 */
  down: boolean
  view: Rect
  key: string | null
  carry: Carry | null
  caret: Rect | null
  /** 컴퓨터가 둘 나오는 장에서 지금 보이는 컴퓨터 */
  name: string | null
}

/** at이 t를 넘지 않는 마지막 것의 번호. 없으면 -1 */
export function lastAt(list: readonly (readonly [at: number, ...rest: unknown[]])[], t: number): number {
  let lo = 0
  let hi = list.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (list[mid]![0] <= t) lo = mid + 1
    else hi = mid
  }
  return lo - 1
}
export function sceneAt(track: Track, t: number): number {
  let i = track.scenes.length - 1
  while (i > 0 && track.scenes[i]!.at > t) i--
  return i
}

function cursorAt(track: Track, t: number): Point {
  const i = lastAt(track.moves, t)
  const m = track.moves[Math.max(0, i)]!
  const from = track.moves[i - 1]
  if (!from || !m[1]) return [m[2], m[3]]
  const k = ease((t - m[0]) / m[1])
  return [from[2] + (m[2] - from[2]) * k, from[3] + (m[3] - from[3]) * k]
}
function viewAt(track: Track, t: number): Rect {
  const i = lastAt(track.views, t)
  const v = track.views[i]
  const to = frame(v?.[2] ?? null, track.size)
  if (!v || t >= v[0] + v[1]) return to
  return mix(frame(track.views[i - 1]?.[2] ?? null, track.size), to, ease((t - v[0]) / v[1]))
}
/** 누르기 전에 이만큼 먼저 테두리를 보인다 */
export const HINT = 380
const AFTER = 260

export function lookAt(track: Track, t: number): Look {
  const press = track.presses.findLast((p) => p[0] - HINT <= t && t < p[1] + AFTER)
  const typing = track.typing[lastAt(track.typing, t)]
  const key = track.keys[lastAt(track.keys, t)]
  return {
    at: t,
    scene: sceneAt(track, t),
    cursor: cursorAt(track, t),
    // 글자를 치는 동안과 그 뒤 다시 움직일 때까지는 커서가 글을 가리지 않는다
    shown: typing && !track.moves.some((m) => m[0] >= typing[1] && m[0] <= t) ? 0 : 1,
    ring: press && t < press[0] + PACE.hold + AFTER ? press[2] : null,
    down: !!press && t >= press[0] && t <= press[1],
    view: viewAt(track, t),
    key: key && t < key[1] ? key[2] : null,
    carry: track.carries.findLast((c) => c.at <= t && t < c.until) ?? null,
    caret: track.carets[lastAt(track.carets, t)]?.[1] ?? null,
    name: track.names[lastAt(track.names, t)]?.[1] ?? null
  }
}

/** 움직임을 줄였을 때 한 장씩 보여 줄 때. 누르기 바로 전과 장면의 끝이다 */
export function stopsOf(track: Track): number[] {
  const ends = track.scenes.map((_, i) => (track.scenes[i + 1]?.at ?? track.length) - 1)
  const out = [...track.presses.map((p) => p[0] - 1), ...ends].sort((a, b) => a - b)
  return out.filter((t, i) => i === out.length - 1 || out[i + 1]! - t > 250)
}
/** t에 보여 줄 한 장 */
export const stopAt = (stops: readonly number[], t: number): number => stops.find((s) => s >= t) ?? stops.at(-1)!

/** 자막의 표기를 나눈다: ‘이름’, [[키]], `글자` */
export type Piece = { kind: 'text' | 'name' | 'key' | 'code'; text: string }
export function pieces(say: string): Piece[] {
  return say.split(/(‘[^’]+’|\[\[[^\]]+\]\]|`[^`]+`)/).filter(Boolean).map((p): Piece => {
    if (p.startsWith('‘')) return { kind: 'name', text: p.slice(1, -1) }
    if (p.startsWith('[[')) return { kind: 'key', text: p.slice(2, -2) }
    if (p.startsWith('`')) return { kind: 'code', text: p.slice(1, -1) }
    return { kind: 'text', text: p }
  })
}
export const clock = (ms: number): string => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`
