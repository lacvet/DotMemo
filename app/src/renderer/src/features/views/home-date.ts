/** 오늘 화면이 보고 있는 날짜. null이면 오늘이며, 자정이 지나면 저절로 새 날짜가 된다 */
import { useEffect, useState } from 'react'
import { create } from 'zustand'
import { localDate } from '../../lib/format'

export const useHomeDate = create<{ date: string | null; write: number }>()(() => ({ date: null, write: 0 }))
/** write를 주면 그날 일지에 바로 초점을 준다 */
export const showHomeDate = (date: string | null, write = false): void => useHomeDate.setState((x) => ({ date: date === localDate() ? null : date, write: write ? x.write + 1 : 0 }))

const read = (): string => { const d = new Date(); return `${localDate(d)} ${d.getHours() * 60 + d.getMinutes()}` }
/** 지금 날짜와 분. 화면이 떠 있는 동안 30초마다 확인하고, 바뀐 때만 다시 그린다 */
export function useNow(): { today: string; minutes: number } {
  const [now, setNow] = useState(read)
  useEffect(() => {
    const tick = (): void => setNow(read())
    const t = setInterval(tick, 30_000)
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', tick) }
  }, [])
  const [today, minutes] = now.split(' ') as [string, string]
  return { today, minutes: Number(minutes) }
}
