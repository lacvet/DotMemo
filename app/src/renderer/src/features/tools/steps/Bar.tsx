/** 절차 기록의 막대. 권한 안내, 이어서 할지 묻는 카드, 찍는 막대를 한 창에서 보인다 */
import { type ReactElement, useEffect, useState } from 'react'
import { api } from '../../../lib/api'
import { useFit } from '../common/Dock'
import { Denied, LeftCard } from './Cards'
import { useStepsState } from './hooks'
import { LiveBar } from './LiveBar'
import s from './steps.module.css'

export function Bar(): ReactElement {
  const state = useStepsState()
  const box = useFit((w, h) => api.steps.fit(w, h))
  const [focus, setFocus] = useState(document.hasFocus())
  useEffect(() => {
    const on = (): void => setFocus(true)
    const off = (): void => setFocus(false)
    window.addEventListener('focus', on)
    window.addEventListener('blur', off)
    // 잠갔다가 풀었다
    const lock = api.on('lock:changed', (x) => { if (!x.enabled || x.unlocked) void api.steps.reveal().catch(() => {}) })
    return () => {
      window.removeEventListener('focus', on)
      window.removeEventListener('blur', off)
      lock()
    }
  }, [])
  return (
    <div ref={box} className={s.dock} style={{ maxWidth: screen.availWidth }} data-focus={focus || undefined}>
      {state && (state.phase === 'denied' ? <Denied /> : state.phase === 'left' && state.left ? <LeftCard left={state.left} /> : <LiveBar state={state} />)}
    </div>
  )
}
