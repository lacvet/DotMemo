/** 고른 것 옮기기와 테두리만 옮기기 */
import { Move, SquareDashedMousePointer } from 'lucide-react'
import type { Handles } from '../engine/parts/move'
import { type Pose, pulled, turned } from '../pose'
import { paint, usePaint } from '../store'
import { slideOutline } from '../view/outline'
import { overlay } from '../view/overlay'
import { cursorOf, drawHandles, holdAt } from './handles'
import { latest } from './latest'
import type { Press, Tool } from './types'
import { TOOL_KEYS } from '../shortcuts'
import { type Msg, tr, trLater } from '../../../../../../shared/i18n'

const { move } = paint.send
const MOVING = trLater('옮기기')
function mover(edge: boolean): Pick<Tool, 'press' | 'hover' | 'typed' | 'sync' | 'leave'> {
  let now: Handles | null = null
  let dragging = false
  let asked = 0
  const show = (h: Handles | null): void => {
    now = h
    overlay.show('handles', h && ((g, v) => drawHandles(g, v, h.pose, h.even, h.turns)))
  }
  const sync = (): void => {
    const id = ++asked
    void paint.move.handles(edge).then((h) => { if (id === asked && !dragging) show(h) }, () => show(null))
  }
  const end = (label: Msg, icon: string, pose: Pose): void => {
    if (edge) void move.edge(pose, label === MOVING ? tr('테두리 옮기기') : tr('테두리 바꾸기'))
    else {
      void move.to(pose)
      void move.end(tr(label), icon)
    }
  }
  return {
    sync,
    leave: () => { asked++; show(null) },
    hover(p) {
      const { view } = usePaint.getState()
      return now ? cursorOf(holdAt(now.pose, now.even, view, p.sx, p.sy, now.turns), now.pose) : undefined
    },
    press(from: Press) {
      if (!now) return undefined
      const start = now
      const { view } = usePaint.getState()
      const hold = holdAt(start.pose, start.even, view, from.sx, from.sy, start.turns)
      const [label, icon]: [Msg, string] = !hold ? [MOVING, 'move'] : hold.type === 'turn' ? [trLater('돌리기'), 'rotate-cw'] : [trLater('크기 바꾸기'), 'move']
      const send = latest((p: Pose) => paint.move.to(p))
      let pose = start.pose
      dragging = true
      const stop = (h: Handles | null): void => {
        dragging = false
        usePaint.setState({ say: null })
        show(h)
      }
      return {
        move(q) {
          const [dx, dy] = [q.x - from.x, q.y - from.y]
          if (!hold) {
            // 점 단위로 옮긴다. Shift를 누르면 가로나 세로로만 간다
            const [x, y] = q.shift ? (Math.abs(dx) > Math.abs(dy) ? [dx, 0] : [0, dy]) : [dx, dy]
            pose = { ...start.pose, x: start.pose.x + Math.round(x), y: start.pose.y + Math.round(y) }
          } else if (hold.type === 'turn') pose = turned(start.pose, from, q, q.shift)
          else pose = pulled(start.pose, hold.grip, dx, dy, start.even || q.shift, q.alt)
          show({ ...start, pose })
          slideOutline(start.pose, pose)
          const w = `${Math.abs(Math.round(pose.w))} × ${Math.abs(Math.round(pose.h))}`
          usePaint.setState({ say: hold?.type === 'turn' ? tr('{n}도', { n: Math.round(pose.turn * 10) / 10 }) : hold ? w : `${Math.round(dx)}, ${Math.round(dy)}` })
          if (!edge) send.push(pose)
        },
        up() {
          if (send.failed || pose === start.pose) {
            slideOutline(start.pose, null)
            return stop(start)
          }
          end(label, icon, pose)
          stop({ ...start, pose })
        },
        cancel() {
          void paint.send.files.halt()
          slideOutline(start.pose, null)
          stop(start)
        }
      }
    },
    typed(e) {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
      if (!d || dragging || e.ctrlKey || e.metaKey || e.altKey) return false
      const by = e.shiftKey ? 10 : 1
      void move.nudge(d[0]! * by, d[1]! * by, edge)
      return true
    }
  }
}
export const MOVE: Tool[] = [
  {
    id: 'move', ...TOOL_KEYS.move, icon: Move, cursor: 'move', options: [],
    hint: trLater('끌면 옮기고, 네모를 끌면 크기가, 동그라미를 끌면 각도가 바뀝니다. 화살표 키로도 옮깁니다.'), ...mover(false)
  },
  {
    id: 'moveEdge', ...TOOL_KEYS.moveEdge, icon: SquareDashedMousePointer, cursor: 'move', options: [],
    hint: trLater('그림은 두고 고른 테두리만 옮기거나 크기를 바꿉니다.'), ...mover(true)
  }
]
