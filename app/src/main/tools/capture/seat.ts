/** 스크롤하는 동안 작은 창이 앉을 자리. 읽는 자리와 겹치면 그림에 찍히므로 반드시 바깥이어야 한다 */
import type { Rectangle } from 'electron'
import type { Area } from '../../../shared/tools/capture-modes'
import type { Monitor } from './adapter'

/** 고른 자리와 띄우는 만큼 */
const GAP = 16
/** 옆에 앉으면 세로로 길게, 위아래에 앉으면 가로로 길게 둔다 */
const TALL = { width: 320, height: 560, least: 240 }
const WIDE = { width: 640, height: 220, least: 148 }

/** 그림의 점 → 운영체제의 좌표 */
export function onScreen(a: Area, m: Monitor): Rectangle {
  const kx = m.bounds.width / m.width
  const ky = m.bounds.height / m.height
  return { x: m.bounds.x + a.x * kx, y: m.bounds.y + a.y * ky, width: a.w * kx, height: a.h * ky }
}
const clamp = (n: number, low: number, high: number): number => Math.max(low, Math.min(n, high))

/** 둘 곳이 없으면 null */
export function seat(area: Area, here: Monitor, monitors: readonly Monitor[]): Rectangle | null {
  const a = onScreen(area, here)
  const w = here.workArea
  const right = w.x + w.width
  const bottom = w.y + w.height
  const round = (r: Rectangle): Rectangle => ({ x: Math.round(r.x), y: Math.round(r.y), width: Math.floor(r.width), height: Math.floor(r.height) })
  const tall = (room: number, at: (width: number) => number): Rectangle | null => {
    if (room < TALL.least) return null
    const width = Math.min(TALL.width, room)
    const height = Math.min(TALL.height, w.height - GAP * 2)
    return round({ x: at(width), y: clamp(a.y, w.y + GAP, bottom - GAP - height), width, height })
  }
  const wide = (room: number, at: (height: number) => number): Rectangle | null => {
    if (room < WIDE.least) return null
    const height = Math.min(WIDE.height, room)
    const width = Math.min(WIDE.width, w.width - GAP * 2)
    return round({ x: clamp(a.x, w.x + GAP, right - GAP - width), y: at(height), width, height })
  }
  // 작업 표시줄 위를 골랐어도 창은 표시줄을 가리지 않는다
  const free = {
    left: Math.min(a.x, right) - GAP, right: Math.max(a.x + a.width, w.x) + GAP,
    top: Math.min(a.y, bottom) - GAP, bottom: Math.max(a.y + a.height, w.y) + GAP
  }
  const beside = tall(right - GAP - free.right, () => free.right)
    ?? tall(free.left - w.x - GAP, (width) => free.left - width)
    ?? wide(bottom - GAP - free.bottom, () => free.bottom)
    ?? wide(free.top - w.y - GAP, (height) => free.top - height)
  if (beside) return beside
  const other = monitors.find((m) => m.id !== here.id)?.workArea
  if (!other) return null
  const [width, height] = [Math.min(TALL.width, other.width - GAP * 2), Math.min(TALL.height, other.height - GAP * 2)]
  return { x: other.x + other.width - GAP - width, y: other.y + GAP, width, height }
}
