/** 설정의 ‘사내 모드’에 있는 구글 달력 칸: 잇기, 볼 달력 고르기, 끊기 */
import { useQueryClient } from '@tanstack/react-query'
import { type FormEvent, type ReactElement, useState } from 'react'
import type { GoogleState } from '../../../../shared/google'
import { tr } from '../../../../shared/i18n'
import { atTime } from '../../../../shared/i18n/dates'
import { api } from '../../lib/api'
import { useGoogle } from '../../lib/google'
import { toast, toastError } from '../../lib/toast'
import { Button, confirm, Field, Input, Switch } from '../../ui'
import s from './google.module.css'

export function GoogleSetting(): ReactElement {
  const { data: g } = useGoogle()
  const client = useQueryClient()
  const put = (next: GoogleState): void => { client.setQueryData(['google', 'state'], next); void client.invalidateQueries({ queryKey: ['google', 'events'] }) }
  if (!g) return <div data-wait />
  if (g.blocked) {
    return (
      <div className={s.box}>
        <p className={s.muted}>{g.blocked === 'policy' ? tr('회사 정책으로 구글 달력을 쓸 수 없습니다.') : tr('사내 모드에서는 구글에 연결하지 않습니다. 읽어 둔 구글 일정도 보이지 않습니다.')}</p>
        {g.client && <div className={s.line}><Button size="sm" onClick={() => void leave(put)}>{tr('끊기')}</Button></div>}
      </div>
    )
  }
  return g.on ? <Connected g={g} put={put} /> : <Connect g={g} put={put} />
}

/** 막혀 있을 때는 구글에 알리지 않고 이 컴퓨터에 둔 것만 지운다 */
async function leave(put: (next: GoogleState) => void): Promise<void> {
  if (!(await confirm({ title: tr('구글 달력을 끊을까요?'), message: tr('로그인과 읽어 둔 구글 일정을 이 컴퓨터에서 지웁니다. 구글의 일정과 앱의 기록은 그대로입니다.'), confirmLabel: tr('끊기'), danger: true }))) return
  try {
    put(await api.google.disconnect())
  } catch (e) {
    toastError(e)
  }
}

function Connect({ g, put }: { g: GoogleState; put(next: GoogleState): void }): ReactElement {
  const [id, setId] = useState(g.client)
  const [secret, setSecret] = useState('')
  const [waiting, setWaiting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // 적어 둔 것이 있으면 비밀번호를 다시 적지 않아도 된다
  const kept = !!g.client && id.trim() === g.client && !secret
  const go = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    setWaiting(true)
    setError(null)
    try {
      const next = await api.google.connect(kept ? undefined : { id, secret })
      put(next)
      toast(tr('구글 달력을 이었습니다.'))
    } catch (x) {
      setError(x instanceof Error ? x.message : String(x))
      setWaiting(false)
    }
  }
  return (
    <form className={s.box} onSubmit={(e) => void go(e)}>
      {g.again && <p className={s.bad} role="alert">{tr('구글 로그인이 풀렸습니다. 다시 이으세요.')}</p>}
      <ol className={s.steps}>
        <li>{tr('console.cloud.google.com에서 프로젝트를 만들고 ‘Google Calendar API’를 사용 설정합니다.')}</li>
        <li>{tr('‘OAuth 동의 화면’을 만들고, 게시 상태가 ‘테스트’이면 내 구글 계정을 테스트 사용자로 더합니다. 테스트 상태에서는 7일마다 다시 이어야 합니다.')}</li>
        <li>{tr('‘사용자 인증 정보’에서 ‘데스크톱 앱’ OAuth 클라이언트를 만들어, 나온 ID와 보안 비밀번호를 아래에 적습니다.')}</li>
      </ol>
      <Field label={tr('클라이언트 ID')}><Input value={id} placeholder="….apps.googleusercontent.com" spellCheck={false} disabled={waiting} onChange={(e) => setId(e.target.value)} /></Field>
      <Field label={tr('클라이언트 보안 비밀번호')} hint={tr('구글 계정의 비밀번호가 아닙니다. 이 컴퓨터에만 암호로 보관합니다.')}>
        <Input type="password" autoComplete="off" value={secret} placeholder={kept ? tr('보관한 것을 씁니다') : ''} disabled={waiting} onChange={(e) => setSecret(e.target.value)} />
      </Field>
      {error && <p className={s.bad} role="alert">{error}</p>}
      <div className={s.line}>
        {waiting
          ? <><span role="status" className={s.muted}>{tr('브라우저에서 구글에 로그인하고 허락해 주세요.')}</span><Button size="sm" onClick={() => void api.google.cancel()}>{tr('취소')}</Button></>
          : <Button type="submit" variant="primary" disabled={!id.trim() || (!secret.trim() && !kept)}>{tr('구글 계정 잇기')}</Button>}
      </div>
    </form>
  )
}

function Connected({ g, put }: { g: GoogleState; put(next: GoogleState): void }): ReactElement {
  const [busy, setBusy] = useState(false)
  const run = (f: () => Promise<GoogleState>): void => {
    setBusy(true)
    void f().then(put).catch(toastError).finally(() => setBusy(false))
  }
  return (
    <div className={s.box}>
      <ul className={s.calendars} aria-label={tr('보일 달력')}>
        {g.calendars.map((c) => (
          <li key={c.id}>
            <i style={{ background: c.color ?? 'var(--accent)' }} />
            <span className="truncate" title={c.name}>{c.name}</span>
            <Switch label={c.name} checked={c.on} disabled={busy} onChange={(on) => run(() => api.google.choose(c.id, on))} />
          </li>
        ))}
      </ul>
      {g.error && <p className={s.bad} role="alert">{g.error}</p>}
      <div className={s.line}>
        <Button size="sm" disabled={busy} onClick={() => run(() => api.google.refresh())}>{busy ? tr('읽는 중…') : tr('지금 읽기')}</Button>
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => void leave(put)}>{tr('끊기')}</Button>
        {g.readAt && <span className={s.muted}>{tr('마지막으로 읽은 때: {time}', { time: atTime(new Date(g.readAt), { dateStyle: 'medium', timeStyle: 'short' }) })}</span>}
      </div>
    </div>
  )
}
