/** 붓, 연필, 지우개, 복제 도장 */
import { Brush, Eraser, Pencil, Stamp } from 'lucide-react'
import type { Pen, Tip } from '../engine/stroke'
import { Refusal, tellError } from '../refusal'
import { paint, usePaint } from '../store'
import { overlay } from '../view/overlay'
import { forKeys } from '../view/words'
import type { Drag, Press, Tool } from './types'
import { TOOL_KEYS } from '../shortcuts'
import { tr, trLater } from '../../../../../../shared/i18n'

function penOf(tip: Tip, p: Press): Pen {
  const { opts, ink, back } = usePaint.getState()
  const thin = tip === 'pencil'
  return { tip, ink: p.second ? back : ink, size: opts.size, hard: thin ? 1 : opts.hard / 100, opacity: opts.flow / 100, steady: thin ? 0 : opts.steady }
}
const moveOf = (p: Press): { x: number; y: number; pressure: number; type: string } => ({ x: p.x, y: p.y, pressure: p.pressure, type: p.type })
export function stroke(tip: Tip, label: string, icon: string, p: Press, from?: { x: number; y: number }): Drag {
  void paint.send.draw.begin({ ...penOf(tip, p), ...(from && { from }) }, moveOf(p))
  // Shift를 누르고 그으면 가로나 세로로 곧다
  let way: 'x' | 'y' | null = null
  const straight = (q: Press): Press => {
    if (!q.shift) return q
    if (!way && Math.hypot(q.x - p.x, q.y - p.y) > 4) way = Math.abs(q.x - p.x) >= Math.abs(q.y - p.y) ? 'x' : 'y'
    return way === 'x' ? { ...q, y: p.y } : way === 'y' ? { ...q, x: p.x } : p
  }
  return {
    move: (_, all) => void paint.send.draw.move(all.map((q) => moveOf(straight(q)))),
    up: () => void paint.send.draw.end(label, icon),
    cancel: () => void paint.send.files.halt()
  }
}
// ── 복제 도장: 가져올 곳까지의 거리는 첫 자국에서 정해지고 다음 긋기에도 이어진다 ──
let spot: { file: number; x: number; y: number; by: { x: number; y: number } | null } | null = null
function showSpot(): void {
  const { doc } = usePaint.getState()
  if (spot?.file !== doc?.file) spot = null
  const at = spot
  overlay.show('spot', at && ((g, v) => {
    const [x, y] = [at.x * v.z + v.x, at.y * v.z + v.y]
    for (const [width, color] of [[3, 'rgb(17 17 17 / 0.55)'], [1.2, '#ffffff']] as const) {
      g.lineWidth = width
      g.strokeStyle = color
      g.beginPath()
      g.arc(x, y, 7, 0, Math.PI * 2)
      g.moveTo(x - 11, y)
      g.lineTo(x + 11, y)
      g.moveTo(x, y - 11)
      g.lineTo(x, y + 11)
      g.stroke()
    }
  }))
}
function stamp(p: Press): Drag | undefined {
  const { doc } = usePaint.getState()
  if (p.ctrl) {
    spot = { file: doc!.file, x: p.x, y: p.y, by: null }
    usePaint.setState({ say: tr('이제 그릴 곳을 끌면 고른 자리의 그림이 옮겨집니다.') })
    showSpot()
    return undefined
  }
  if (spot?.file !== doc!.file) {
    tellError(new Refusal(forKeys(tr('Ctrl을 누르고 가져올 곳을 먼저 누르세요.'))))
    return undefined
  }
  spot!.by ??= { x: Math.round(spot!.x - p.x), y: Math.round(spot!.y - p.y) }
  return stroke('stamp', tr('복제 도장'), 'stamp', p, spot!.by)
}
export const DRAW: Tool[] = [
  {
    id: 'brush', ...TOOL_KEYS.brush, icon: Brush, cursor: 'crosshair', ring: true, options: ['size', 'hard', 'flow', 'steady'],
    hint: trLater('왼쪽 단추는 주 색, 오른쪽 단추는 보조 색입니다. [ 와 ]로 굵기를 바꿉니다.'), press: (p) => stroke('brush', tr('붓'), 'brush', p)
  },
  {
    id: 'pencil', ...TOOL_KEYS.pencil, icon: Pencil, cursor: 'crosshair', ring: true, options: ['size', 'flow'],
    hint: trLater('가장자리가 또렷한 점으로 그립니다. 굵기를 1로 하면 점 하나씩 고칠 수 있습니다.'), press: (p) => stroke('pencil', tr('연필'), 'pencil', p)
  },
  {
    id: 'eraser', ...TOOL_KEYS.eraser, icon: Eraser, cursor: 'crosshair', ring: true, options: ['size', 'hard', 'flow'],
    hint: trLater('고른 레이어를 지워 비치게 합니다.'), press: (p) => stroke('eraser', tr('지우개'), 'eraser', p)
  },
  {
    id: 'stamp', ...TOOL_KEYS.stamp, icon: Stamp, cursor: 'crosshair', ring: true, options: ['size', 'hard', 'flow'],
    hint: trLater('Ctrl을 누르고 가져올 곳을 먼저 누릅니다. 그다음 끌면 그 자리의 그림이 옮겨집니다.'), press: stamp, sync: showSpot,
    leave: () => overlay.show('spot', null)
  }
]
