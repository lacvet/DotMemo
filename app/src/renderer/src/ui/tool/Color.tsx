/**
 * 색 고르기: 채도와 밝기 판, 색조와 투명도 막대, 색 번호, 자주 쓰는 색.
 * react-colorful(5.9.0)은 읽어 줄 이름이 영어로 정해져 있고, 화살표가 색조를 18도씩만 옮기고, 그 키가 도구의 단축키로도 가서 쓰지 않았다.
 * 막대는 radix-ui의 것을 쓴다.
 */
import { Pipette } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactElement } from 'react'
import { cx } from '../../lib/format'
import { IconButton, Popover, Tooltip } from '../index'
import { follow, readHex, SWATCHES, toHex, toHsv, type Hsv, type Swatch } from './hex'
import { useLive } from './live'
import { pace } from './number'
import { Bar } from './Slider'
import s from './color.module.css'
import { same, tr } from '../../../../shared/i18n'

export interface ColorPickerProps {
  /** '#rrggbb' */
  value: string
  /** 끄는 동안. 한 프레임에 한 번만 부른다 */
  onChange?: (hex: string) => void
  /** 손을 떼거나, 번호를 적거나, 색 하나를 골랐을 때 */
  onDone?: (hex: string) => void
  /** 0~100. 주면 투명도 막대가 생긴다 */
  alpha?: number
  onAlpha?: (v: number) => void
  onAlphaDone?: (v: number) => void
  /** 늘 보이는 색. 빈 목록이면 숨긴다 */
  swatches?: readonly Swatch[]
  /** 최근에 쓴 색 */
  recent?: readonly string[]
  /** 그림에서 색 집기. 주면 단추가 생긴다 */
  onEyedropper?: () => void
}
const HUES = 'linear-gradient(90deg, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)'
const CHECKS = 'repeating-conic-gradient(#c9ccd1 0 25%, #ffffff 0 50%) 0 0 / 8px 8px'

export function ColorPicker(p: ColorPickerProps): ReactElement {
  const { value, onChange, onDone, alpha, onAlpha, onAlphaDone, swatches = SWATCHES, recent = [], onEyedropper } = p
  // 회색과 검정에서도 고르던 색조를 잊지 않게 색조·채도·밝기로 갖고 있는다
  const [keep, setKeep] = useState<Hsv>(() => toHsv(value))
  const live = useLive<Hsv>(follow(keep, value), (c) => onChange?.(toHex(c)), (c) => onDone?.(toHex(c)))
  const [h, sat, v] = live.value
  const done = (c: Hsv): void => { setKeep(c); live.done(c) }
  const hex = toHex(live.value)
  const pick = (to: string): void => done(follow(live.value, to))
  return (
    <div className={s.picker}>
      <Plane value={live.value} onChange={live.move} onDone={done} onCancel={live.cancel} />
      <div className={s.bars}>
        <Bar
          label={tr('색조')} min={0} max={359} value={Math.round(h) % 360} text={(n) => tr('{n}도', { n })} paint={HUES}
          onChange={(n) => live.move([n, sat, v])} onDone={(n) => done([n, sat, v])} onCancel={live.cancel}
        />
        {alpha !== undefined && <Alpha value={alpha} hex={hex} onChange={onAlpha} onDone={onAlphaDone} />}
      </div>
      <div className={s.code}>
        <span className={s.now} style={{ '--c': hex, '--a': `${alpha ?? 100}%` } as CSSProperties} aria-hidden />
        <Code value={hex} onDone={pick} />
        {onEyedropper && <IconButton size="sm" icon={Pipette} label={tr('그림에서 색 집기')} onClick={onEyedropper} />}
      </div>
      {!!swatches.length && <Swatches label={tr('기본 색')} list={swatches} now={hex} onPick={pick} />}
      {!!recent.length && <Swatches label={tr('최근에 쓴 색')} list={recent.map((c) => ({ value: c, label: same(c) }))} now={hex} onPick={pick} />}
    </div>
  )
}

