/** 클립보드 모음의 창. 회사가 막았으면 까닭, 꺼져 있으면 켜는 화면, 켜져 있으면 목록. 바깥을 누르거나 Esc를 누르면 닫는다 */
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { type ReactElement, useEffect } from 'react'
import { api } from '../../../lib/api'
import { toastError } from '../../../lib/toast'
import { Blocked } from './Blocked'
import { Enable } from './Enable'
import { ListWindow } from './list/ListWindow'
import s from './clips.module.css'

export const close = (): void => void api.clips.close().catch(toastError)

export function Panel(): ReactElement | null {
  const client = useQueryClient()
  const { data } = useQuery({ queryKey: ['clips', 'state'], queryFn: () => api.clips.state(), staleTime: 0 })
  // 작은 그림은 번호마다 그대로라 다시 읽지 않는다
  useEffect(() => api.on('tool:changed', () => void client.invalidateQueries({ queryKey: ['clips'], predicate: (q) => q.queryKey[1] !== 'thumb' })), [client])
  useEffect(() => {
    // 확인 창이 떠 있으면 Esc는 그 창만 닫는다
    const esc = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !e.defaultPrevented && !e.isComposing && !document.querySelector('[role="alertdialog"], [data-ask]')) close()
    }
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [])
  if (!data) return null
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: 카드 바깥의 투명한 곳이다. 글쇠로는 Esc로 닫는다
    <div className={s.back} onPointerDown={(e) => { if (e.target === e.currentTarget) close() }}>
      {data.block ? <Blocked block={data.block} stored={data.stored} /> : data.on ? <ListWindow state={data} /> : <Enable canKeep={data.canKeep} />}
    </div>
  )
}
