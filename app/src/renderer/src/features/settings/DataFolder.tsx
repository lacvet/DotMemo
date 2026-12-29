/** 데이터 폴더 보기와 바꾸기 */
import { useState, type ReactElement } from 'react'
import { EXISTING_DATA, SHARED_FOLDER, type DataDirMode, type ExistingData } from '../../../../main/platform/info'
import { api } from '../../lib/api'
import { fileSize, friendlyTime } from '../../lib/format'
import { toastError } from '../../lib/toast'
import { Button, Dialog } from '../../ui'
import { ProgressBar, usePlatformInfo, useProgress } from './parts'
import s from './settings.module.css'
import { tr } from '../../../../shared/i18n'
import { num } from '../../../../shared/i18n/dates'

/** 계약에는 없는 인자(대상 폴더에 데이터가 있을 때의 처리 방법, 동기화 폴더 허용)를 함께 보낸다 */
const changeDir = api.app.changeDataDir as Run extends (...a: infer A) => infer R ? (path: string, ...a: A) => R : never
const resetDir = api.app.resetDataDir as Run
type Run = (mode?: DataDirMode, allowShared?: boolean) => Promise<void>

export function DataFolder(): ReactElement {
  const info = usePlatformInfo()
  const [ask, setAsk] = useState<{ found: ExistingData; run: Run; allowShared: boolean } | null>(null)
  const [shared, setShared] = useState<{ dir: string; service: string; run: Run } | null>(null)
  const [state, setState] = useState<'idle' | 'moving' | 'restarting'>('idle')
  const progress = useProgress(state === 'moving')

  const start = async (run: Run, mode?: DataDirMode, allowShared = false): Promise<void> => {
    setAsk(null)
    setShared(null)
    setState('moving')
    try {
      await run(mode, allowShared)
      setState('restarting')
    } catch (e) {
      setState('idle')
      const m = e instanceof Error ? e.message : String(e)
      const rest = (head: string): string | null => (m.includes(head) ? m.slice(m.indexOf(head) + head.length) : null)
      const found = rest(EXISTING_DATA)
      const cloud = rest(SHARED_FOLDER)
      if (cloud) setShared({ ...(JSON.parse(cloud) as { dir: string; service: string }), run })
      else if (found) setAsk({ found: JSON.parse(found) as ExistingData, run, allowShared })
      else toastError(e)
    }
  }
  const pick = async (): Promise<void> => {
    const dir = await api.app.pickDirectory(tr('기록을 보관할 폴더를 고르세요'))
    if (dir) await start((...a) => changeDir(dir, ...a))
  }
  return (
    <div className={s.stackSm}>
      <span className={s.path}>{info?.dataDir}</span>
      <div className={s.inline}>
        <Button size="sm" onClick={() => void pick().catch(toastError)}>{tr('폴더 바꾸기…')}</Button>
        <Button size="sm" onClick={() => info && void api.app.showInFolder(info.dbPath).catch(toastError)}>{tr('폴더 열기')}</Button>
        {info?.isCustomDataDir && <Button size="sm" onClick={() => void start(resetDir)}>{tr('기본 위치로 되돌리기')}</Button>}
        {info && <span className={s.muted}>{tr('데이터베이스 {fileSize}', { fileSize: fileSize(info.dbSize) })}</span>}
      </div>
      {info?.sharedFolder && (
        <p className={s.warn} role="note">{tr('데이터 폴더가 {sharedFolder} 안에 있습니다. 두 컴퓨터에서 함께 열거나 앱을 켜 둔 채 동기화하면 기록이 사라질 수 있습니다. 기본 위치로 되돌리고 아래 ‘두 컴퓨터 맞추기’를 쓰세요.', { sharedFolder: info.sharedFolder })}</p>
      )}
      {shared && (
        <Dialog
          title={tr('여러 컴퓨터가 함께 쓰는 폴더입니다')}
          width={480}
          onClose={() => setShared(null)}
          footer={<><Button onClick={() => setShared(null)}>{tr('취소')}</Button><Button onClick={() => void start(shared.run, undefined, true)}>{tr('그래도 옮기기')}</Button><Button variant="primary" onClick={() => { setShared(null); void pick().catch(toastError) }}>{tr('다른 폴더 고르기')}</Button></>}
        >
          <div className={s.stackSm}>
            <span className={s.path}>{shared.dir}</span>
            <p>{tr('{service} 안에 있는 폴더입니다. 앱을 켜 둔 채 파일이 동기화되면 기록이 사라질 수 있습니다.', { service: shared.service })}</p>
            <p className={s.muted}>{tr('두 컴퓨터에서 같은 기록을 보려면 데이터 폴더는 그대로 두고 아래 ‘두 컴퓨터 맞추기’를 켜세요.')}</p>
          </div>
        </Dialog>
      )}
      {ask && (
        <Dialog
          title={tr('이 폴더에 이미 기록이 있습니다')}
          width={480}
          onClose={() => setAsk(null)}
          footer={<><Button onClick={() => setAsk(null)}>{tr('취소')}</Button><Button onClick={() => void start(ask.run, 'replace', ask.allowShared)}>{tr('지금 기록으로 바꾸기')}</Button><Button variant="primary" onClick={() => void start(ask.run, 'use', ask.allowShared)}>{tr('이 폴더의 기록 쓰기')}</Button></>}
        >
          <div className={s.stackSm}>
            <span className={s.path}>{ask.found.dir}</span>
            <p>{tr('기록 {entries}개', { entries: num(ask.found.entries) })}{ask.found.updatedAt ? tr(', 마지막 수정 {friendlyTime}', { friendlyTime: friendlyTime(ask.found.updatedAt) }) : ''}</p>
            <p className={s.muted}>{tr('‘지금 기록으로 바꾸기’를 고르면 이 폴더에 있던 것은 지우지 않고 ‘Replaced_날짜’ 폴더로 옮겨 둡니다.')}</p>
          </div>
        </Dialog>
      )}
      {state !== 'idle' && (
        <Dialog title={state === 'moving' ? tr('데이터를 옮기는 중') : tr('다시 시작하는 중')} width={420} onClose={() => {}}>
          <div className={s.stackSm}>
            <ProgressBar progress={progress} label={state === 'moving' ? tr('파일을 복사하는 중') : tr('새 폴더로 다시 시작합니다.')} />
            <p className={s.muted}>{tr('끝날 때까지 앱을 끄지 마세요. 원래 폴더의 파일은 지우지 않습니다.')}</p>
          </div>
        </Dialog>
      )}
    </div>
  )
}
