/** 숫자 칸. 누르면 적고, 옆으로 끌면 바뀐다. ↑·↓로 한 칸씩, Shift는 열 배, Alt는 십 분의 일 */
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactElement } from 'react'
import { cx } from '../../lib/format'
import { useLive, type Live } from './live'
import { fit, pace, readNumber, scrub } from './number'
import s from './number.module.css'

interface Shape {
  /** 화면 낭독기가 읽는 이름 */
  label: string
  value: number
  min?: number
  max?: number
  step?: number
  /** 숫자 뒤에 붙는 말: '%', 'px', '초' */
  unit?: string
  disabled?: boolean
  className?: string
}
export interface NumberFieldProps extends Shape {
  /** 칸 안의 앞쪽에 적는 짧은 말: '너비', 'X' */
  prefix?: string
  /** 끄는 동안. 한 프레임에 한 번만 부른다 */
  onChange?: (v: number) => void
  /** 적고 Enter를 누르거나 손을 뗐을 때 */
  onDone?: (v: number) => void
}
/** 이만큼 움직이기 전에는 누른 것으로 본다 (px) */
const SLOP = 3

interface NumberBoxProps extends Shape {
  live: Live<number>
  prefix?: string
  /** 올리기 전에는 테두리가 없다 */
  quiet?: boolean
}
/** 값을 스스로 갖지 않는 칸. SliderRow에서는 막대와 같은 값을 쓴다 */
export function NumberBox({ label, value, live, min, max, step = 1, unit = '', prefix, disabled, className, quiet }: NumberBoxProps): ReactElement {
  /** 칸에 초점이 있는 동안의 글. 초점이 없으면 null이고 단위를 붙여 보인다 */
  const [typed, setTyped] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const typing = typed !== null
  // 바로 새 숫자를 적을 수 있게 모두 고른다
  useLayoutEffect(() => { if (typing) input.current?.select() }, [typing])
  const drag = useRef<{ x: number; from: number; to: number | null } | null>(null)
  const range = { min, max, step }
  /** 알렸지만 아직 value로 돌아오지 않은 값. onDone 안에서 초점을 옮기면 곧바로 칸을 나가므로, 두 번 알리지 않게 적어 둔다 */
  const told = useRef<number | null>(null)
  useLayoutEffect(() => { told.current = null })
  /** 적던 것을 받아들인다. 숫자가 아니거나 그대로면 바꾸지 않는다 */
  const accept = (): number => {
    const n = fit(readNumber(typed ?? '') ?? value, range)
    if (n !== value && n !== told.current) { told.current = n; live.done(n) }
    return n
  }
  const show = (n: number): void => {
    setTyped(String(n))
    // select()는 초점도 가져온다. 그사이 다른 곳으로 갔으면 두고 본다
    requestAnimationFrame(() => { if (document.activeElement === input.current) input.current?.select() })
  }
  const onKey = (e: KeyboardEvent<HTMLInputElement>): void => {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      e.stopPropagation()
      const from = readNumber(typed ?? '') ?? value
      const next = fit(from + (e.key === 'ArrowUp' ? 1 : -1) * Math.max(step, step * pace(e)), range)
      setTyped(String(next))
      if (next !== value) live.done(next)
    } else if (e.key === 'Enter') {
      e.stopPropagation()
      show(accept())
    } else if (e.key === 'Escape' && typed !== String(value)) {
      // 적던 것만 되돌린다. 한 번 더 누르면 창이 닫힌다
      e.stopPropagation()
      show(value)
    }
  }
  const onDown = (e: PointerEvent<HTMLInputElement>): void => {
    if (disabled || e.button !== 0 || document.activeElement === e.currentTarget) return
    // 끄는지 누르는지는 움직여 봐야 안다. 그때까지 글 칸이 되지 않게 막는다
    e.preventDefault()
    if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur()
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX, from: value, to: null }
  }
  const onMove = (e: PointerEvent<HTMLInputElement>): void => {
    const d = drag.current
    if (!d || (d.to === null && Math.abs(e.clientX - d.x) < SLOP)) return
    const to = scrub(d.from, e.clientX - d.x, range, e)
    if (to === d.to) return
    d.to = to
    live.move(to)
  }
  const onUp = (e: PointerEvent<HTMLInputElement>): void => {
    const d = drag.current
    drag.current = null
    if (!d) return
    if (d.to === null) e.currentTarget.focus()
    else if (d.to === d.from) live.cancel()
    else live.done(d.to)
  }
  const stop = (): void => { if (drag.current?.to != null) live.cancel(); drag.current = null }
  return (
    <span className={cx(s.box, className)} data-quiet={quiet} data-disabled={disabled || undefined}>
      {prefix && <span className={s.prefix} aria-hidden>{prefix}</span>}
      <input
        ref={input} type="text" inputMode="decimal" role="spinbutton" autoComplete="off" spellCheck={false} disabled={disabled} className={s.input}
        aria-label={label} aria-valuenow={value} aria-valuemin={min} aria-valuemax={max} aria-valuetext={`${value}${unit}`}
        value={typed ?? `${value}${unit}`} onChange={(e) => setTyped(e.target.value)}
        onFocus={() => setTyped(String(value))} onBlur={() => { accept(); setTyped(null) }} onKeyDown={onKey}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={stop} onLostPointerCapture={stop}
      />
    </span>
  )
}
export function NumberField({ value, onChange, onDone, ...p }: NumberFieldProps): ReactElement {
  const live = useLive(value, onChange, onDone)
  return <NumberBox {...p} value={live.value} live={live} />
}
