/** 그림 위에 놓는 눈금자. 끌어 옮기고 휠로 돌린다. 저장하는 그림에는 들어가지 않는다 */
import { type KeyboardEvent, type ReactElement, useEffect, useRef } from 'react'
import { type Ruler, rotate, tickOf } from './ruler'
import s from './annotate.module.css'
import { tr } from '../../../../../../shared/i18n'

const ARROWS: Record<string, readonly [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
export interface RulerViewProps {
  ruler: Ruler
  scale: number
  width: number
  height: number
  onChange(r: Ruler): void
}
export function RulerView({ ruler: r, scale, width, height, onChange }: RulerViewProps): ReactElement {
  const el = useRef<HTMLDivElement>(null)
  const held = useRef<{ dx: number; dy: number } | null>(null)
  const turn = useRef((_: WheelEvent): void => {})
  turn.current = (e) => {
    if (e.ctrlKey || e.metaKey) return
    e.preventDefault()
    e.stopPropagation()
    // 트랙패드는 작은 값을 여러 번 준다. Shift를 누르면 15도씩 돈다
    const by = e.deltaY || e.deltaX
    onChange(rotate(r, e.shiftKey ? Math.sign(by) * 15 : Math.sign(by) * Math.min(3, Math.max(0.5, Math.abs(by) / 40))))
  }
  useEffect(() => {
    const node = el.current!
    const on = (e: WheelEvent): void => turn.current(e)
    node.addEventListener('wheel', on, { passive: false })
    return () => node.removeEventListener('wheel', on)
  }, [])
  const inside = (x: number, y: number): Ruler => ({ ...r, x: Math.min(width, Math.max(0, x)), y: Math.min(height, Math.max(0, y)) })
  const onKey = (e: KeyboardEvent): void => {
    const by = ARROWS[e.key]
    if (!by || e.ctrlKey || e.metaKey) return
    e.preventDefault()
    e.stopPropagation()
    const far = e.shiftKey ? 15 : 1
    onChange(e.altKey ? rotate(r, (by[0] || by[1]) * far) : inside(r.x + (by[0] * far) / scale, r.y + (by[1] * far) / scale))
  }
  const [long, wide] = [r.length * scale, r.width * scale]
  const step = tickOf(scale)
  const ticks = Array.from({ length: Math.floor(r.length / step) + 1 }, (_, i) => i)
  return (
    <div
      ref={el} className={s.ruler} role="slider" tabIndex={0} aria-label={tr('눈금자')} aria-valuemin={-180} aria-valuemax={180} aria-valuenow={r.angle}
      aria-valuetext={tr('{angle}도. 화살표로 옮기고 Alt와 화살표로 돌립니다.', { angle: r.angle })}
      style={{ left: r.x * scale - long / 2, top: r.y * scale - wide / 2, width: long, height: wide, transform: `rotate(${r.angle}deg)` }}
      onKeyDown={onKey}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        held.current = { dx: r.x * scale - e.clientX, dy: r.y * scale - e.clientY }
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => { if (held.current) onChange(inside((e.clientX + held.current.dx) / scale, (e.clientY + held.current.dy) / scale)) }}
      onPointerUp={() => { held.current = null }}
      onPointerCancel={() => { held.current = null }}
    >
      <svg width={long} height={wide} aria-hidden>
        {ticks.map((i) => {
          const x = i * step * scale
          const big = i % 10 === 0
          const tall = big ? 14 : i % 5 === 0 ? 10 : 6
          return (
            <g key={i}>
              <path d={`M${x} 0V${tall}M${x} ${wide}V${wide - tall}`} />
              {/* 가운데에는 각도를 적는다 */}
              {big && i > 0 && x < long - 16 && Math.abs(x - long / 2) > 46 && <text x={x} y={wide - 18}>{i * step}</text>}
            </g>
          )
        })}
      </svg>
      <output>{r.angle}°</output>
    </div>
  )
}
