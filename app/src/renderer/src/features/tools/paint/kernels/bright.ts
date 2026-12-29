import { byTable, tableOf } from './sheet'
import type { Kernel } from './types'
import { trLater } from '../../../../../../shared/i18n'

export const brightTable = (bright: number, contrast: number): Uint8ClampedArray => {
  const f = (259 * (contrast + 255)) / (255 * (259 - contrast))
  return tableOf((v) => f * (v + bright - 128) + 128)
}
export const bright: Kernel = {
  id: 'bright', name: trLater('밝기와 대비'), kind: 'adjust',
  params: [{ key: 'bright', label: trLater('밝기'), min: -100, max: 100, first: 0 }, { key: 'contrast', label: trLater('대비'), min: -100, max: 100, first: 0 }],
  sample: { n: { bright: 24, contrast: 40 } }, run: (s, { n }) => s.each(byTable(brightTable(n['bright']!, n['contrast']!)))
}
