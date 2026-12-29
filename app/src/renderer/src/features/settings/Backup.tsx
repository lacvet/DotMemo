/** 백업·복원과 데이터베이스 점검 */
import { useQuery } from '@tanstack/react-query'
import { FileArchive, MoreHorizontal } from 'lucide-react'
import { useState, type ReactElement } from 'react'
import type { BackupPreview } from '../../../../shared/types'
import { api, type BackupInfo, type ImportReport } from '../../lib/api'
import { fileSize, friendlyTime } from '../../lib/format'
import { queryClient } from '../../lib/queries'
import { useUi } from '../../lib/store'
import { toast, toastError } from '../../lib/toast'
import { Button, confirm, Dialog, EmptyState, IconButton, Menu } from '../../ui'
import { flushEditors } from '../editor'
import { BACKUP_KIND, BackupState, SecondDir } from './BackupNotice'
import { SealBackup, withPassword } from './BackupPassword'
import { PickEntries } from './PickEntries'
import { Frame, ProgressBar, ReportView, useBusy, useProgress, type Close } from './parts'
import bs from './backup.module.css'
import s from './settings.module.css'
import { tr } from '../../../../shared/i18n'
import { num } from '../../../../shared/i18n/dates'

export function Maintenance(): ReactElement {
  const [busy, run] = useBusy()
  const [result, setResult] = useState<{ step: string; ok: boolean; message: string }[] | null>(null)
  const progress = useProgress(busy)
  return (
    <div className={s.stackSm}>
      <div><Button size="sm" disabled={busy} onClick={() => void run(async () => setResult(await api.backup.runMaintenance()))}>{busy ? tr('점검하는 중…') : tr('점검하기')}</Button></div>
      {result?.map((r) => <span key={r.step} className={r.ok ? s.muted : s.error}>{r.step}: {r.message}</span>)}
      {/* 점검하는 동안 저장하면 앱이 잠깐 멈추므로 편집을 막는다 */}
      {busy && (
        <Dialog title={tr('데이터베이스를 점검하는 중')} width={420} onClose={() => {}}>
          <div className={s.stackSm}>
            <ProgressBar progress={progress} label={tr('점검하는 중')} />
            <p className={s.muted}>{tr('금방 끝납니다. 끝날 때까지 기록을 고칠 수 없습니다.')}</p>
          </div>
        </Dialog>
      )}
    </div>
  )
}

const count = (n: number): string => tr('{n}개', { n: num(n) })
/** 복원 확인 창의 설명 */
export function restoreMessage(name: string, { now, backup }: BackupPreview): string {
  const lines = [backup.merges ? tr('지금 기록 {entries}, 백업 {entries2}', { entries: count(now.entries), entries2: count(backup.entries) }) : tr('기록: 지금 {entries} → 백업 {entries2} (휴지통 포함)', { entries: count(now.entries), entries2: count(backup.entries) })]
  if (backup.includesAttachments) lines.push(backup.merges ? tr('첨부: 백업 {attachments}', { attachments: count(backup.attachments) }) : tr('첨부: 지금 {attachments} → 백업 {attachments2}', { attachments: count(now.attachments), attachments2: count(backup.attachments) }))
  else lines.push(tr('첨부: 백업에 없어 지금 것을 그대로 둡니다'))
  if (backup.videos) lines.push(tr('동영상 프로젝트: 백업 {videos}를 더합니다. 지금 있는 것은 지우거나 바꾸지 않습니다', { videos: count(backup.videos) }))
  if (backup.includesAttachments) lines.push(tr('그림 주석: 합친 그림만 백업에 있어, 다시 고치지 못하는 주석이 생길 수 있습니다'))
  const less = !backup.merges && now.entries - backup.entries >= 10 && backup.entries < now.entries / 2 ? tr('백업의 기록이 지금보다 훨씬 적습니다. 맞는 백업인지 확인하세요.\n\n') : ''
  const what = backup.merges ? tr('구버전 백업입니다. 지금 기록은 그대로 두고 없는 기록만 추가합니다.') : tr('지금 기록이 백업의 내용으로 모두 바뀝니다. 복원하기 전에 지금 상태를 안전 백업으로 남깁니다.')
  return `${name}\n\n${lines.join('\n')}\n\n${less}${what}`
}

const useBackups = (): BackupInfo[] | undefined => useQuery({ queryKey: ['backups'], queryFn: () => api.backup.list(), refetchOnMount: 'always' }).data
const refresh = (): Promise<void> => queryClient.invalidateQueries({ queryKey: ['backups'] })
/** 저장 창에서 취소하면 false */
async function createBackup(password?: string): Promise<boolean> {
  await flushEditors()
  const b = await api.backup.create(undefined, password)
  if (b) toast(b.sealed ? tr('암호를 걸어 백업했습니다: {fileName}', { fileName: b.fileName }) : tr('백업했습니다: {fileName}', { fileName: b.fileName }), { label: tr('폴더 열기'), run: () => void api.app.showInFolder(b.path) })
  if (b?.missedVideos) toastError(tr('동영상 프로젝트 {missedVideos}개는 읽지 못해 백업에 넣지 못했습니다.', { missedVideos: b.missedVideos }))
  await refresh()
  return !!b
}

