/** 백업 파일의 암호: 걸어서 만드는 창과, 열 때 묻는 일 */
import { TriangleAlert } from 'lucide-react'
import { useState, type FormEvent, type ReactElement } from 'react'
import { MIN_BACKUP_PASSWORD, NEED_PASSWORD, WRONG_PASSWORD } from '../../../../shared/backup-password'
import { Button, Field, Input, prompt } from '../../ui'
import { Frame, ProgressBar, useBusy, useProgress } from './parts'
import bs from './backup.module.css'
import s from './settings.module.css'
import { tr } from '../../../../shared/i18n'

/** 암호가 걸린 백업이면 맞을 때까지 묻고 다시 한다. 그만두면 null */
export async function withPassword<R>(name: string, run: (password?: string) => Promise<R>): Promise<{ value: R; password?: string } | null> {
  let password: string | undefined
  for (;;)
    try {
      return { value: await run(password), password }
    } catch (e) {
      const why = e instanceof Error ? e.message : ''
      if (why !== tr(NEED_PASSWORD) && why !== tr(WRONG_PASSWORD)) throw e
      const typed = await prompt({
        title: tr('백업 암호 입력'), password: true, confirmLabel: tr('열기'), placeholder: tr('백업 암호'),
        message: why === tr(WRONG_PASSWORD) ? tr('암호가 맞지 않습니다. 한/영 키와 Caps Lock을 확인하고 다시 입력하세요.\n\n{name}', { name }) : tr('암호가 걸린 백업입니다. 백업을 만들 때 정한 암호를 입력하세요.\n\n{name}', { name })
      })
      if (typed === null) return null
      password = typed
    }
}

/** create는 저장할 곳을 묻고 백업한다. 저장 창에서 취소하면 false */
export function SealBackup({ create, onBack, onClose }: { create: (password: string) => Promise<boolean>; onBack: () => void; onClose: () => void }): ReactElement {
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, run] = useBusy()
  const progress = useProgress(busy)
  const submit = (e: FormEvent): void => {
    e.preventDefault()
    if (busy) return
    if (password.normalize('NFC').length < MIN_BACKUP_PASSWORD) setError(tr('암호는 {MIN_BACKUP_PAS}자 이상으로 정하세요.', { MIN_BACKUP_PAS: MIN_BACKUP_PASSWORD }))
    else if (password !== again) setError(tr('두 암호가 서로 다릅니다.'))
    else void run(async () => { if (await create(password)) onBack() })
  }
  const field = (label: string, value: string, set: (v: string) => void, focus?: boolean): ReactElement => (
    <Field label={label}><Input type="password" value={value} autoFocus={focus} autoComplete="off" disabled={busy} onChange={(e) => { set(e.target.value); setError(null) }} /></Field>
  )
  return (
    <Frame
      title={tr('암호 걸고 백업')}
      onClose={onClose}
      width={480}
      footer={<><Button disabled={busy} onClick={onBack}>{tr('백업 목록으로')}</Button><Button type="submit" form="seal-backup" variant="primary" disabled={busy || !password || !again}>{tr('저장할 곳 고르기…')}</Button></>}
    >
      <form id="seal-backup" className={s.stack} onSubmit={submit}>
        <p className={s.muted}>{tr('백업 파일을 암호로 잠급니다. 다른 사람이 파일을 가져가도 암호 없이는 내용을 볼 수 없습니다.')}</p>
        <div className={bs.lose} role="note">
          <TriangleAlert size={16} />
          <div>
            <strong>{tr('암호를 잃으면 이 백업을 열 수 없습니다.')}</strong>
            <span>{tr('암호는 어디에도 저장하지 않으며, 다시 찾거나 바꿀 방법이 없습니다. 백업 파일과 다른 곳에 적어 두세요.')}</span>
          </div>
        </div>
        {field(tr('백업 암호 ({MIN_BACKUP_PAS}자 이상)', { MIN_BACKUP_PAS: MIN_BACKUP_PASSWORD }), password, setPassword, true)}
        {field(tr('백업 암호 확인'), again, setAgain)}
        {error && <p className={s.error} role="alert">{error}</p>}
        {busy && <ProgressBar progress={progress} label={tr('처리하는 중')} />}
        <p className={s.muted}>{tr('자동 백업과 안전 백업에는 암호를 걸지 않습니다. 문제가 생기면 앱이 바로 되살려야 하기 때문입니다.')}</p>
      </form>
    </Frame>
  )
}
