import type { Box, Kind, Layer } from '../model'
import { cover, mosaic } from './hiding'
import { arrow, line, measure } from './lines'
import { number, text } from './marks'
import { box, oval, picture, spot } from './shapes'
import { marker, pen } from './stroke'
import type { Env, Spec } from './types'
import { tr } from '../../../../../../../shared/i18n'

export const KINDS: Record<Kind, Spec> = { pen, marker, arrow, line, box, oval, text, number, spot, measure, cover, mosaic, picture }
export type { Env, Form, Ink2d, Spec } from './types'

/** 그려지는 점이 모두 들어가는 네모. 그림의 자리로 바꾼다 */
export function boundsOf(l: Layer, env: Env): Box {
  const b = KINDS[l.kind].bounds(l, env)
  return { ...b, x: l.x + b.x, y: l.y + b.y }
}
/** 목록에 보이는 이름 */
export function titleOf(l: Layer): string {
  if (l.name) return l.name
  if (l.kind === 'text') return (l.text ?? '').trim().split('\n')[0]!.slice(0, 40) || tr(KINDS.text.label)
  return l.kind === 'number' ? tr('번호 {n}', { n: l.n ?? 0 }) : tr(KINDS[l.kind].label)
}
