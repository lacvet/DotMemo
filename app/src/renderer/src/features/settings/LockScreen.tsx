/** 잠금 화면. 빠른 메모처럼 작은 창에서도 쓴다 */
import { Lock, Maximize2, Minus, X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type ReactElement } from 'react'
import { api, isMac } from '../../lib/api'
import { Button, Input } from '../../ui'
import s from './settings.module.css'
import { tr } from '../../../../shared/i18n'

const isCapture = location.hash === '#capture'

export function LockScreen(): ReactElement {
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [fails, setFails] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    document.title = 'DotMemo'
    const focus = (): void => input.current?.focus()
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape' && isCapture) void api.window.closeQuickCapture() }
    window.addEventListener('focus', focus)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('focus', focus)
      window.removeEventListener('keydown', key)
    }
  }, [])
  const submit = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    if (!value || busy) return
    setBusy(true)
    try {
      if (await api.lock.unlock(value)) return // 화면 전환은 App이 lock:changed를 받아 처리한다
      setError(tr('비밀번호가 맞지 않습니다.'))
      setFails((n) => n + 1)
    } catch (x) {
      setError(x instanceof Error ? x.message : String(x))
    } finally {
      setBusy(false)
      setValue('')
      requestAnimationFrame(() => input.current?.focus())
    }
  }
  return (
    <div className={s.lock}>
      <div className={`${s.lockDrag} drag`} />
      {!isMac && !isCapture && (
        <div className={`${s.lockCtl} no-drag`}>
          <button type="button" aria-label={tr('최소화')} onClick={() => void api.window.minimize()}><Minus size={16} /></button>
          <button type="button" aria-label={tr('최대화')} onClick={() => void api.window.toggleMaximize()}><Maximize2 size={14} /></button>
          <button type="button" aria-label={tr('창 닫기')} onClick={() => void api.window.close()}><X size={16} /></button>
        </div>
      )}
      <div className={s.lockBox}>
        <Lock size={24} strokeWidth={1.75} aria-hidden />
        <h1>{tr('DotMemo가 잠겨 있습니다')}</h1>
        <form onSubmit={(e) => void submit(e)}>
          <div key={fails} data-shake={fails > 0}><Input ref={input} autoFocus type="password" value={value} aria-label={tr('비밀번호')} placeholder={tr('비밀번호')} autoComplete="off" onChange={(e) => { setValue(e.target.value); setError(null) }} /></div>
          <Button type="submit" variant="primary" disabled={busy || !value}>{tr('잠금 해제')}</Button>
        </form>
        <span className={`${s.error} ${s.lockMsg}`} role="alert">{error}</span>
        {isCapture ? null : <Button size="sm" variant="ghost" onClick={() => void api.app.quit()}>{tr('DotMemo 종료')}</Button>}
      </div>
    </div>
  )
}
