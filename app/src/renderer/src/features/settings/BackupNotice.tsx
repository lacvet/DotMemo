/** 백업이 잘되고 있는지: 셸 위의 알림 한 줄과, 설정과 백업 창이 함께 쓰는 상태 */
import { useQuery } from '@tanstack/react-query'
import { CircleAlert, Info, X } from 'lucide-react'
import { useEffect, useState, type ReactElement, type ReactNode } from 'react'
import type { BackupInfo, BackupStatus } from '../../../../shared/types'
import { api } from '../../lib/api'
import { cx, fileSize, friendlyTime } from '../../lib/format'
import { queryClient, useSettings } from '../../lib/queries'
import { useUi } from '../../lib/store'
import { toast, toastError } from '../../lib/toast'
import { Button, IconButton } from '../../ui'
import s from './backup.module.css'
import { type Msg, tr, trLater } from '../../../../shared/i18n'

const KEY = ['backupStatus']
export const BACKUP_KIND: Record<BackupInfo['kind'], Msg> = { manual: trLater('직접 만든 백업'), auto: trLater('자동 백업'), safety: trLater('안전 백업'), migration: trLater('변환 전 원본') }

function useBackupStatus(): BackupStatus | undefined {
  useEffect(() => api.on('backup:changed', (x) => {
    queryClient.setQueryData(KEY, x)
    void queryClient.invalidateQueries({ queryKey: ['backups'] })
  }), [])
  return useQuery({ queryKey: KEY, queryFn: () => api.backup.status(), refetchOnMount: 'always' }).data
}

const NOTICE: Record<NonNullable<BackupStatus['warning']>, (x: BackupStatus) => string> = {
  damaged: () => tr('데이터베이스가 손상되었습니다. 최근 백업으로 복원하세요.'),
  failing: (x) => tr('백업이 이어서 실패하고 있습니다. {reason}', { reason: x.reason ?? '' }),
  second: (x) => tr('두 번째 위치에 사흘 넘게 저장하지 못했습니다. {reason}', { reason: x.second?.reason ?? '' }),
  videos: (x) => tr('동영상 프로젝트 {missedVideos}개를 읽지 못해 사흘 넘게 백업에 넣지 못했습니다. ‘동영상 편집’에서 열리는지 확인하세요.', { missedVideos: x.missedVideos })
}
export function BackupNotice(): ReactElement | null {
  const status = useBackupStatus()
  const [closed, setClosed] = useState('')
  const settings = useSettings()
  // 닫은 뒤에도 이유가 달라지면 다시 알린다
  const id = status?.warning ? `${status.warning} ${(status.warning === 'second' ? status.second?.reason : status.reason) ?? ''}` : ''
  // 첨부가 있는데 자동 백업을 꺼 두었으면 한 번만 알린다
  if (status && !id && status.attachmentsUnsaved && settings['auto_backup_enabled'] !== 'true' && settings['v5_backup_hint_closed'] !== 'true')
    return (
      <div className={cx(s.notice, s.info)} role="status">
        <Info size={16} />
        <span>{tr('첨부 파일은 저절로 백업되지 않습니다. 자동 백업을 켜면 첨부까지 정한 때마다 저장합니다.')}</span>
        <Button size="sm" onClick={() => void enableAuto().catch(toastError)}>{tr('자동 백업 켜기')}</Button>
        <IconButton icon={X} size="sm" label={tr('닫기')} onClick={() => void api.settings.set('v5_backup_hint_closed', 'true').catch(toastError)} />
      </div>
    )
  if (!status || !id || id === closed) return null
  return (
    <div className={s.notice} role="alert">
      <CircleAlert size={16} />
      <span>{NOTICE[status.warning!](status)}</span>
      <Button size="sm" onClick={() => useUi.getState().showDialog('backup')}>{tr('백업 열기')}</Button>
      <IconButton icon={X} size="sm" label={tr('닫기')} onClick={() => setClosed(id)} />
    </div>
  )
}

async function enableAuto(): Promise<void> {
  await api.settings.setMany({ auto_backup_enabled: 'true', v5_backup_hint_closed: 'true' })
  await queryClient.invalidateQueries({ queryKey: KEY })
  toast(tr('자동 백업을 켰습니다. 잠시 뒤 첫 백업을 만듭니다.'))
}

