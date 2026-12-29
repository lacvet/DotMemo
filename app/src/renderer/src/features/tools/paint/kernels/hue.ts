import type { Kernel } from './types'
import { trLater } from '../../../../../../shared/i18n'

export const hue: Kernel = {
  id: 'hue', name: trLater('색조와 채도'), kind: 'adjust',
  params: [
    { key: 'hue', label: trLater('색조'), min: -180, max: 180, first: 0, unit: '°' }, { key: 'rich', label: trLater('채도'), min: 0, max: 200, first: 100, unit: '%' },
    { key: 'light', label: trLater('밝기'), min: 50, max: 150, first: 100, unit: '%' }
  ],
  sample: { n: { hue: 60, rich: 130 } }, run: (s, { n }) => s.filtered(`hue-rotate(${n['hue']}deg) saturate(${n['rich']}%) brightness(${n['light']}%)`).canvas
}
