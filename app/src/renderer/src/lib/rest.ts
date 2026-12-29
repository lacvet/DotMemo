/** 긴 목록은 화면에 보일 만큼만 먼저 그리고, 나머지는 그린 뒤에 나누어 그린다. 느린 PC에서도 화면이 바로 바뀐다 */
import { startTransition, useEffect, useState } from 'react'

/** 먼저 그리는 줄의 수. 큰 화면에 보이는 것보다 조금 많다 */
export const FIRST = 40
/** 목록이 처음 그려진 뒤에 true가 된다. ready: 보일 목록이 있다 */
export function useRest(ready: boolean): boolean {
  const [on, set] = useState(false)
  useEffect(() => {
    if (!ready || on) return
    let timer = 0
    const frame = requestAnimationFrame(() => { timer = window.setTimeout(() => startTransition(() => set(true))) })
    return () => { cancelAnimationFrame(frame); clearTimeout(timer) }
  }, [ready, on])
  return on
}
/** 묶음마다 지금 그릴 줄의 수. sizes: 묶음마다 다 그렸을 때의 줄 수 */
export function firstRows(sizes: readonly number[], room = FIRST): number[] {
  let left = room
  return sizes.map((n) => {
    const now = Math.min(n, left)
    left -= now
    return now
  })
}
