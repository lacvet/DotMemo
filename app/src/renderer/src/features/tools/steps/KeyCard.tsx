/** 새 찍는 키를 듣는 카드. 듣는 동안에는 지금 키를 놓아, 같은 조합을 눌러도 화면에 온다 */
import { type ReactElement, useEffect, useRef, useState } from 'react'
import { tr } from '../../../../../shared/i18n'
import { api } from '../../../lib/api'
import { useRecordKey } from '../../../lib/record-key'
import { toastError } from '../../../lib/toast'
import { dock } from '../common/Dock'
import s from './steps.module.css'

export function KeyCard({ onClose }: { onClose: () => void }): ReactElement {
  const [why, setWhy] = useState('')
  const [saving, setSaving] = useState(false)
  const [on, listen] = useRecordKey((keys) => {
    setSaving(true)
    void api.steps.setKeys(keys).then(onClose, (e: unknown) => {
      setWhy(e instanceof Error ? e.message : String(e))
      setSaving(false)
      listen(true)
    })
  })
  useEffect(() => {
    void api.steps.hush(true).catch(toastError)
    listen(true)
    return () => void api.steps.hush(false).catch(toastError)
  }, [listen])
  // Esc나 다른 창을 눌러 그만두었다. 듣기가 켜지기 전의 첫 그림은 그만둔 것이 아니다
  const heard = useRef(false)
  useEffect(() => {
    if (on) heard.current = true
    if (on || saving || !heard.current) return
    const t = setTimeout(onClose, 0)
    return () => clearTimeout(t)
  }, [on, saving, onClose])
  return (
    <section className={`${dock.card} ${s.keycard} no-drag`} aria-label={tr('새 찍는 키를 누르세요')}>
      <h2>{tr('새 찍는 키를 누르세요')}</h2>
      <p className={s.listen} data-on={on || undefined}>{on ? tr('누르는 중…@@찍는 키') : ''}</p>
      {why ? <p className={s.bad} role="alert">{why}</p> : <p className={s.hint}>{tr('Ctrl이나 Alt를 함께 누릅니다. Esc를 누르면 그만둡니다.')}</p>}
    </section>
  )
}
