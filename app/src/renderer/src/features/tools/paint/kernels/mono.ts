import type { Kernel } from './types'
import { trLater } from '../../../../../../shared/i18n'

export const mono: Kernel = {
  id: 'mono', name: trLater('흑백'), kind: 'adjust', params: [{ key: 'much', label: trLater('세기'), min: 0, max: 100, first: 100, unit: '%' }],
  run: (s, { n }) => s.filtered(`grayscale(${n['much']}%)`).canvas
}
export const negative: Kernel = {
  id: 'invert', name: trLater('반전'), kind: 'adjust', params: [{ key: 'much', label: trLater('세기'), min: 0, max: 100, first: 100, unit: '%' }],
  run: (s, { n }) => s.filtered(`invert(${n['much']}%)`).canvas
}
