/** 그림 위 오른쪽에 뜨는 판. 효과의 값이나 이어 붙이기처럼, 끝내거나 그만둘 때까지 떠 있다 */
import { type ReactElement, type ReactNode, useLayoutEffect, useRef } from 'react'
import { byHand, play } from '../../../../lib/motion'
import { Panel, type PanelProps } from '../../../../ui/tool'
import s from './effect.module.css'

interface SidePanelProps extends Pick<PanelProps, 'title' | 'icon' | 'actions'> {
  /** 바뀌면 다른 판으로 보고 다시 나타난다 */
  id: string
  /** 처음에 초점을 둘 것 */
  first: string
  /** 아래의 단추 */
  foot: ReactNode
  children: ReactNode
}
export function SidePanel({ id, first, foot, title, children, ...p }: SidePanelProps): ReactElement {
  const box = useRef<HTMLDivElement>(null)
  // biome-ignore lint/correctness/useExhaustiveDependencies: 다른 판이 될 때만 움직인다
  useLayoutEffect(() => {
    if (box.current && byHand()) play(box.current, [{ opacity: 0, scale: '0.96' }, { opacity: 1, scale: '1' }])
    box.current?.querySelector<HTMLElement>(first)?.focus({ focusVisible: !byHand() })
  }, [id])
  return (
    <div ref={box} className={s.side} data-float role="dialog" aria-label={title}>
      <Panel title={title} className={s.panel} foot={<div className={s.foot}>{foot}</div>} {...p}><div className={s.body}>{children}</div></Panel>
    </div>
  )
}
