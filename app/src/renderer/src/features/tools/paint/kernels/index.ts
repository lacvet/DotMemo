/** 조정과 효과의 표. 메뉴, 판, 작업자가 이 표를 읽는다 */
import { blur } from './blur'
import { bright } from './bright'
import { curves } from './curves'
import { glow } from './glow'
import { hue } from './hue'
import { levels } from './levels'
import { mono, negative } from './mono'
import { shadow } from './shadow'
import { sharp } from './sharp'
import { tone } from './tone'
import { motion, spin, zoom } from './motion'
import { noise } from './noise'
import { outline } from './outline'
import { pixels } from './pixels'
import { edges, emboss } from './relief'
import { sketch } from './sketch'
import { poster, sepia } from './tint'
import type { Kernel } from './types'
import { vignette } from './vignette'
import { tr } from '../../../../../../shared/i18n'

export const KERNELS: readonly Kernel[] = [
  bright, curves, levels, hue, mono, negative,
  blur, sharp, glow, vignette, shadow, tone,
  motion, spin, zoom, pixels, edges, emboss, outline, sketch, noise, sepia, poster
]
export function kernelOf(id: string): Kernel {
  const k = KERNELS.find((x) => x.id === id)
  if (!k) throw new Error(tr('없는 효과입니다.'))
  return k
}
export type { Kernel, Param, Setting } from './types'
export { firstOf, mostOf, sampleOf } from './types'
