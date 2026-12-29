/** Claude나 Codex에 직접 시킬 때: 지시와 글을 복사한 뒤, 받은 답을 붙여 넣는 자리 */
import { ClipboardCheck, Copy } from 'lucide-react'
import { type ReactElement, useState } from 'react'
import { tr } from '../../../../shared/i18n'
import { num } from '../../../../shared/i18n/dates'
import { Button, Textarea } from '../../ui'
import { Frame } from '../settings/parts'
import s from './ai.module.css'
import b from './brief.module.css'

interface Props {
  title: string
  /** 복사한 글자의 수 */
  length: number
  error: string | null
  busy: boolean
  onCopy(): void
  onRead(answer: string): void
  onBack(): void
  onClose(): void
}
export function Paste({ title, length, error, busy, onCopy, onRead, onBack, onClose }: Props): ReactElement {
  const [answer, setAnswer] = useState('')
  return (
    <Frame title={title} onClose={onClose} width={640} footer={
      <>
        <span className={s.left}><Button variant="ghost" onClick={onBack}>{tr('다른 일 시키기')}</Button><Button variant="ghost" icon={Copy} onClick={onCopy}>{tr('다시 복사')}</Button></span>
        <Button variant="primary" icon={ClipboardCheck} disabled={busy || !answer.trim()} onClick={() => onRead(answer)}>{tr('답 확인하기')}</Button>
      </>
    }>
      <div className={b.paste}>
        {error && <p className={s.bad} role="alert">{error}</p>}
        <ol className={b.steps}>
          <li>{tr('지시와 글 {n}자를 복사했습니다. Claude나 Codex의 새 대화에 붙여 넣으세요.', { n: num(length) })}</li>
          <li>{tr('받은 답을 통째로 복사해 아래에 붙여 넣으세요. 서버로 받은 답과 똑같이 검사합니다.')}</li>
        </ol>
        <Textarea autoFocus aria-label={tr('받은 답')} placeholder={tr('여기에 붙여 넣으세요')} spellCheck={false} value={answer} onChange={(e) => setAnswer(e.target.value)} />
        <p className={s.muted}>{tr('앱은 아무 데도 보내지 않습니다. 붙여 넣은 글은 그 AI의 서버로 가니, 회사가 허락한 곳에만 쓰세요.')}</p>
      </div>
    </Frame>
  )
}
