/** 미끄럼 막대. 화살표, PageUp·PageDown(열 칸), Home·End는 radix-ui가 맡고 여기서는 모양과 값의 흐름을 맡는다 */
import { Slider as RSlider } from 'radix-ui'
import { type CSSProperties, type KeyboardEvent, type ReactElement, type ReactNode, useRef } from 'react'
import { cx } from '../../lib/format'
import { useLive } from './live'
import { NumberBox } from './NumberField'
import s from './slider.module.css'
import { tr } from '../../../../shared/i18n'

export interface SliderProps {
  /** 화면 낭독기가 읽는 이름 */
  label: string
  value: number
  min: number
  max: number
  step?: number
  /** 색을 채우기 시작하는 값. 밝기처럼 가운데가 0인 것에 0을 준다. 없으면 왼쪽 끝 */
  origin?: number
  /** 손잡이를 두 번 누르면 돌아갈 값 */
  reset?: number
  /** 읽어 줄 말. 기본은 숫자 */
  text?: (v: number) => string
  /** 막대에 칠할 배경(색조, 투명도). 주면 채운 색을 그리지 않는다 */
  paint?: string
  disabled?: boolean
  className?: string
  /** 움직이는 동안. 한 프레임에 한 번만 부른다 */
  onChange?: (v: number) => void
  /** 손을 뗐을 때와 키를 누를 때마다 한 번 */
  onDone?: (v: number) => void
}
/** 막대가 쓰는 키. 도구의 단축키(레이어 옮기기 등)가 함께 듣지 않게 여기서 멈춘다 */
export const holdKeys = (e: KeyboardEvent): void => { if (/^(Arrow|Page|Home$|End$)/.test(e.key)) e.stopPropagation() }

/** onCancel: 끌던 것을 놓쳤거나 제자리에 놓았다. 끌기 전의 값으로 돌아간다 */
type BarProps = SliderProps & { onCancel: () => void }
/** 값을 스스로 갖지 않는 막대. Slider와 SliderRow가 함께 쓴다 */
export function Bar(p: BarProps): ReactElement {
  const { label, value, min, max, step = 1, origin, reset, text = String, paint, disabled, className, onChange, onDone, onCancel } = p
  /** held = 끄는 중, lost = 손을 떼기 전에 놓쳤다. 펜과 터치는 운영체제가 가로챌 수 있고, radix-ui는 그때도 끌던 값을 마친 값으로 알린다 */
  const grip = useRef<'held' | 'lost' | null>(null)
  const drop = (): void => { if (grip.current) grip.current = 'lost'; onCancel() }
  const at = (n: number): number => (max > min ? (Math.min(max, Math.max(min, n)) - min) / (max - min) : 0)
  /** 손잡이의 가운데. 손잡이가 양 끝에서 반만큼 안으로 들어오는 만큼 맞춘다 */
  const spot = (n: number): string => `calc(${at(n)} * (100% - var(--knob)) + var(--knob) / 2)`
  const from = origin ?? min
  const left = origin === undefined ? '0px' : spot(Math.min(from, value))
  const spots = { '--l': left, '--r': spot(Math.max(from, value)), '--from': spot(from), '--paint': paint }
  return (
    <RSlider.Root
      className={cx(s.slider, className)} min={min} max={max} step={step} value={[value]} disabled={disabled} data-paint={!!paint}
      // 기본값(edge-proportional)은 손잡이를 잡고 움직이는 순간 값이 손잡이 반만큼 튄다
      style={spots as CSSProperties} thumbAlignment="edge"
      onValueChange={([v]) => onChange?.(v!)} onValueCommit={([v]) => { if (grip.current !== 'lost') onDone?.(v!) }}
      onPointerDown={() => { grip.current = 'held' }} onPointerUp={() => { grip.current = null }}
      // 손을 뗀 뒤에도 온다. 그때는 마친 값을 이미 알렸거나(할 일이 없다) 제자리에 놓은 것이다
      onPointerCancel={drop} onLostPointerCapture={drop}
      onKeyDown={(e) => { if (grip.current === 'lost') grip.current = null; holdKeys(e) }}
    >
      <RSlider.Track className={s.track}>
        {!paint && <span className={s.fill} />}
        {origin !== undefined && origin > min && origin < max && <span className={s.from} />}
      </RSlider.Track>
      <RSlider.Thumb
        className={s.thumb} aria-label={label} aria-valuetext={text(value)} onDoubleClick={reset === undefined ? undefined : () => onDone?.(reset)}
      />
    </RSlider.Root>
  )
}
export function Slider({ value, onChange, onDone, ...p }: SliderProps): ReactElement {
  const live = useLive(value, onChange, onDone)
  return <Bar {...p} value={live.value} onChange={live.move} onDone={live.done} onCancel={live.cancel} />
}

export interface SliderRowProps extends Omit<SliderProps, 'paint' | 'text'> {
  /** 숫자 뒤에 붙는 말: '%', '초', 'px' */
  unit?: string
  /** 줄 끝에 둘 것(움직임 점 등). 없는 줄에 null을 주면 자리만 남아 막대의 길이가 다른 줄과 맞는다 */
  after?: ReactNode
}
/**
 * 이름, 막대, 숫자 칸이 한 줄에 있는 것. 숫자는 눌러 적거나 옆으로 끌어도 바뀐다. 이름을 두 번 누르면 처음 값으로 돌아간다.
 * 이름이 긴 판에서는 판에 `--name: 72px`처럼 정해 줄마다 막대의 자리를 맞춘다
 */
export function SliderRow({ value, onChange, onDone, unit = '', after, className, reset, ...p }: SliderRowProps): ReactElement {
  const live = useLive(value, onChange, onDone)
  const back = reset === undefined || p.disabled ? undefined : (): void => live.done(reset)
  return (
    <div className={cx(s.row, className)} data-disabled={p.disabled || undefined}>
      {/* 이름은 막대와 숫자 칸이 저마다 갖고 있다 */}
      <span className={s.name} aria-hidden onDoubleClick={back} title={back && tr('두 번 누르면 {reset}{unit}', { reset: reset ?? 0, unit: unit ?? '' })}>{p.label}</span>
      <Bar {...p} reset={reset} value={live.value} text={(v) => `${v}${unit}`} onChange={live.move} onDone={live.done} onCancel={live.cancel} />
      <NumberBox label={tr('{label} 숫자', { label: p.label })} value={live.value} live={live} min={p.min} max={p.max} step={p.step} unit={unit} disabled={p.disabled} quiet />
      {after !== undefined && <span className={s.after}>{after}</span>}
    </div>
  )
}
