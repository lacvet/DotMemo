/** 값을 많이 쓰는 동안 저장 알림마다 목록·개수·태그를 다시 읽지 않게 모아 두고, 끝나면 한 번만 읽는다 */
import type { InvalidateQueryFilters } from '@tanstack/react-query'
import { create } from 'zustand'
import { queryClient } from '../../../lib/queries'

const useCount = create<{ n: number }>()(() => ({ n: 0 }))
export const useHeld = (): boolean => useCount((x) => x.n > 0)
export const isHeld = (): boolean => useCount.getState().n > 0

const invalidate = queryClient.invalidateQueries
const waiting = new Map<string, InvalidateQueryFilters | undefined>()
export async function hold<R>(work: () => Promise<R>): Promise<R> {
  if (!isHeld())
    queryClient.invalidateQueries = async (filters?: InvalidateQueryFilters) => void waiting.set(JSON.stringify(filters?.queryKey ?? null), filters)
  useCount.setState((x) => ({ n: x.n + 1 }))
  try {
    return await work()
  } finally {
    useCount.setState((x) => ({ n: x.n - 1 }))
    if (!isHeld()) {
      queryClient.invalidateQueries = invalidate
      const list = [...waiting.values()]
      waiting.clear()
      for (const f of list) void queryClient.invalidateQueries(f)
    }
  }
}
