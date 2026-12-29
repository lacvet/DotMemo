/** 고른 곳의 테두리. 끄는 동안에는 손을 따라 함께 움직인다 */
import type { SelState } from '../engine/state'
import { matrixOf, type Pose } from '../pose'
import { overlay, pathOf } from './overlay'

/** 선분이 이보다 많으면 흐르지 않는다. 화면마다 다시 긋기에 무겁다 */
const FLOW = 20_000
/** 이보다 많으면 둘레의 네모만 보인다 */
const MOST = 300_000
let path: Path2D | null = null
let flows = false
let by: DOMMatrix | null = null

function show(): void {
  if (!path) {
    overlay.show('sel', null)
    return
  }
  let p = path
  if (by) {
    p = new Path2D()
    p.addPath(path, by)
  }
  overlay.show('sel', (g, v) => overlay.dashed(g, v, p), flows)
}
/** 둘레의 길과, 흘러도 되는지 */
export function edgeOf(sel: SelState): { path: Path2D; flows: boolean } {
  const n = sel.lines.length / 4
  if (n <= MOST) return { path: pathOf(sel.lines), flows: n <= FLOW }
  const box = new Path2D()
  box.rect(sel.box.x, sel.box.y, sel.box.w, sel.box.h)
  return { path: box, flows: true }
}
export function outline(sel: SelState | null): void {
  const edge = sel && edgeOf(sel)
  path = edge?.path ?? null
  flows = !!edge?.flows
  by = null
  show()
}
/** from에 있던 테두리를 to에 있는 것처럼 보인다. to가 null이면 제자리 */
export function slideOutline(from: Pose, to: Pose | null): void {
  const unit = { x: 0, y: 0, w: 1, h: 1 }
  by = to && new DOMMatrix([...matrixOf(unit, to)]).multiply(new DOMMatrix([...matrixOf(unit, from)]).inverse())
  show()
}
