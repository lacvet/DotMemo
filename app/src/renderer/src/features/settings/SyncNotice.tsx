/** 두 컴퓨터 맞추기의 알림. 켤 때부터 듣는다. 설정은 SyncFolder.tsx에 있다 */
import { useQuery } from '@tanstack/react-query'
import { useEffect, useState, type ReactElement } from 'react'
import { CircleAlert, X } from 'lucide-react'
import type { SyncJoined } from '../../../../shared/types'
import { api } from '../../lib/api'
import { dayTime } from '../../lib/format'
import { queryClient } from '../../lib/queries'
import { useUi } from '../../lib/store'
import { toast } from '../../lib/toast'
import { Button, IconButton } from '../../ui'
import b from './backup.module.css'
import { sentences, tr } from '../../../../shared/i18n'
import { num } from '../../../../shared/i18n/dates'

export const KEY = ['sync']
export const openEntry = (id: string): void => useUi.getState().openEntry(id)

/** 상태를 받아 두고, 충돌 사본이 생기면 주 창에서 알린다 */
export function useSyncEvents(isMain: boolean): void {
  useEffect(() => api.on('sync:changed', (x) => queryClient.setQueryData(KEY, x)), [])
  useEffect(() => api.on('sync:conflict', (list) => {
    const [first] = list
    if (first && isMain) toast(list.length > 1 ? tr('두 컴퓨터에서 다르게 고친 것 {n}개를 사본으로 남겼습니다.', { n: list.length }) : tr('두 컴퓨터에서 다르게 고쳤습니다: {title}', { title: first.title }), { label: tr('열기'), run: () => openEntry(first.id) })
  }), [isMain])
  useEffect(() => api.on('sync:joined', (j) => {
    if (isMain) toast(joinedText(j), j.kept ? { label: tr('보기'), run: () => useUi.getState().showDialog('settings', 'data') } : undefined)
  }), [isMain])
}
export const joinedText = ({ entries, kept }: SyncJoined): string => {
  const got = entries ? tr('기록 {entries}개를 받았습니다.', { entries: num(entries) }) : ''
  if (!kept) return got
  const n = num(kept)
  return entries
    ? sentences(got, tr('{n}개는 양쪽 내용이 달라 나중에 고친 쪽을 쓰고, 다른 쪽은 버전 기록에 남겼습니다.', { n }))
    : tr('기록 {n}개는 양쪽 내용이 달라 나중에 고친 쪽을 쓰고, 다른 쪽은 버전 기록에 남겼습니다.', { n })
}

/** 맞추기가 오래 멈춰 있으면 화면 위에 알린다. 다시 맞춰지면 사라진다 */
export function SyncNotice(): ReactElement | null {
  const { data } = useQuery({ queryKey: KEY, queryFn: () => api.sync.state() })
  const [closed, setClosed] = useState('')
  const x = data?.stalled
  if (!x || x.message === closed) return null
  return (
    <div className={b.notice} role="alert">
      <CircleAlert size={16} />
      <span>{tr('두 컴퓨터 맞추기가 멈췄습니다. {message}', { message: x.message })}
        {data.pending > 0 && tr(' 올리지 못한 변경이 {pending}개 있습니다.', { pending: num(data.pending) })}
        {x.lastAt && tr(' 마지막으로 맞춘 때: {dayTime}', { dayTime: dayTime(x.lastAt) })}
      </span>
      <Button size="sm" onClick={() => useUi.getState().showDialog('settings', 'data')}>{tr('설정 열기')}</Button>
      <IconButton icon={X} size="sm" label={tr('닫기')} onClick={() => setClosed(x.message)} />
    </div>
  )
}