const percent = (n: number): number => Math.round(n * 100)
const unit = (n: number): number => Math.min(1, Math.max(0, n))
/** 채도(가로)와 밝기(세로) 판. ←→는 채도, ↑↓는 밝기를 1%씩, Shift는 10%씩 */
interface PlaneProps { value: Hsv; onChange: (c: Hsv) => void; onDone: (c: Hsv) => void; onCancel: () => void }
function Plane({ value: [h, sat, v], onChange, onDone, onCancel }: PlaneProps): ReactElement {
  const held = useRef<{ box: DOMRect; to: Hsv } | null>(null)
  const at = (e: PointerEvent, box: DOMRect): Hsv => [h, unit((e.clientX - box.left) / box.width), unit(1 - (e.clientY - box.top) / box.height)]
  const onDown = (e: PointerEvent<HTMLDivElement>): void => {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const box = e.currentTarget.getBoundingClientRect()
    held.current = { box, to: at(e, box) }
    onChange(held.current.to)
  }
  const onMove = (e: PointerEvent<HTMLDivElement>): void => {
    if (!held.current) return
    held.current.to = at(e, held.current.box)
    onChange(held.current.to)
  }
  const onUp = (): void => {
    const d = held.current
    held.current = null
    if (d) onDone(d.to)
  }
  const stop = (): void => { if (held.current) onCancel(); held.current = null }
  const onKey = (e: KeyboardEvent): void => {
    const step = pace({ shiftKey: e.shiftKey, altKey: false }) / 100
    const to = { ArrowLeft: [sat - step, v], ArrowRight: [sat + step, v], ArrowUp: [sat, v + step], ArrowDown: [sat, v - step] }[e.key]
    if (!to) return
    e.preventDefault()
    e.stopPropagation()
    onDone([h, unit(to[0]!), unit(to[1]!)])
  }
  return (
    <div
      role="slider" tabIndex={0} className={s.plane} aria-label={tr('채도와 밝기')}
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent(sat)} aria-valuetext={tr('채도 {percent}%, 밝기 {percent2}%', { percent: percent(sat), percent2: percent(v) })}
      style={{ '--h': h, '--x': `${sat * 100}%`, '--y': `${(1 - v) * 100}%`, '--c': toHex([h, sat, v]) } as CSSProperties}
      onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={stop} onLostPointerCapture={stop} onKeyDown={onKey}
    ><i /></div>
  )
}
function Alpha({ value, hex, onChange, onDone }: { value: number; hex: string; onChange?: (v: number) => void; onDone?: (v: number) => void }): ReactElement {
  const live = useLive(value, onChange, onDone)
  const paint = `linear-gradient(90deg, transparent, ${hex}), ${CHECKS}`
  return (
    <Bar
      label={tr('투명도')} min={0} max={100} value={live.value} text={(n) => `${n}%`} paint={paint}
      onChange={live.move} onDone={live.done} onCancel={live.cancel}
    />
  )
}
/** 색 번호. Enter를 누르거나 칸을 나가면 바뀐다. 색이 아니면 원래대로 돌아간다 */
function Code({ value, onDone }: { value: string; onDone: (hex: string) => void }): ReactElement {
  const [text, setText] = useState<string | null>(null)
  const bad = text !== null && !readHex(text)
  // 판에서 색을 바꾸면 적던 것을 버린다
  // biome-ignore lint/correctness/useExhaustiveDependencies: 색이 바뀔 때만
  useEffect(() => setText(null), [value])
  const accept = (): void => {
    const hex = readHex(text ?? '')
    setText(null)
    if (hex && hex !== value) onDone(hex)
  }
  return (
    <input
      className={s.hex} value={text ?? value.toUpperCase()} aria-label={tr('색 번호')} aria-invalid={bad} spellCheck={false} autoComplete="off" maxLength={9}
      onFocus={(e) => e.target.select()} onChange={(e) => setText(e.target.value)} onBlur={accept}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.stopPropagation(); accept() }
        if (e.key === 'Escape' && text !== null) { e.stopPropagation(); setText(null) }
      }}
    />
  )
}
function Swatches({ label, list, now, onPick }: { label: string; list: readonly Swatch[]; now: string; onPick: (hex: string) => void }): ReactElement {
  return (
    // biome-ignore lint/a11y/useSemanticElements: fieldset은 격자로 놓이지 않는 브라우저 기본 여백과 이름표를 갖는다
    <div role="group" aria-label={label} className={s.swatches}>
      {list.map((c) => (
        <Tooltip key={c.value} label={tr(c.label)}>
          <button
            type="button" className={s.swatch} style={{ '--c': c.value } as CSSProperties}
            aria-label={tr(c.label)} aria-pressed={c.value.toLowerCase() === now} onClick={() => onPick(c.value)}
          />
        </Tooltip>
      ))}
    </div>
  )
}

export interface ColorFieldProps extends ColorPickerProps {
  /** 화면 낭독기가 읽는 이름. 뒤에 색 번호가 붙는다 */
  label: string
  /** 색 번호를 함께 적는다 */
  showCode?: boolean
  /** 고르기가 열릴 쪽 */
  side?: 'top' | 'bottom' | 'left' | 'right'
  className?: string
}
/** 지금 색을 보이는 단추. 누르면 고르기가 열린다 */
export function ColorField({ label, className, side, showCode, ...p }: ColorFieldProps): ReactElement {
  return (
    <Popover
      side={side} width={232} className={s.pop}
      trigger={
        <button type="button" className={cx(s.field, className)} aria-label={`${label} ${p.value.toUpperCase()}`}>
          <span className={s.now} style={{ '--c': p.value, '--a': `${p.alpha ?? 100}%` } as CSSProperties} />
          {showCode && <span>{p.value.toUpperCase()}</span>}
        </button>
      }
    ><ColorPicker {...p} /></Popover>
  )
}
