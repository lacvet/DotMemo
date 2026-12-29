/** 도구 막대, 도구 단추, 떠 있는 막대. 막대에는 Tab으로 한 번만 들어가고 안에서는 화살표로 옮긴다 */
import type { LucideIcon } from 'lucide-react'
import { useLayoutEffect, useRef, type ButtonHTMLAttributes, type KeyboardEvent, type ReactElement, type ReactNode, type Ref } from 'react'
import { cx } from '../../lib/format'
import { instant } from '../../lib/motion'
import { Glide, Tooltip } from '../index'
import { nextIn, type Way } from './rove'
import s from './toolbar.module.css'

export interface ToolButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icon: LucideIcon
  /** 말풍선이자 읽어 줄 이름 */
  label: string
  shortcut?: string
  /** 켜져 있는지. 켜고 끄는 단추가 아니면 주지 않는다 */
  pressed?: boolean
  /** 이름을 함께 적는 자리: 그림 아래, 그림 옆 */
  text?: 'below' | 'beside'
  /** 길게 적지 않을 때 단추에 적을 말. 없으면 label */
  short?: string
  /** 누르고 있거나 다시 누르면 비슷한 도구가 더 나온다는 표시 */
  more?: boolean
  /** 켜진 모양: 가득 칠하기(고른 도구), 옅게(붙이기처럼 여럿 켜는 것) */
  tone?: 'solid' | 'soft'
  size?: 'sm' | 'md'
  /** 말풍선이 나올 쪽 */
  side?: 'top' | 'bottom' | 'left' | 'right'
  ref?: Ref<HTMLButtonElement>
}
export function ToolButton(all: ToolButtonProps): ReactElement {
  const { icon: Icon, label, shortcut, pressed, text, short, more, tone = 'solid', size = 'md', side, className, ...p } = all
  const button = (
    <button
      type="button" data-tool aria-label={text && !short ? undefined : label} aria-pressed={pressed}
      data-text={text} data-tone={tone} data-size={size} data-more={more || undefined}
      className={cx(s.tool, className)} {...p}
    >
      <Icon size={size === 'sm' ? 15 : 17} />
      {text && <span>{short ?? label}</span>}
    </button>
  )
  return text && !shortcut && !short ? button : <Tooltip label={label} shortcut={shortcut} side={side}>{button}</Tooltip>
}
export const ToolDivider = (): ReactElement => <hr className={s.divider} />

const tools = (box: HTMLElement): HTMLButtonElement[] => [...box.querySelectorAll<HTMLButtonElement>('[data-tool]:not(:disabled)')]
/** Tab이 멈추는 단추를 하나로 줄인다: 초점이 있는 것, 멈추던 것, 고른 도구, 첫째 */
function settle(box: HTMLElement): void {
  const all = tools(box)
  const stop = all.find((b) => b === document.activeElement) ?? all.find((b) => b.dataset['stop'] !== undefined)
    ?? all.find((b) => b.matches('[data-tone="solid"][aria-pressed="true"]')) ?? all[0]
  for (const b of all) {
    b.tabIndex = b === stop ? 0 : -1
    if (b !== stop) delete b.dataset['stop']
    else if (b === document.activeElement) b.dataset['stop'] = ''
  }
}
export interface ToolBarProps {
  label: string
  direction?: 'row' | 'column'
  /** 도구를 몇 줄로 놓을지(세로 막대). 가름줄은 줄 전체를 차지한다 */
  columns?: number
  /** 고른 도구의 이름. 주면 바뀔 때 칠한 자리가 새 도구로 미끄러진다 */
  now?: string
  /** 판처럼 띄운다 */
  raised?: boolean
  className?: string
  children: ReactNode
}
export function ToolBar({ label, direction = 'row', columns = 1, now, raised, className, children }: ToolBarProps): ReactElement {
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { if (box.current) settle(box.current) })
  const onKey = (e: KeyboardEvent<HTMLDivElement>): void => {
    const from = e.target as HTMLElement
    // 막대 안의 숫자 칸과 미끄럼 막대는 화살표를 스스로 쓴다
    if (!box.current || from.dataset['tool'] === undefined || e.altKey || e.ctrlKey || e.metaKey) return
    const all = tools(box.current)
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : e.key.startsWith('Arrow') ? nextIn(all.map((b) => {
      const r = b.getBoundingClientRect()
      return { x: r.x, y: r.y, w: r.width, h: r.height }
    }), all.indexOf(from as HTMLButtonElement), e.key as Way) : null
    if (to === null) return
    e.preventDefault()
    e.stopPropagation()
    all[to]?.focus()
  }
  return (
    <div
      ref={box} role="toolbar" aria-label={label} aria-orientation={direction === 'column' ? 'vertical' : 'horizontal'} className={cx(s.bar, className)}
      data-direction={direction} data-raised={raised}
      style={direction === 'column' && columns > 1 ? { gridTemplateColumns: `repeat(${columns}, auto)` } : undefined}
      onKeyDown={onKey} onFocus={() => box.current && settle(box.current)}
    >
      {children}
      {now !== undefined && <Glide of={box} sig={now} to='[data-tool][aria-pressed="true"]' />}
    </div>
  )
}

/** 그림 위에 떠 있는 막대. 자주 하는 일이나 지금 하는 일의 안내와 단추를 담는다. 바깥은 position: relative여야 한다 */
export interface FloatBarProps { label: string; place?: 'top' | 'bottom'; className?: string; children: ReactNode }
export function FloatBar({ label, place = 'bottom', className, children }: FloatBarProps): ReactElement {
  return (
    <div ref={instant} className={cx(s.float, className)} data-place={place}>
      <ToolBar label={label} raised>{children}</ToolBar>
    </div>
  )
}
/** 떠 있는 막대에 적는 안내. 둘째 줄은 작고 옅다 */
export function BarNote({ children, sub }: { children: ReactNode; sub?: ReactNode }): ReactElement {
  return <p className={s.note}>{children}{sub && <small>{sub}</small>}</p>
}