/** list: 상태를 적기 전에 만든 백업도 마지막 백업으로 보여 준다 */
export function BackupState({ list, children }: { list: BackupInfo[]; children?: ReactNode }): ReactElement | null {
  const status = useBackupStatus()
  const settings = useSettings()
  // 회사 정책이 녹화를 껐으면 읽지 못한다
  const recorded = useQuery({ queryKey: ['recorded'], queryFn: () => api.record.list().catch(() => []), refetchOnMount: 'always' }).data
  const videos = useQuery({ queryKey: ['video', 'count'], queryFn: () => api.video.count().catch(() => 0), refetchOnMount: 'always' }).data
  if (!status) return null
  const newest = list.find((b) => !b.broken && !b.computer && b.kind !== 'migration')
  const last = status.lastAt && (!newest || status.lastAt >= newest.createdAt) ? { at: status.lastAt, kind: status.lastKind } : newest && { at: newest.createdAt, kind: newest.kind }
  return (
    <div className={s.state}>
      <div><span>{last ? tr('마지막 백업: {friendlyTime}{x}', { friendlyTime: friendlyTime(last.at), x: last.kind ? ` · ${tr(BACKUP_KIND[last.kind])}` : '' }) : list.length ? tr('쓸 수 있는 백업이 없습니다.') : tr('아직 만든 백업이 없습니다.')}</span></div>
      {status.reason && <div className={s.bad}><span>{status.failedAt && status.warning !== 'damaged' ? tr('{friendlyTime}에 실패: ', { friendlyTime: friendlyTime(status.failedAt) }) : ''}{status.reason}</span></div>}
      {status.fallback && <div className={s.bad}><span>{tr('자동 백업 폴더를 쓸 수 없어 데이터 폴더에 저장했습니다. 폴더가 연결되어 있는지 확인하세요.')}</span></div>}
      {status.missedVideos > 0 && <div className={s.bad}><span>{tr('동영상 프로젝트 {missedVideos}개는 읽지 못해 마지막 백업에 넣지 못했습니다.', { missedVideos: status.missedVideos })}</span></div>}
      {status.attachmentsUnsaved && settings['auto_backup_enabled'] !== 'true' && <div><span>{tr('첨부는 자동으로 백업되지 않습니다. 자동 백업을 켜면 첨부까지 저장합니다.')}</span><Button size="sm" onClick={() => void enableAuto().catch(toastError)}>{tr('자동 백업 켜기')}</Button></div>}
      {!!recorded?.length && <div><span>{tr('녹화 파일 {n}개, {fileSize}는 백업에 들어 있지 않습니다. 남길 것은 \'녹화한 파일\'에서 파일로 저장하세요.', { n: recorded.length, fileSize: fileSize(recorded.reduce((n, f) => n + f.bytes, 0)) })}</span></div>}
      {!!videos && <div><span>{tr('동영상 프로젝트 {videos}개는 백업에 들어가지만, 프로젝트가 쓰는 원본 영상은 들어가지 않습니다. 원본은 따로 보관하세요.', { videos })}</span></div>}
      {children}
    </div>
  )
}

/** label: 이름과 설명을 함께 보인다. 설정에서는 줄의 이름이 대신한다 */
export function SecondDir({ label }: { label?: boolean }): ReactElement | null {
  const status = useBackupStatus()
  if (!status) return null
  const { second } = status
  const set = async (dir: string | null): Promise<void> => {
    queryClient.setQueryData(KEY, await api.backup.setSecondDir(dir))
    await queryClient.invalidateQueries({ queryKey: ['backups'] })
  }
  const pick = async (): Promise<void> => {
    const dir = await api.app.pickDirectory(tr('백업을 한 곳 더 저장할 폴더를 고르세요'))
    if (dir) await set(dir)
  }
  return (
    <div className={s.second}>
      {(label || second) && (
        <span>
          {label && tr('한 곳 더 저장')}
          {second ? <small className="truncate" title={second.dir}>{second.dir}</small> : <small>{tr('디스크가 고장 나도 남도록 외장 디스크나 NAS를 고르세요.')}</small>}
          {second && (second.reason ? <small className={s.bad}>{tr('두 번째 위치에 저장하지 못했습니다. {reason}', { reason: second.reason })}</small> : <small>{second.at ? tr('마지막 저장: {friendlyTime}', { friendlyTime: friendlyTime(second.at) }) : tr('복사하는 중입니다.')}</small>)}
        </span>
      )}
      <Button size="sm" onClick={() => void pick().catch(toastError)}>{second ? tr('바꾸기…') : tr('폴더 고르기…')}</Button>
      {second && <Button size="sm" variant="ghost" onClick={() => void set(null).catch(toastError)}>{tr('끄기')}</Button>}
    </div>
  )
}
