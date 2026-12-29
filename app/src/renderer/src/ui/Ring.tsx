/** 얼마나 했는지 보이는 고리. 반쪽 고리 두 개를 돌려 그린다. 돌리기만 하므로 다시 그리지 않고 차오른다 */
import { Check } from 'lucide-react'
import { useLayoutEffect, useRef, type ReactElement } from 'react'
import { byHand, motion, play, TIME } from '../lib/motion'
import s from './ring.module.css'

const STEPS = 12
/** 고리의 두 반쪽을 돌린 각도. 오른쪽 반이 다 차면 왼쪽 반이 이어서 찬다 */
export const halves = (p: number): [number, number] => [Math.min(p, 0.5) * 360, Math.max(p - 0.5, 0) * 360]
/** from에서 to까지 차오르는 두 반쪽의 각도 */
export function fillFrames(from: number, to: number): [number, number][] {
  return Array.from({ length: STEPS + 1 }, (_, i) => halves(from + (to - from) * (1 - (1 - i / STEPS) ** 3)))
}

export function Ring({ value, total }: { value: number; total: number }): ReactElement {
  const p = total ? Math.min(1, value / total) : 0
  const last = useRef(0)
  const box = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const from = last.current
    last.current = p
    if (from === p || !byHand() || motion() !== 'normal' || document.hidden) return
    const frames = fillFrames(from, p)
    box.current!.querySelectorAll('b').forEach((el, i) => play(el, frames.map((f) => ({ rotate: `${f[i]}deg` })), { time: TIME.long, ease: 'linear' }))
  }, [p])
  const [right, left] = halves(p)
  return (
    <span ref={box} className={s.ring} data-full={p === 1} aria-hidden="true">
      <i><b style={{ rotate: `${right}deg` }} /></i>
      <i><b style={{ rotate: `${left}deg` }} /></i>
      <Check size={24} strokeWidth={2.5} />
    </span>
  )
}
