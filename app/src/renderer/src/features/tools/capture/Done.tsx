/** 다 했다고 알리고 스스로 닫힌다. 도구만 켰으면 이 창이 닫힐 때 앱도 끝난다 */
import { type ReactElement, useEffect, useRef, useState } from 'react'
import type { Place } from '../../../../../shared/tools/place'
import { api } from '../../../lib/api'
import { toastError } from '../../../lib/toast'
import { Button } from '../../../ui'
import s from './panel.module.css'
import { tr } from '../../../../../shared/i18n'

export type Finished = { how: 'attached'; place: Place; task: boolean } | { how: 'saved'; name: string; show(): void } | { how: 'copied' }
/** 알린 뒤 닫을 때까지 */
const LINGER = 2500
interface Said {
  title: string
  text: string
  next?: { label: string; run(): Promise<void> }
}
const say = (x: Finished): Said => {
  if (x.how === 'copied') return { title: tr('복사했습니다'), text: tr('붙여 넣을 곳에서 붙여 넣으세요.') }
  if (x.how === 'saved') return { title: tr('저장했습니다'), text: x.name, next: { label: tr('폴더에서 보기'), run: async () => x.show() } }
  return {
    title: x.task ? tr('할 일을 만들었습니다') : tr('붙였습니다'), text: x.place.title || tr('제목 없음'),
    next: { label: tr('기록 열기'), run: () => api.capture.openEntry(x.place.id) }
  }
}

export function Done({ done, onClose }: { done: Finished; onClose: () => void }): ReactElement {
  const [stay, setStay] = useState(false)
  const last = useRef(onClose)
  last.current = onClose
  useEffect(() => {
    if (stay) return
    const t = setTimeout(() => last.current(), LINGER)
    return () => clearTimeout(t)
  }, [stay])
  const { title, text, next } = say(done)
  return (
    <div className={s.notice} role="status" onPointerEnter={() => setStay(true)} onPointerLeave={() => setStay(false)}>
      <h2>{title}</h2>
      <p>{text}</p>
      <div className={s.row}>
        {next && <Button variant="primary" autoFocus onClick={() => void next.run().then(onClose, toastError)}>{next.label}</Button>}
        <Button variant={next ? 'default' : 'primary'} autoFocus={!next} onClick={onClose}>{tr('닫기')}</Button>
      </div>
    </div>
  )
}
