/** 도구의 최근 작업을 읽는다. 계약은 shared/tools/works.ts에 있다 */
import { useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import type { WorkItem } from '../../../../../shared/tools/works'
import { api } from '../../../lib/api'

const KEY = ['works']
/** 파일은 앱 밖에서도 옮겨지므로 창으로 돌아올 때마다 다시 본다 */
export function useWorks(enabled = true): UseQueryResult<WorkItem[]> {
  const client = useQueryClient()
  useEffect(() => api.on('works:changed', () => void client.invalidateQueries({ queryKey: KEY })), [client])
  return useQuery({ queryKey: KEY, queryFn: () => api.works.list(), enabled, staleTime: 0, refetchOnWindowFocus: true })
}
/** 첫 화면을 그리고 한가해지면 true. 첫 화면이 뜨는 데 끼어들지 않을 것을 그 뒤에 읽는다 */
export function useLater(): boolean {
  const [later, setLater] = useState(false)
  useEffect(() => {
    const id = requestIdleCallback(() => setLater(true), { timeout: 500 })
    return () => cancelIdleCallback(id)
  }, [])
  return later
}
/** 작은 그림. 파일이 바뀌면 새로 읽는다 */
export const usePicture = (w: WorkItem): string | null | undefined =>
  useQuery({ queryKey: ['work-picture', w.id, w.version], queryFn: () => api.works.picture(w.id), enabled: !w.lost }).data
/** 도구마다 저장하는 폴더. 설정에서 바꾸면 이름이 'settings'로 시작하는 것을 함께 다시 읽는다 */
export const useDirs = (): Record<string, string> | undefined =>
  useQuery({ queryKey: ['settings', 'work-dirs'], queryFn: () => api.works.dirs(), staleTime: 0 }).data
