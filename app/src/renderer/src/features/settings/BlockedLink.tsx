import { useEffect, useState, type ReactElement } from 'react'
import { LINK_REASON } from '../../../../shared/company'
import { api } from '../../lib/api'
import { toast, toastError } from '../../lib/toast'
import { Button, Dialog } from '../../ui'
import s from './company.module.css'
import { tr } from '../../../../shared/i18n'

/** 막힌 주소를 보여 주고 복사하게 한다. 창마다 하나 둔다 */
export function BlockedLink(): ReactElement | null {
  const [link, setLink] = useState<{
    url: string
    why: keyof typeof LINK_REASON
  } | null>(null)
  useEffect(() => api.on('link:blocked', setLink), [])
  if (!link) return null
  const close = (): void => setLink(null)
  const copy = async (): Promise<void> => {
    await api.clipboard.write({ text: link.url })
    toast(tr('주소를 복사했습니다.'))
    close()
  }
  return (
    <Dialog
      title={tr(LINK_REASON[link.why].title)}
      onClose={close}
      width={440}
      footer={
        <>
          <Button onClick={close}>{tr('닫기')}</Button>
          <Button variant="primary" autoFocus onClick={() => void copy().catch(toastError)}>{tr('주소 복사')}</Button>
        </>
      }
    >
      <p>{tr(LINK_REASON[link.why].why)}</p>
      <p className={s.address}>{link.url}</p>
    </Dialog>
  )
}
