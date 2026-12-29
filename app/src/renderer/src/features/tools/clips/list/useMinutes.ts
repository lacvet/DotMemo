/** 남은 분. 그릴 때의 시각으로 세도록 30초마다 다시 그린다 */
import { useEffect, useState } from 'react'

export function useClock(): number {
  const [, tick] = useState(0)
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 30_000)
    return () => clearInterval(id)
  }, [])
  return Date.now()
}
export const minutesLeft = (until: number, now: number): number => Math.max(1, Math.ceil((until - now) / 60_000))
