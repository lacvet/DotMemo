/** 화면 안내. 한 번에 한 곳만 짚고, 몇 번째인지 보이고, 언제든 건너뛴다 */
import { type ReactElement, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Kbd } from '../../../../ui'
import type { Side } from './place'
import { boxOf, Tip } from './Tip'
import s from './tour.module.css'
import { type Msg, tr } from '../../../../../../shared/i18n'

export interface Stop {
  /** 짚을 것을 찾는 CSS 선택자. 지금 화면에 없으면 이 곳은 건너뛴다 */
  at: string
  /** 같은 것이 여럿이면 화면 낭독기가 읽는 이름으로 가린다 */
  name?: Msg
  side: Side
  title: Msg
  text: Msg
  /** 함께 알려 줄 글쇠와 그 이름 */
  keys?: readonly (readonly [key: string, name: Msg])[]
}
const find = (x: Stop): Element | null => [...document.querySelectorAll(x.at)].find((el) => !x.name || el.getAttribute('aria-label') === tr(x.name)) ?? null
export const stopsNow = (stops: readonly Stop[]): Stop[] => stops.filter((x) => boxOf(find(x), 0))

export function Tour({ stops, onEnd }: { stops: readonly Stop[]; onEnd(): void }): ReactElement | null {
  // 도는 동안 수가 바뀌지 않게 시작할 때 한 번만 고른다
  const [list] = useState(() => stopsNow(stops))
  const [at, setAt] = useState(0)
  const next = useRef<HTMLButtonElement>(null)
  const end = useRef(onEnd)
  end.current = onEnd
  const now = list[at]
  const go = (to: number): void => (list[to] ? setAt(to) : end.current())
  const keys = useRef<(e: KeyboardEvent) => void>(() => {})
  keys.current = (e) => {
    if (e.key === 'Escape') end.current()
    else if (e.key === 'ArrowRight') go(at + 1)
    else if (e.key === 'ArrowLeft') go(Math.max(0, at - 1))
    // 나머지 글쇠가 뒤의 편집기에 닿지 않게 한다. Tab, Enter, Space는 말풍선의 단추가 쓴다
    else if (['Tab', 'Enter', ' ', 'Shift'].includes(e.key)) return e.stopPropagation()
    e.preventDefault()
    e.stopPropagation()
    return undefined
  }
  useEffect(() => {
    if (!list.length) end.current()
    // 뒤의 화면은 보이기만 한다
    const root = document.getElementById('root')!
    root.inert = true
    const on = (e: KeyboardEvent): void => keys.current(e)
    window.addEventListener('keydown', on, true)
    return () => {
      root.inert = false
      window.removeEventListener('keydown', on, true)
    }
  }, [list])
  // biome-ignore lint/correctness/useExhaustiveDependencies: 다음 곳으로 갈 때마다 초점을 둔다
  useEffect(() => next.current?.focus({ preventScroll: true }), [at])
  if (!now) return null
  const last = at === list.length - 1
  return createPortal(
    <div className={s.layer}>
      <Tip at={() => find(now)} side={now.side} pad={6} spot role="dialog" label={tr('화면 안내 {n}/{n2}: {title}', { n: at + 1, n2: list.length, title: tr(now.title) })}>
        <strong>{tr(now.title)}</strong>
        <p>{tr(now.text)}</p>
        {now.keys && <p className={s.keys}>{now.keys.map(([k, name]) => <span key={k}><Kbd>{k}</Kbd>{tr(name)}</span>)}</p>}
        <footer>
          <span className={s.dots} aria-hidden="true">{list.map((x, i) => <i key={x.at} data-on={i <= at || undefined} />)}</span>
          {!last && <button type="button" onClick={() => end.current()}>{tr('건너뛰기')}</button>}
          <button ref={next} type="button" className={s.main} onClick={() => go(at + 1)}>{last ? tr('마치기') : tr('다음')}</button>
        </footer>
      </Tip>
    </div>,
    document.body
  )
}
