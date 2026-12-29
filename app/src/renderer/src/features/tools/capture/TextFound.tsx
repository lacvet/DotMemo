/** 그림에서 읽은 글. 이미 복사했고, 틀린 곳은 여기서 고쳐 다시 복사한다 */
import { type ReactElement, useEffect, useRef, useState } from 'react'
import { tr } from '../../../../../shared/i18n'
import type { ShotText } from '../../../../../shared/tools/capture'
import { api } from '../../../lib/api'
import { toast, toastError } from '../../../lib/toast'
import { Button } from '../../../ui'
import s from './panel.module.css'

/** 손대지 않으면 스스로 닫힌다 */
const LINGER = 6000
interface Props {
  /** null이면 읽는 중이다 */
  got: ShotText | null
  /** 글자만 얻으려고 찍었다. 다 보면 그림도 버린다 */
  once: boolean
  onClose(): void
  /** 찍은 그림으로 간다 */
  onPicture(): void
}
const WHY: Readonly<Record<'empty' | 'big' | 'failed', () => string>> = {
  empty: () => tr('글자가 작으면 화면을 확대하고 다시 찍어 보세요.'),
  big: () => tr('그림이 너무 큽니다. 글자가 있는 곳만 골라 다시 찍으세요.'),
  failed: () => tr('컴퓨터가 바쁘거나 메모리가 모자랄 수 있습니다. 잠시 뒤에 다시 찍으세요.')
}

export function TextFound({ got, once, onClose, onPicture }: Props): ReactElement {
  const [text, setText] = useState('')
  const [stay, setStay] = useState(!once)
  const last = useRef(onClose)
  last.current = onClose
  const found = got?.state === 'ok'
  useEffect(() => { if (got) setText(got.text) }, [got])
  const [ai, setAi] = useState(false)
  useEffect(() => { if (found) void api.capture.canPlan().then(setAi, () => {}) }, [found])
  useEffect(() => {
    if (stay || !found) return
    const t = setTimeout(() => last.current(), LINGER)
    return () => clearTimeout(t)
  }, [stay, found])
  if (!got) {
    return (
      <div className={s.notice}>
        <div role="status"><h2>{tr('글자를 읽는 중')}</h2></div>
        <p>{tr('고른 곳이 넓고 글자가 많으면 30초쯤 걸립니다.')}</p>
        <div className={s.row}><Button autoFocus onClick={onClose}>{tr('그만두기')}</Button></div>
      </div>
    )
  }
  if (got.state !== 'ok') {
    return (
      <div className={s.notice} role="alert">
        <h2>{got.state === 'empty' ? tr('글자를 찾지 못했습니다') : tr('글자를 읽지 못했습니다')}</h2>
        <p>{WHY[got.state]()}</p>
        <div className={s.row}>
          <Button variant="primary" autoFocus onClick={onClose}>{tr('닫기')}</Button>
          <Button onClick={onPicture}>{tr('그림 보기')}</Button>
        </div>
      </div>
    )
  }
  const copy = (): void => void api.capture.copyText(text).then(() => { toast(tr('복사했습니다.')); if (once) onClose() }, toastError)
  return (
    <div className={s.text} onPointerEnter={() => setStay(true)} onFocusCapture={(e) => { if (e.target instanceof HTMLTextAreaElement) setStay(true) }}>
      <div role="status"><h2>{tr('글자를 복사했습니다')}</h2></div>
      <textarea aria-label={tr('읽은 글')} value={text} spellCheck={false} onChange={(e) => setText(e.target.value)} />
      <p>{got.cut ? tr('오래 걸려 일부만 읽었습니다. 글자가 있는 곳만 골라 다시 찍으세요.') : tr('틀린 글자가 있을 수 있습니다. 숫자와 이름은 확인하세요.')}</p>
      <div className={s.row}>
        {text === got.text
          ? <Button variant="primary" autoFocus onClick={onClose}>{tr('닫기')}</Button>
          : <Button variant="primary" onClick={copy}>{tr('고친 글 복사')}</Button>}
        <Button onClick={onPicture}>{tr('그림 보기')}</Button>
        {ai && <Button disabled={!text.trim()} onClick={() => void api.capture.plan(text).then(onClose, toastError)}>{tr('일정으로')}</Button>}
      </div>
    </div>
  )
}
