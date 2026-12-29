/** 밝기의 분포. 왼쪽이 어두운 점이다 */
import type { ReactElement } from 'react'
import s from './effect.module.css'
import { tr } from '../../../../../../shared/i18n'

export const WIDE = 256
export const HIGH = 176
/** 흰 종이처럼 한 값에 몰린 것 때문에 나머지가 눌리지 않게, 가장 높은 몇 개는 잘린다 */
export function shapeOf(values: readonly number[]): string {
  const top = values.toSorted((a, b) => b - a)[6] || 1
  const at = (v: number): string => (HIGH - Math.min(1, v / top) * HIGH * 0.84).toFixed(1)
  return `M0 ${HIGH} ${values.map((v, i) => `L${i} ${at(v)}`).join(' ')} L${WIDE} ${HIGH} Z`
}
export function Histogram({ values }: { values: readonly number[] }): ReactElement {
  return (
    <svg className={s.histogram} viewBox={`0 0 ${WIDE} ${HIGH}`} preserveAspectRatio="none" role="img" aria-label={tr('밝기의 분포')}>
      {values.length > 0 && <path d={shapeOf(values)} />}
    </svg>
  )
}
