import { spread } from './blur'
import type { Kernel } from './types'
import { trLater } from '../../../../../../shared/i18n'

export const glow: Kernel = {
  id: 'glow', name: trLater('빛 번짐'), kind: 'effect',
  params: [{ key: 'far', label: trLater('반지름'), min: 1, max: 60, first: 14, unit: 'px' }, { key: 'much', label: trLater('세기'), min: 0, max: 100, first: 60, unit: '%' }],
  pad: ({ n }) => spread(n['far']!),
  run(s, { n }) {
    const soft = s.filtered(`blur(${s.len(n['far']!)}px)`).canvas
    const g = s.blank()
    g.drawImage(s.g.canvas, 0, 0)
    // 비치는 곳에는 빛이 새지 않는다
    g.globalCompositeOperation = 'source-atop'
    const lit = s.blank()
    lit.drawImage(s.g.canvas, 0, 0)
    lit.globalCompositeOperation = 'screen'
    lit.globalAlpha = n['much']! / 100
    lit.drawImage(soft, 0, 0)
    g.drawImage(lit.canvas, 0, 0)
    return g.canvas
  }
}
