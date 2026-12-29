/** 채우기와 그러데이션 */
import { Blend, PaintBucket } from 'lucide-react'
import { constrain } from '../../common/annotate/model'
import type { Ramp } from '../engine/parts/pour'
import { paint, usePaint } from '../store'
import { overlay } from '../view/overlay'
import { latest } from './latest'
import type { Drag, Press, Tool } from './types'
import { TOOL_KEYS } from '../shortcuts'
import { trLater } from '../../../../../../shared/i18n'

function ramp(from: Press): Drag {
  const { ink, back, opts } = usePaint.getState()
  const [start, end] = from.second ? [back, ink] : [ink, back]
  const send = latest((r: Ramp) => paint.pour.blend(r))
  const at = (p: Press): Ramp => {
    const d = p.shift ? constrain('ends', p.x - from.x, p.y - from.y) : { w: p.x - from.x, h: p.y - from.y }
    return { from: { x: from.x, y: from.y }, to: { x: from.x + d.w, y: from.y + d.h }, start, end: opts.clear ? `${start}00` : end, round: opts.round }
  }
  let moved = false
  return {
    move(p) {
      const r = at(p)
      moved = true
      send.push(r)
      overlay.show('ramp', (g, v) => {
        const [a, b] = [r.from, r.to].map((q) => ({ x: q.x * v.z + v.x, y: q.y * v.z + v.y })) as [Press, Press]
        for (const [width, color] of [[3.5, 'rgb(17 17 17 / 0.5)'], [1.5, '#ffffff']] as const) {
          g.lineWidth = width
          g.strokeStyle = color
          g.beginPath()
          g.moveTo(a.x, a.y)
          g.lineTo(b.x, b.y)
          g.stroke()
        }
        for (const [q, color] of [[a, r.start], [b, r.end]] as const) {
          g.beginPath()
          g.arc(q.x, q.y, 6, 0, Math.PI * 2)
          g.fillStyle = color
          g.fill()
          g.stroke()
        }
      })
    },
    up(p) {
      overlay.show('ramp', null)
      if (!moved || send.failed) return
      void paint.send.pour.blend(at(p))
      void paint.send.pour.end()
    },
    cancel() {
      overlay.show('ramp', null)
      void paint.send.files.halt()
    }
  }
}
export const POUR: Tool[] = [
  {
    id: 'fill', ...TOOL_KEYS.fill, icon: PaintBucket, cursor: 'crosshair', options: ['flow', 'tolerance', 'near'],
    hint: trLater('누른 곳과 비슷한 색을 주 색으로 바꿉니다. 오른쪽 단추는 보조 색입니다.'),
    press(p) {
      const { ink, back, opts } = usePaint.getState()
      void paint.send.pour.fill(p.x, p.y, p.second ? back : ink, opts.flow / 100, opts.tolerance, opts.near !== p.shift)
      return undefined
    }
  },
  {
    id: 'gradient', ...TOOL_KEYS.gradient, icon: Blend, cursor: 'crosshair', options: ['round', 'clear'],
    hint: trLater('끈 방향으로 주 색에서 보조 색으로 바뀝니다. Shift를 누르면 45도씩 맞춥니다.'), press: ramp
  }
]
