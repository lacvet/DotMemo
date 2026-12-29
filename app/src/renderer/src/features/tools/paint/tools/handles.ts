/** 크기와 각도를 바꾸는 손잡이. 화면에 그리고, 어느 것을 잡았는지 찾는다 */
import type { Point } from '../../common/annotate/model'
import { cornersOf, type Grip, GRIPS, type Pose, spotOf } from '../pose'
import type { Viewport } from '../view/viewport'

const REACH = 11
const ARM = 26
export type Hold = { type: 'grip'; grip: Grip } | { type: 'turn' }
const toScreen = (p: Point, v: Viewport): Point => ({ x: p.x * v.z + v.x, y: p.y * v.z + v.y })
/** 돌리는 손잡이. 위쪽 가운데에서 바깥으로 나온다 */
function turnSpot(p: Pose, v: Viewport): Point {
  const up = toScreen(spotOf(p, 0, -0.5), v)
  const mid = toScreen(p, v)
  const far = Math.hypot(up.x - mid.x, up.y - mid.y) || 1
  const a = (p.turn * Math.PI) / 180
  // 높이가 아주 작으면 방향을 각도에서 얻는다
  const [dx, dy] = far < 1 ? [Math.sin(a), -Math.cos(a)] : [(up.x - mid.x) / far, (up.y - mid.y) / far]
  return { x: up.x + dx * ARM, y: up.y + dy * ARM }
}
/** 비율을 지키는 것은 모서리만 잡을 수 있다 */
const gripsOf = (even: boolean): readonly Grip[] => (even ? GRIPS.filter(([u, w]) => u && w) : GRIPS)
export function holdAt(p: Pose, even: boolean, v: Viewport, sx: number, sy: number, turns = true): Hold | null {
  const near = (q: Point): boolean => Math.hypot(q.x - sx, q.y - sy) <= REACH
  if (turns && near(turnSpot(p, v))) return { type: 'turn' }
  const grip = gripsOf(even).find(([u, w]) => near(toScreen(spotOf(p, u / 2, w / 2), v)))
  return grip ? { type: 'grip', grip } : null
}
const ARROWS = ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'] as const
export function cursorOf(h: Hold | null, p: Pose): string | undefined {
  if (!h) return undefined
  if (h.type === 'turn') return 'grab'
  const [u, w] = h.grip
  const angle = (Math.atan2(w * Math.sign(p.h), u * Math.sign(p.w)) * 180) / Math.PI + p.turn
  return ARROWS[((Math.round(angle / 45) % 4) + 4) % 4]
}
export function drawHandles(g: CanvasRenderingContext2D, v: Viewport, p: Pose, even: boolean, turns = true): void {
  const c = cornersOf(p).map((q) => toScreen(q, v))
  const line = (width: number, color: string): void => {
    g.strokeStyle = color
    g.lineWidth = width
    g.beginPath()
    c.forEach((q, i) => { if (i) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y) })
    g.closePath()
    if (turns) {
      const [from, to] = [toScreen(spotOf(p, 0, -0.5), v), turnSpot(p, v)]
      g.moveTo(from.x, from.y)
      g.lineTo(to.x, to.y)
    }
    g.stroke()
  }
  // 그림 위에 그려지므로 테마가 아니라 어떤 색 위에서도 보이는 두 색을 쓴다
  line(3, 'rgb(17 17 17 / 0.45)')
  line(1.2, '#ffffff')
  const knob = (q: Point, round: boolean): void => {
    g.beginPath()
    if (round) g.arc(q.x, q.y, 5.5, 0, Math.PI * 2)
    else g.roundRect(q.x - 4.5, q.y - 4.5, 9, 9, 2)
    g.fillStyle = '#ffffff'
    g.strokeStyle = 'rgb(17 17 17 / 0.75)'
    g.lineWidth = 1.2
    g.fill()
    g.stroke()
  }
  for (const [u, w] of gripsOf(even)) knob(toScreen(spotOf(p, u / 2, w / 2), v), false)
  if (turns) knob(turnSpot(p, v), true)
}
