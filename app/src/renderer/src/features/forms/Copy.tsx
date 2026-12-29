/** 누르면 `{{이름}}` 모양 그대로 복사하는 단추. 이름을 외우지 않아도 된다 */
import { Check, Copy } from 'lucide-react'
import { type ReactElement, useEffect, useState } from 'react'
import { tr } from '../../../../shared/i18n'
import { api } from '../../lib/api'
import { cx } from '../../lib/format'
import { toastError } from '../../lib/toast'
import s from './forms.module.css'

export const slot = (name: string): string => `{{${name}}}`

/** 방금 복사했다는 표시. 1.6초 뒤에 꺼진다. 알림은 아래 줄의 단추를 가려 쓰지 않는다 */
export function useCopied(): [boolean, () => void] {
  const [times, setTimes] = useState(0)
  useEffect(() => {
    if (!times) return
    const t = setTimeout(() => setTimes(0), 1600)
    return () => clearTimeout(t)
  }, [times])
  return [!!times, () => setTimes((n) => n + 1)]
}

export function CopyName({ name, className, onCopied, children }: {
  name: string; className?: string; onCopied(): void; children?: ReactElement | string
}): ReactElement {
  const [done, mark] = useCopied()
  const copy = (): void => {
    void api.clipboard.write({ text: slot(name) }).then(() => {
      mark()
      onCopied()
    }, toastError)
  }
  return (
    <button type="button" className={cx(s.copy, className)} aria-label={tr('이름 복사: {name}', { name: slot(name) })} data-done={done} onClick={copy}>
      <code>{slot(name)}</code>
      {children}
      {done ? <Check size={12} /> : <Copy size={12} />}
    </button>
  )
}
