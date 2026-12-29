/** 자르기. 남길 곳을 끌어 잡고 Enter를 누른다 */
import { Crop } from 'lucide-react'
import { type Box, constrain, normal } from '../../common/annotate/model'
import { type Pose, poseOf, pulled, reachOf } from '../pose'
import { paint, usePaint } from '../store'
import { beginTask, endTask } from '../tasks/task'
import { overlay } from '../view/overlay'
import { cursorOf, drawHandles, holdAt } from './handles'
import type { Press, Tool } from './types'
import { TOOL_KEYS } from '../shortcuts'
import { tr, trLater } from '../../../../../../shared/i18n'

const { getState: now, setState: set } = usePaint
let frame: Pose | null = null

/** 그림 안의 점에 맞춘다 */
function snap(b: Box): Box | null {
  const { w, h } = now().doc!
  const n = normal(b)
  const [x, y] = [Math.max(0, Math.round(n.x)), Math.max(0, Math.round(n.y))]
  const r = { x, y, w: Math.min(w, Math.round(n.x + n.w)) - x, h: Math.min(h, Math.round(n.y + n.h)) - y }
  return r.w > 0 && r.h > 0 ? r : null
}
function show(p: Pose | null): void {
  frame = p
  if (!p) {
    overlay.show('crop', null)
    return
  }
  const { w, h } = now().doc!
  const b = reachOf(p)
  overlay.show('crop', (g, v) => {
    g.save()
    g.translate(v.x, v.y)
    g.scale(v.z, v.z)
    g.fillStyle = 'rgb(10 12 20 / 0.55)'
    g.beginPath()
    g.rect(0, 0, w, h)
    g.rect(b.x, b.y, b.w, b.h)
    g.fill('evenodd')
    g.lineWidth = 1 / v.z
    g.strokeStyle = 'rgb(255 255 255 / 0.45)'
    g.beginPath()
    for (const t of [1 / 3, 2 / 3]) {
      g.moveTo(b.x + b.w * t, b.y)
      g.lineTo(b.x + b.w * t, b.y + b.h)
      g.moveTo(b.x, b.y + b.h * t)
      g.lineTo(b.x + b.w, b.y + b.h * t)
    }
    g.stroke()
    g.restore()
    drawHandles(g, v, p, false, false)
  })
  set({ say: tr('남길 곳 {w} × {h}', { w: Math.round(b.w), h: Math.round(b.h) }) })
}
function stop(): void {
  if (!frame) return
  show(null)
  set({ say: null })
  endTask('crop')
}
function run(): void {
  const b = frame && snap(reachOf(frame))
  stop()
  if (b) void paint.send.page.crop(b)
}
function put(p: Pose): void {
  show(p)
  beginTask({ id: 'crop', icon: Crop, say: tr('밝은 곳만 남깁니다'), more: tr('네모를 끌어 맞추고 Enter를 누르세요'), ok: tr('자르기'), run, cancel: stop })
}
export const CROP: Tool = {
  id: 'crop', ...TOOL_KEYS.crop, icon: Crop, cursor: 'crosshair', options: [], hint: trLater('남길 곳을 끌어서 잡고 Enter를 누릅니다.'),
  sync() {
    const { doc } = now()
    // 고른 곳이 있으면 거기서 시작한다
    if (!frame && doc?.sel) put(poseOf(doc.sel.box))
  },
  leave: stop,
  hover(p) {
    if (!frame) return undefined
    const hold = holdAt(frame, false, now().view, p.sx, p.sy, false)
    const b = reachOf(frame)
    return cursorOf(hold, frame) ?? (p.x > b.x && p.y > b.y && p.x < b.x + b.w && p.y < b.y + b.h ? 'move' : undefined)
  },
  press(from: Press) {
    const start = frame
    const hold = start && holdAt(start, false, now().view, from.sx, from.sy, false)
    const b = start && reachOf(start)
    const held = b && from.x > b.x && from.y > b.y && from.x < b.x + b.w && from.y < b.y + b.h
    return {
      move(p) {
        const [dx, dy] = [p.x - from.x, p.y - from.y]
        if (start && hold?.type === 'grip') put({ ...pulled(start, hold.grip, dx, dy, p.shift, p.alt), turn: 0 })
        else if (start && held) put({ ...start, x: start.x + dx, y: start.y + dy })
        else {
          const d = p.shift ? constrain('box', dx, dy) : { w: dx, h: dy }
          if (Math.min(Math.abs(d.w), Math.abs(d.h)) > 1) put(poseOf(normal({ x: from.x, y: from.y, ...d })))
        }
      },
      up() {
        const snapped = frame && snap(reachOf(frame))
        if (snapped) put(poseOf(snapped))
        else stop()
      },
      cancel: () => (start ? put(start) : stop())
    }
  }
}
