/** 옮기고 키우고 돌린 자리. 작업자와 화면이 같은 계산을 쓴다 */
import type { Box, Point } from '../common/annotate/model'

export interface Pose {
  /** 가운데 */
  x: number
  y: number
  /** 음수면 뒤집혔다 */
  w: number
  h: number
  /** 시계 방향 각도 */
  turn: number
}
/** DOMMatrix와 같은 차례 */
export type Matrix = readonly [a: number, b: number, c: number, d: number, e: number, f: number]
export const poseOf = (b: Box, turn = 0): Pose => ({ x: b.x + b.w / 2, y: b.y + b.h / 2, w: b.w, h: b.h, turn })

/** 90도의 배수에서는 딱 떨어지게 한다. 점이 흐려지지 않는다 */
function angleOf(turn: number): { cos: number; sin: number } {
  const quarter = ((turn / 90) % 4 + 4) % 4
  if (Number.isInteger(quarter)) return { cos: [1, 0, -1, 0][quarter]!, sin: [0, 1, 0, -1][quarter]! }
  const r = (turn * Math.PI) / 180
  return { cos: Math.cos(r), sin: Math.sin(r) }
}
/** 원래 네모(box)의 점을 옮긴 자리로 보낸다 */
export function matrixOf(box: Box, p: Pose): Matrix {
  const { cos, sin } = angleOf(p.turn)
  const [sx, sy] = [p.w / box.w, p.h / box.h]
  const [cx, cy] = [box.x + box.w / 2, box.y + box.h / 2]
  const m = [cos * sx, sin * sx, -sin * sy, cos * sy] as const
  return [...m, p.x - m[0] * cx - m[2] * cy, p.y - m[1] * cx - m[3] * cy]
}
export const apply = (m: Matrix, x: number, y: number): Point => ({ x: m[0] * x + m[2] * y + m[4], y: m[1] * x + m[3] * y + m[5] })
/** 가운데에서 가로로 u, 세로로 v만큼 간 자리. -0.5에서 0.5까지가 네모의 끝이다 */
export function spotOf(p: Pose, u: number, v: number): Point {
  const { cos, sin } = angleOf(p.turn)
  const [x, y] = [u * p.w, v * p.h]
  return { x: p.x + cos * x - sin * y, y: p.y + sin * x + cos * y }
}
export const cornersOf = (p: Pose): Point[] => [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([u, v]) => spotOf(p, u!, v!))
export function reachOf(p: Pose): Box {
  const c = cornersOf(p)
  const [xs, ys] = [c.map((q) => q.x), c.map((q) => q.y)]
  const [x, y] = [Math.min(...xs), Math.min(...ys)]
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }
}
/** 크기도 각도도 그대로 점 단위로만 옮겼으면 그 거리. 이때는 점을 그대로 옮긴다 */
export function slideOf(box: Box, p: Pose): Point | null {
  const [dx, dy] = [p.x - box.x - box.w / 2, p.y - box.y - box.h / 2]
  const whole = Math.abs(dx - Math.round(dx)) < 1e-6 && Math.abs(dy - Math.round(dy)) < 1e-6
  return whole && p.turn % 360 === 0 && p.w === box.w && p.h === box.h ? { x: Math.round(dx), y: Math.round(dy) } : null
}

// ── 손잡이 ──
/** 네모의 끝을 가리킨다. (1, 1)은 오른쪽 아래, (0, -1)은 위 가운데 */
export type Grip = readonly [u: -1 | 0 | 1, v: -1 | 0 | 1]
export const GRIPS: readonly Grip[] = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]]
/**
 * 손잡이를 (dx, dy)만큼 끌었을 때의 자리. 반대쪽 끝은 움직이지 않는다.
 * even이면 가로와 세로의 비율을 지키고, middle이면 가운데를 두고 양쪽으로 커진다
 */
export function pulled(p: Pose, [u, v]: Grip, dx: number, dy: number, even: boolean, middle: boolean): Pose {
  const { cos, sin } = angleOf(p.turn)
  const twice = middle ? 2 : 1
  // 돌아간 네모의 가로와 세로로 바꾼다
  let w = p.w + (cos * dx + sin * dy) * u * twice
  let h = p.h + (-sin * dx + cos * dy) * v * twice
  if (even) {
    const by = u && v ? Math.max(Math.abs(w / p.w), Math.abs(h / p.h)) : Math.abs(u ? w / p.w : h / p.h)
    w = p.w * by * (u && w / p.w < 0 ? -1 : 1)
    h = p.h * by * (v && h / p.h < 0 ? -1 : 1)
  }
  if (Math.abs(w) < 1) w = p.w < 0 ? -1 : 1
  if (Math.abs(h) < 1) h = p.h < 0 ? -1 : 1
  if (middle) return { ...p, w, h }
  const [gx, gy] = [((w - p.w) * u) / 2, ((h - p.h) * v) / 2]
  return { ...p, w, h, x: p.x + cos * gx - sin * gy, y: p.y + sin * gx + cos * gy }
}
/** 가운데에서 본 두 점 사이의 각도만큼 돌린다. step이면 15도씩 */
export function turned(p: Pose, from: Point, to: Point, step: boolean): Pose {
  const at = (q: Point): number => (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI
  const turn = p.turn + at(to) - at(from)
  const near = step ? Math.round(turn / 15) * 15 : Math.round(turn * 10) / 10
  return { ...p, turn: ((near % 360) + 540) % 360 - 180 }
}