/** 설정의 백업 분류 맨 위: 마지막 백업과 바로 하기 */
export function BackupNow(): ReactElement {
  const list = useBackups()
  const [busy, run] = useBusy()
  const progress = useProgress(busy)
  return (
    <div className={s.stackSm}>
      {list && <BackupState list={list} />}
      {busy && <ProgressBar progress={progress} label={tr('백업하는 중')} />}
      <div className={s.inline}>
        <Button size="sm" disabled={busy} onClick={() => void run(() => createBackup())}>{tr('지금 백업…')}</Button>
        <Button size="sm" onClick={() => useUi.getState().showDialog('backup')}>{tr('백업 목록과 복원…')}</Button>
      </div>
    </div>
  )
}

export function BackupDialog({ onClose }: Close): ReactElement {
  const list = useBackups()
  const [busy, run] = useBusy()
  const [report, setReport] = useState<ImportReport | null>(null)
  const [picking, setPicking] = useState<BackupInfo | null>(null)
  const [sealing, setSealing] = useState(false)
  const progress = useProgress(busy)
  const restore = (path: string, name: string): Promise<void> =>
    run(async () => {
      await flushEditors()
      const seen = await withPassword(name, (password) => api.backup.preview(path, password))
      if (!seen || !(await confirm({ title: tr('이 백업으로 복원할까요?'), message: restoreMessage(name, seen.value), confirmLabel: tr('복원'), danger: true }))) return
      await flushEditors()
      setReport(await api.backup.restore(path, seen.password))
      await refresh()
    })
  const pick = (): Promise<void> =>
    run(async () => {
      const [path] = await api.app.pickFile({ title: tr('복원할 백업 파일을 고르세요') })
      if (path) await restore(path, path.split(/[\\/]/).at(-1)!)
    })
  const remove = (b: BackupInfo): Promise<void> =>
    run(async () => {
      if (!(await confirm({ title: tr('이 백업을 지울까요?'), message: `${b.fileName}\n\n${b.copy ? tr('두 곳에 저장한 파일을 모두 지웁니다. 지운 백업은 되돌릴 수 없습니다.') : tr('지운 백업은 되돌릴 수 없습니다.')}`, confirmLabel: tr('지우기'), danger: true }))) return
      await api.backup.remove(b.path)
      await refresh()
    })
  const check = (b: BackupInfo): Promise<void> =>
    run(async () => {
      if (await withPassword(b.fileName, (password) => api.backup.check(b.path, password))) toast(tr('이상이 없습니다: {fileName}', { fileName: b.fileName }))
    })

  if (sealing) return <SealBackup create={createBackup} onBack={() => setSealing(false)} onClose={onClose} />
  if (picking) return <PickEntries backup={picking} onBack={() => setPicking(null)} onClose={onClose} />
  if (report)
    return (
      <Frame title={tr('복원했습니다')} onClose={onClose} width={520} footer={<Button variant="primary" onClick={onClose}>{tr('확인')}</Button>}>
        <ReportView report={report} />
      </Frame>
    )
  return (
    <Frame
      title={tr('백업 및 복원')}
      onClose={onClose}
      width={680}
      height={560}
      footer={<><Button variant="ghost" onClick={() => useUi.getState().showDialog('settings', 'backup')}>{tr('자동 백업 설정')}</Button><Button disabled={busy} onClick={() => void pick()}>{tr('파일에서 복원…')}</Button><Button disabled={busy} onClick={() => setSealing(true)}>{tr('암호 걸고 백업…')}</Button><Button variant="primary" disabled={busy} onClick={() => void run(() => createBackup())}>{tr('지금 백업…')}</Button></>}
    >
      {busy && <div style={{ paddingBottom: 12 }}><ProgressBar progress={progress} label={tr('처리하는 중')} /></div>}
      {list && <BackupState list={list}><SecondDir label /></BackupState>}
      {list && !list.length && <EmptyState icon={FileArchive} title={tr('백업이 없습니다')}><span className={s.muted}>{tr('‘지금 백업’을 누르면 기록, 첨부, 설정을 파일 하나로 저장합니다.')}</span></EmptyState>}
      {list?.map((b) => (
        <div key={b.path} className={s.line}>
          <div className={s.lineText}>
            <span>{friendlyTime(b.createdAt)}</span>
            <small className="truncate" title={b.path}>{b.broken && <span className={bs.bad}>{tr('읽을 수 없음 ·')}{' '}</span>}{b.second && tr('두 번째 위치 · ')}{b.computer ? tr('{computer}의 {kind}', { computer: b.computer, kind: tr(BACKUP_KIND[b.kind]) }) : tr(BACKUP_KIND[b.kind])}{b.sealed && tr(' · 암호 걸림')}{b.copy && tr(' · 두 곳에 저장됨')} · {fileSize(b.size)}{b.format === 'legacy' ? tr(' · 구버전 형식') : ''} · {b.fileName}</small>
          </div>
          <Button size="sm" disabled={busy || b.broken} onClick={() => void restore(b.path, b.fileName)}>{tr('복원')}</Button>
          <Menu align="end" trigger={<IconButton icon={MoreHorizontal} size="sm" label={tr('더 보기')} />} items={[...(b.broken ? [] : [{ label: tr('기록 골라 되살리기'), onSelect: () => setPicking(b) }]), { label: tr('폴더에서 보기'), onSelect: () => void run(() => api.app.showInFolder(b.path)) }, { label: tr('검사하기'), onSelect: () => void check(b) }, { label: tr('지우기'), danger: true, onSelect: () => void remove(b) }]} />
        </div>
      ))}
    </Frame>
  )
}
