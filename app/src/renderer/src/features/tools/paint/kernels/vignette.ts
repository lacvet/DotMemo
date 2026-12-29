import type { Kernel } from './types'
import { trLater } from '../../../../../../shared/i18n'

export const vignette: Kernel = {
  id: 'vignette', name: trLater('가장자리 어둡게'), kind: 'effect',
  params: [{ key: 'much', label: trLater('세기'), min: 0, max: 100, first: 60, unit: '%' }, { key: 'wide', label: trLater('밝은 곳'), min: 0, max: 100, first: 50, unit: '%' }],
  run(s, { n }) {
    const { x, y, scale, doc } = s.at
    const g = s.blank()
    g.drawImage(s.g.canvas, 0, 0)
    g.globalCompositeOperation = 'source-atop'
    // 그림의 가운데를 둔 타원이다. 모서리에서 가장 어둡다
    g.scale(scale, scale)
    g.translate(doc.w / 2 - x, doc.h / 2 - y)
    g.scale(doc.w / 2, doc.h / 2)
    const c = g.createRadialGradient(0, 0, n['wide']! / 100, 0, 0, Math.SQRT2)
    c.addColorStop(0, 'rgb(0 0 0 / 0)')
    c.addColorStop(1, `rgb(0 0 0 / ${n['much']!}%)`)
    g.fillStyle = c
    g.fillRect(-9, -9, 18, 18)
    return g.canvas
  }
}
