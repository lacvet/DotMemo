/**
 * 끄는 동안의 값은 부품이 스스로 갖는다. 부르는 쪽이 value를 바꾸지 않아도 손잡이와 숫자는 바로 따라오고,
 * onChange는 한 프레임에 한 번만 나간다. 손을 떼면 onDone이 한 번 나간다(되돌리기 한 단계로 적을 때).
 */
import { useCallback, useEffect, useRef, useState } from 'react'

export interface Live<T> { value: T; move: (v: T) => void; done: (v: T) => void; /** 끌던 것을 그만두고 처음 값으로 */ cancel: () => void }
export function useLive<T>(value: T, onChange?: (v: T) => void, onDone?: (v: T) => void): Live<T> {
  const [held, setHeld] = useState<{ v: T } | null>(null)
  const now = useRef({ value, onChange, onDone })
  useEffect(() => { now.current = { value, onChange, onDone } })
  const late = useRef<{ v: T } | null>(null)
  const frame = useRef(0)
  /** 끌기 전의 값 */
  const first = useRef<{ v: T } | null>(null)
  const send = useCallback((): void => {
    cancelAnimationFrame(frame.current)
    frame.current = 0
    const l = late.current
    late.current = null
    if (l) now.current.onChange?.(l.v)
  }, [])
  useEffect(() => () => cancelAnimationFrame(frame.current), [])
  const move = useCallback((v: T): void => {
    first.current ??= { v: now.current.value }
    setHeld({ v })
    late.current = { v }
    frame.current ||= requestAnimationFrame(send)
  }, [send])
  const done = useCallback((v: T): void => {
    late.current = { v }
    send()
    first.current = null
    setHeld(null)
    now.current.onDone?.(v)
  }, [send])
  const cancel = useCallback((): void => {
    if (first.current) late.current = first.current
    send()
    first.current = null
    setHeld(null)
  }, [send])
  return { value: held ? held.v : value, move, done, cancel }
}
