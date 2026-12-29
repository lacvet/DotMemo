import { useState, type ReactElement } from 'react'
import s from './shell.module.css'
import { tr } from '../../../../shared/i18n'

/** 폭 조절 막대. 끌기, 방향키, 두 번 누르기(기본값)를 지원한다 */
export function Resizer({ label, value, range, side, onChange, className }: { label: string; value: number; range: { min: number; max: number; initial: number }; /** 조절할 영역이 막대의 어느 쪽에 있는지 */ side: 'left' | 'right'; onChange: (v: number) => void; className?: string }): ReactElement {
  const [active, setActive] = useState(false)
  const sign = side === 'left' ? 1 : -1
  const set = (v: number): void => onChange(Math.min(range.max, Math.max(range.min, Math.round(v))))
  return (
    // biome-ignore lint/a11y/useSemanticElements: hr로는 끌어서 조절하는 막대를 만들 수 없다
    <div
      role="separator"
      aria-label={label}
      aria-orientation="vertical"
      aria-valuenow={value}
      aria-valuemin={range.min}
      aria-valuemax={range.max}
      tabIndex={0}
      title={tr('끌어서 폭 조절, 두 번 눌러 기본값')}
      className={className ? `${s.resizer} ${className}` : s.resizer}
      data-active={active}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.preventDefault()
        const el = e.currentTarget
        const from = e.clientX
        el.setPointerCapture(e.pointerId)
        setActive(true)
        const move = (m: PointerEvent): void => set(value + (m.clientX - from) * sign)
        const end = (): void => {
          setActive(false)
          el.removeEventListener('pointermove', move)
          el.removeEventListener('pointerup', end)
          el.removeEventListener('pointercancel', end)
        }
        el.addEventListener('pointermove', move)
        el.addEventListener('pointerup', end)
        el.addEventListener('pointercancel', end)
      }}
      onDoubleClick={() => onChange(range.initial)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); set(value + (e.key === 'ArrowRight' ? 16 : -16) * sign) }
        else if (e.key === 'Home') onChange(range.initial)
      }}
    />
  )
}
