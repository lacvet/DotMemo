/** 고르는 도구 */
import { CircleDashed, Lasso, Pentagon, SquareDashed, WandSparkles } from 'lucide-react'
import type { Point } from '../../common/annotate/model'
import { constrain } from '../../common/annotate/model'
import { paint, usePaint } from '../store'
import type { Combine } from '../vendor/selection-mask'
import type { Shape } from '../engine/parts/select'
import { overlay } from '../view/overlay'
import { latest } from './latest'
import type { Options } from './options'
import type { Drag, Press, Tool } from './types'
import { TOOL_KEYS } from '../shortcuts'
import { type Msg, tr, trLater } from '../../../../../../shared/i18n'

const { select } = paint.send
const howOf = (p: Press): Combine => (p.ctrl && p.alt ? 'intersect' : p.ctrl ? 'add' : p.alt ? 'subtract' : usePaint.getState().opts.combine)
const say = (text: string | null): void => usePaint.setState({ say: text })
const far = (a: Press, b: Press): number => Math.hypot(a.sx - b.sx, a.sy - b.sy)
/** 끌지 않고 누르기만 하면 고른 것을 푼다 */
function click(how: Combine): void {
  if (how === 'replace') void select.none()
}
const finish = (s: Shape, how: Combine, label: Msg, icon: string): void => void select.shape(s, how, tr(label), icon)
const pathOf = (s: Shape): Path2D => {
  const p = new Path2D()
  if (s.type === 'path') s.points.forEach((q, i) => { if (i) p.lineTo(q.x, q.y); else p.moveTo(q.x, q.y) })
  else if (s.type === 'rect') p.rect(s.x, s.y, s.w, s.h)
  else p.ellipse(s.x + s.w / 2, s.y + s.h / 2, Math.abs(s.w / 2), Math.abs(s.h / 2), 0, 0, Math.PI * 2)
  return p
}
const ghost = (s: Shape | null): void => {
  const path = s && pathOf(s)
  overlay.show('pick', path ? (g, v) => overlay.dashed(g, v, path) : null, true)
}
function boxed(type: 'rect' | 'oval', label: Msg, icon: string) {
  return (from: Press): Drag => {
    const how = howOf(from)
    const at = (p: Press): Shape => {
      const d = p.shift ? constrain('box', p.x - from.x, p.y - from.y) : { w: p.x - from.x, h: p.y - from.y }
      return { type, x: from.x, y: from.y, ...d }
    }
    return {
      move(p) {
        const s = at(p)
        ghost(s)
        if (s.type !== 'path') say(`${Math.abs(Math.round(s.w))} × ${Math.abs(Math.round(s.h))}`)
      },
      up(p) {
        ghost(null)
        say(null)
        if (far(from, p) < 3) click(how)
        else finish(at(p), how, label, icon)
      },
      cancel() {
        ghost(null)
        say(null)
      }
    }
  }
}
function lasso(from: Press): Drag {
  const how = howOf(from)
  const points: Point[] = [from]
  return {
    move(_, all) {
      points.push(...all.map(({ x, y }) => ({ x, y })))
      ghost({ type: 'path', points })
    },
    up(p) {
      ghost(null)
      if (points.length < 4 || (far(from, p) < 3 && points.length < 12)) click(how)
      else finish({ type: 'path', points }, how, trLater('올가미로 고르기'), 'square-dashed')
    },
    cancel: () => ghost(null)
  }
}

// ── 다각형: 누를 때마다 꼭짓점이 하나씩 는다 ──
let corners: Press[] = []
let polyHow: Combine = 'replace'
const drop = (): void => {
  corners = []
  ghost(null)
  say(null)
}
const close = (): void => {
  const points = corners.map(({ x, y }) => ({ x, y }))
  drop()
  if (points.length > 2) finish({ type: 'path', points }, polyHow, trLater('다각형으로 고르기'), 'square-dashed')
}
const poly: Pick<Tool, 'press' | 'hover' | 'twice' | 'typed' | 'leave'> = {
  press(p) {
    if (!corners.length) polyHow = howOf(p)
    const [first] = corners
    if (first && corners.length > 2 && far(first, p) < 8) close()
    else if (!corners.length || far(corners.at(-1)!, p) > 2) {
      corners.push(p)
      ghost({ type: 'path', points: corners })
      say(tr('누를 때마다 꼭짓점이 늘어납니다. 처음 점을 누르거나 Enter를 누르면 끝납니다.'))
    }
    return undefined
  },
  hover(p) {
    if (corners.length) ghost({ type: 'path', points: [...corners, p] })
    return undefined
  },
  twice: close,
  typed(e) {
    if (!corners.length) return false
    if (e.key === 'Enter') close()
    else if (e.key === 'Escape') drop()
    else if (e.key === 'Backspace') {
      corners.pop()
      if (corners.length) ghost({ type: 'path', points: corners })
      else drop()
    } else return false
    return true
  },
  leave: drop
}
const retune = latest((o: Options) => paint.select.retune(o.tolerance, o.near))
export const SELECT: Tool[] = [
  {
    id: 'rect', ...TOOL_KEYS.rect, icon: SquareDashed, cursor: 'crosshair', options: ['combine'],
    hint: trLater('끌어서 고릅니다. Shift를 누르면 정사각형입니다. Ctrl을 누르면 더하고, Alt를 누르면 뺍니다.'), press: boxed('rect', trLater('네모로 고르기'), 'square-dashed')
  },
  {
    id: 'oval', ...TOOL_KEYS.oval, icon: CircleDashed, cursor: 'crosshair', options: ['combine'],
    hint: trLater('끌어서 고릅니다. Shift를 누르면 동그라미입니다. Ctrl을 누르면 더하고, Alt를 누르면 뺍니다.'), press: boxed('oval', trLater('타원으로 고르기'), 'square-dashed')
  },
  { id: 'lasso', ...TOOL_KEYS.lasso, icon: Lasso, cursor: 'crosshair', options: ['combine'], hint: trLater('따라 그린 안쪽을 고릅니다. Ctrl을 누르면 더하고, Alt를 누르면 뺍니다.'), press: lasso },
  { id: 'poly', ...TOOL_KEYS.poly, icon: Pentagon, cursor: 'crosshair', options: ['combine'], hint: trLater('꼭짓점을 차례로 누릅니다. Ctrl을 누르면 더하고, Alt를 누르면 뺍니다.'), ...poly },
  {
    id: 'wand', ...TOOL_KEYS.wand, icon: WandSparkles, cursor: 'crosshair', options: ['combine', 'tolerance', 'near'],
    hint: trLater('누른 곳과 비슷한 색을 고릅니다. 고른 뒤에 허용 오차를 바꾸면 다시 고릅니다. Ctrl을 누르면 더하고, Alt를 누르면 뺍니다.'),
    press(p) {
      const { opts } = usePaint.getState()
      void select.wand({ x: p.x, y: p.y, tolerance: opts.tolerance, near: opts.near !== p.shift, how: howOf(p) })
      return undefined
    },
    tune: (o) => retune.push(o)
  }
]
