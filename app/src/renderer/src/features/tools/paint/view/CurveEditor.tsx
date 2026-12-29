/** 곡선. 선을 누르면 점이 생기고, 점을 끌거나 화살표 키로 옮긴다 */
import { type KeyboardEvent, type PointerEvent, type ReactElement, useRef } from 'react'
import { curveTable } from '../kernels/curves'
import type { Setting } from '../kernels'
import { clamp, moved, without } from './curve'
import s from './effect.module.css'
import { HIGH, shapeOf, WIDE } from './Histogram'
import { tr } from '../../../../../../shared/i18n'

type Points = Setting['curve']
const NEAR = 14
const MOST = 12
const toY = (v: number): number => HIGH - (v / 255) * HIGH
export function CurveEditor({ histogram, points, onChange }: { histogram: readonly number[]; points: Points; onChange: (p: Points) => void }): ReactElement {
  const held = useRef(-1)
  const at = (e: PointerEvent): [number, number] => {
    const b = e.currentTarget.getBoundingClientRect()
    return [((e.clientX - b.left) / b.width) * 255, (1 - (e.clientY - b.top) / b.height) * 255]
  }
  const down = (e: PointerEvent<SVGSVGElement>): void => {
    const [x, y] = at(e)
    let next = points
    let i = points.findIndex((p) => Math.hypot(p[0] - x, p[1] - y) < NEAR)
    if (i < 0) {
      if (points.length >= MOST) return
      const p = [clamp(x, 1, 254), clamp(y, 0, 255)] as const
      if (points.some((q) => q[0] === p[0])) return
      next = [...points, p].sort((a, b) => a[0] - b[0])
      i = next.indexOf(p)
      onChange(next)
    }
    held.current = i
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const move = (e: PointerEvent): void => {
    if (held.current >= 0) onChange(moved(points, held.current, ...at(e)))
  }
  const up = (): void => { held.current = -1 }
  const key = (e: KeyboardEvent, i: number): void => {
    const by = e.shiftKey ? 10 : 1
    const d = { ArrowLeft: [-by, 0], ArrowRight: [by, 0], ArrowUp: [0, by], ArrowDown: [0, -by] }[e.key]
    const [x, y] = points[i]!
    if (d) onChange(moved(points, i, x + d[0]!, y + d[1]!))
    else if (e.key === 'Delete' || e.key === 'Backspace') onChange(without(points, i))
    else return
    e.preventDefault()
    e.stopPropagation()
  }
  const line = Array.from(curveTable(points), (v, i) => `${i ? 'L' : 'M'}${i} ${toY(v).toFixed(1)}`).join(' ')
  return (
    <svg className={s.curve} viewBox={`0 0 ${WIDE} ${HIGH}`} aria-label={tr('곡선')} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      {histogram.length > 0 && <path className={s.fill} d={shapeOf(histogram)} />}
      <path className={s.grid} d={[64, 128, 192].map((v) => `M${v} 0V${HIGH}M0 ${toY(v)}H${WIDE}`).join('')} />
      <path className={s.line} d={line} />
      {points.map(([x, y], i) => (
        <circle
          // biome-ignore lint/suspicious/noArrayIndexKey: 점은 차례로만 가른다
          key={i} cx={x} cy={toY(y)} r={5} tabIndex={0} role="slider" aria-label={tr('점 {n}', { n: i + 1 })} aria-valuemin={0} aria-valuemax={255} aria-valuenow={y}
          aria-valuetext={tr('{x}의 밝기를 {y}로', { x, y })} onKeyDown={(e) => key(e, i)} onDoubleClick={() => onChange(without(points, i))}
        />
      ))}
    </svg>
  )
}
