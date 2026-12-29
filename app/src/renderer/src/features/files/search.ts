/** 파일 결과를 받아 온다. 기록 결과와 따로 물어 늦게 와도 기록 줄이 움직이지 않는다 */
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { api, type FileHit, type SearchQuery } from '../../lib/api'

/** 새 말의 답이 올 때까지 앞의 것을 두는 시간과, 답이 없으면 없는 것으로 보는 시간 (ms) */
const KEEP = 300
const GIVE_UP = 1000
const NONE = { docs: 0, images: 0 }

export interface Files {
  hits: FileHit[]
  total: number
  /** 아직 읽지 않은 첨부. 그림은 자리를 비운 동안 읽어 '읽는 중'이라고 하지 않는다 */
  left: { docs: number; images: number }
  on: boolean
  /** 보이는 줄이 앞 말의 답이다. Enter로 열지 않는다 */
  stale: boolean
  /** 첫 답을 기다리는 중. 1초가 넘으면 기다리지 않는다 */
  pending: boolean
}

export function useFiles(request: SearchQuery, active: boolean): Files {
  const client = useQueryClient()
  useEffect(() => api.on('filesearch:changed', () => void client.invalidateQueries({ queryKey: ['search', 'files'] })), [client])
  const q = useQuery({ queryKey: ['search', 'files', request], queryFn: () => api.search.files(request), enabled: active, placeholderData: (p) => p, gcTime: 30_000 })
  const stale = active && q.isPlaceholderData
  const waiting = active && (q.isPlaceholderData || (q.isPending && !q.isError))
  const key = JSON.stringify(request)
  const [late, setLate] = useState<{ key: string; after: number }>({ key: '', after: 0 })
  useEffect(() => {
    if (!waiting) return
    const timers = [KEEP, GIVE_UP].map((ms) => setTimeout(() => setLate({ key, after: ms }), ms))
    return () => timers.forEach(clearTimeout)
  }, [key, waiting])
  const passed = late.key === key ? late.after : 0
  const data = active && !(stale && passed >= KEEP) ? q.data : undefined
  return {
    hits: data?.hits ?? [], total: data?.total ?? 0, left: data?.left ?? NONE, on: q.data?.on ?? true, stale,
    pending: waiting && passed < GIVE_UP
  }
}
