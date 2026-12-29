/** 앱 잠금 설정. 화면을 가리는 기능이며 기록 파일을 암호화하지 않는다 */
import { useQuery } from '@tanstack/react-query'
import { useState, type FormEvent, type ReactElement } from 'react'
import { readServers } from '../../../../shared/file-link'
import { api } from '../../lib/api'
import { queryClient, useSettings } from '../../lib/queries'
import { runCommand } from '../../lib/shortcuts'
import { toast, toastError } from '../../lib/toast'
import { Button, Field, Input } from '../../ui'
import s from './settings.module.css'
import { type Msg, tr, trLater } from '../../../../shared/i18n'

export const MIN_PASSWORD = 4
export const useLock = (): { enabled: boolean; unlocked: boolean } | undefined => useQuery({ queryKey: ['lock'], queryFn: () => api.lock.state() }).data

type Mode = 'enable' | 'change' | 'disable'
const TEXT: Record<Mode, { submit: Msg; done: Msg }> = {
  enable: { submit: trLater('잠금 켜기'), done: trLater('앱 잠금을 켰습니다. 앱을 시작할 때 비밀번호를 묻습니다.') },
  change: { submit: trLater('비밀번호 바꾸기'), done: trLater('비밀번호를 바꿨습니다.') },
  disable: { submit: trLater('잠금 끄기'), done: trLater('앱 잠금을 껐습니다.') }
}
function PasswordForm({ mode, onDone }: { mode: Mode; onDone: () => void }): ReactElement {
  const [old, setOld] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    if (mode !== 'disable') {
      if (next.length < MIN_PASSWORD) return setError(tr('비밀번호는 {MIN_PASSWORD}자 이상으로 입력하세요.', { MIN_PASSWORD }))
      if (next !== again) return setError(tr('새 비밀번호가 서로 다릅니다.'))
    }
    setBusy(true)
    setError(null)
    try {
      const ok = mode === 'enable' ? await api.lock.enable(next).then(() => true) : mode === 'change' ? await api.lock.change(old, next) : await api.lock.disable(old)
      if (!ok) return setError(tr('지금 비밀번호가 맞지 않습니다.'))
      await queryClient.invalidateQueries({ queryKey: ['lock'] })
      toast(tr(TEXT[mode].done))
      onDone()
    } catch (x) {
      setError(x instanceof Error ? x.message : String(x))
    } finally {
      setBusy(false)
    }
  }
  const field = (label: string, value: string, set: (v: string) => void, focus?: boolean): ReactElement => (
    <Field label={label}><Input type="password" value={value} autoFocus={focus} autoComplete="off" onChange={(e) => { set(e.target.value); setError(null) }} /></Field>
  )
  return (
    <form className={s.form} onSubmit={(e) => void submit(e)} style={{ maxWidth: 360 }}>
      {mode !== 'enable' && field(tr('지금 비밀번호'), old, setOld, true)}
      {mode !== 'disable' && field(tr('새 비밀번호'), next, setNext, mode === 'enable')}
      {mode !== 'disable' && field(tr('새 비밀번호 확인'), again, setAgain)}
      {error && <p className={s.error} role="alert">{error}</p>}
      <div className={s.inline}><Button type="submit" variant={mode === 'disable' ? 'danger' : 'primary'} disabled={busy}>{tr(TEXT[mode].submit)}</Button><Button variant="ghost" onClick={onDone}>{tr('취소')}</Button></div>
    </form>
  )
}

export function LockSettings(): ReactElement {
  const lock = useLock()
  const [mode, setMode] = useState<Mode | null>(null)
  if (mode) return <PasswordForm key={mode} mode={mode} onDone={() => setMode(null)} />
  if (!lock?.enabled) return <div><Button onClick={() => setMode('enable')}>{tr('잠금 켜기')}</Button></div>
  return (
    <div className={s.inline}>
      <Button onClick={() => runCommand('lock')}>{tr('지금 잠그기')}</Button>
      <Button onClick={() => setMode('change')}>{tr('비밀번호 바꾸기')}</Button>
      <Button onClick={() => setMode('disable')}>{tr('잠금 끄기')}</Button>
    </div>
  )
}

/** 공유 폴더 링크를 열 때 허용한 서버. 취소하면 다음에 열 때 다시 묻는다 */
export function LinkServers(): ReactElement {
  const servers = readServers(useSettings()['v5_link_servers'])
  const drop = async (name: string): Promise<void> => {
    // 다른 창에서 허용한 서버가 빠지지 않게 지금 값을 다시 읽는다
    const now = readServers((await api.settings.all())['v5_link_servers'])
    await api.settings.set('v5_link_servers', JSON.stringify(now.filter((x) => x !== name)))
    toast(tr('‘{name}’ 서버의 허용을 취소했습니다.', { name }))
  }
  if (!servers.length) return <p className={s.hint}>{tr('허용한 서버가 없습니다.')}</p>
  return (
    <ul className={s.servers}>
      {servers.map((name) => <li key={name}><span className="truncate" title={name}>{name}</span><Button size="sm" aria-label={tr('{name} 허용 취소', { name })} onClick={() => void drop(name).catch(toastError)}>{tr('허용 취소')}</Button></li>)}
    </ul>
  )
}
