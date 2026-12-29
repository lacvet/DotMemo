import { spread } from './blur'
import type { Kernel } from './types'
import { trLater } from '../../../../../../shared/i18n'

export const shadow: Kernel = {
  id: 'shadow', name: trLater('그림자'), kind: 'effect',
  params: [
    { key: 'far', label: trLater('번짐'), min: 0, max: 60, first: 24, unit: 'px' }, { key: 'down', label: trLater('거리'), min: 0, max: 60, first: 18, unit: 'px' },
    { key: 'much', label: trLater('진하기'), min: 0, max: 100, first: 45, unit: '%' }
  ],
  note: trLater('배경이 비치는 레이어에서 보입니다. 배경 지우기를 먼저 하세요.'), pad: ({ n }) => spread(n['far']! / 2) + n['down']!,
  run: (s, { n }) => s.filtered(`drop-shadow(0 ${s.len(n['down']!)}px ${s.len(n['far']! / 2)}px rgb(15 23 42 / ${n['much']}%))`).canvas
}
