/** 무엇을 짚는 진한 말풍선. 짚는 것이 옮겨 가거나 창의 크기가 바뀌면 따라간다 */
import { type CSSProperties, type ReactElement, type ReactNode, useLayoutEffect, useRef, useState } from 'react'
import { type Box, type Placed, placeTip, type Side } from './place'
import s from './tour.module.css'

/** 자리를 재기 전. visibility로 숨기면 그 사이에 단추가 초점을 받지 못한다 */
const UNPLACED: CSSProperties = { opacity: 0 }

/** 짚는 것의 자리. 보이지 않으면 null */
export function boxOf(e: Element | null, pad: number): Box | null {
  const b = e?.getBoundingClientRect()
  return b?.width && b.height ? { x: b.left - pad, y: b.top - pad, w: b.width + pad * 2, h: b.height + pad * 2 } : null
}
interface Props {
  at(): Element | null
  side: Side
  /** 짚는 것에서 둘레를 얼마나 넓혀 잡을지 (px) */
  pad?: number
  /** 짚는 것만 밝게 두고 나머지를 어둡게 한다 */
  spot?: boolean
  label: string
  role?: 'dialog' | 'group'
  children: ReactNode
}
export function Tip({ at, side, pad = 0, spot, label, role = 'group', children }: Props): ReactElement {
  const tip = useRef<HTMLElement>(null)
  const find = useRef(at)
  find.current = at
  const [now, setNow] = useState<{ to: Box; put: Placed } | null>(null)
  // biome-ignore lint/correctness/useExhaustiveDependencies: 내용이 바뀌면 크기도 바뀌므로 다시 잰다
  useLayoutEffect(() => {
    const read = (): void => {
      const to = boxOf(find.current(), pad)
      const { offsetWidth: w, offsetHeight: h } = tip.current!
      if (to) setNow({ to, put: placeTip(to, { w, h }, side, { w: innerWidth, h: innerHeight }) })
    }
    read()
    const watch = new ResizeObserver(read)
    watch.observe(document.documentElement)
    const e = find.current()
    if (e) watch.observe(e)
    return () => watch.disconnect()
  }, [label, side, pad])
  const px = (n: number): string => `${n}px`
  return (
    <>
      {spot && now && (
        <div className={s.spot} aria-hidden="true" style={{ translate: `${px(now.to.x)} ${px(now.to.y)}`, width: px(now.to.w), height: px(now.to.h) }} />
      )}
      <section
        ref={tip} className={s.tip} role={role} aria-label={label} data-float={role === 'group' || undefined} data-side={now?.put.side}
        style={now ? { translate: `${px(now.put.x)} ${px(now.put.y)}`, '--point': px(now.put.point) } as CSSProperties : UNPLACED}
      >
        {children}
      </section>
    </>
  )
}
