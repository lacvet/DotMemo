/** 스크롤하는 동안의 작은 창. 지금까지 이은 모습과 형편을 보이고, 끝내기와 버리기를 받는다 */
import { Check, Trash2 } from 'lucide-react'
import { type ReactElement, useEffect, useRef, useState } from 'react'
import { Button } from '../../../../ui'
import type { Progress } from './port'
import s from './rolling.module.css'
import type { Session } from './session'
import { type Status, statusOf } from './status'
import { tr } from '../../../../../../shared/i18n'
import { num } from '../../../../../../shared/i18n/dates'

/** 한 장만 놓쳤다가 바로 이어지는 일이 잦다. 이만큼 이어질 때만 알려 글이 깜박이지 않게 한다 */
const SETTLE = 400

function useSettled(now: Status): Status {
  const [shown, setShown] = useState(now)
  useEffect(() => {
    if (now.tone !== 'warn') return setShown(now)
    const t = setTimeout(() => setShown(now), SETTLE)
    return () => clearTimeout(t)
  }, [now])
  return shown
}

export function Rolling({ session, onCancel }: { session: Session; onCancel: () => void }): ReactElement {
  const box = useRef<HTMLDivElement>(null)
  const view = useRef<HTMLCanvasElement>(null)
  const [seen, setSeen] = useState<Progress | null>(session.seen)
  const status = useSettled(statusOf(seen))

  useEffect(() => {
    const canvas = view.current!
    const look = getComputedStyle(canvas)
    const fit = new ResizeObserver(([e]) => {
      const { width, height } = e!.contentRect
      const k = devicePixelRatio
      session.look = {
        width: Math.round(width * k), height: Math.round(height * k),
        accent: look.getPropertyValue('--accent').trim(), warning: look.getPropertyValue('--warning').trim()
      }
      session.ready()
    })
    fit.observe(box.current!)
    session.onChange = (now, image) => {
      setSeen(now)
      if (!image) return
      canvas.width = image.width
      canvas.height = image.height
      canvas.getContext('bitmaprenderer')!.transferFromImageBitmap(image)
    }
    return () => {
      fit.disconnect()
      session.onChange = null
    }
  }, [session])

  return (
    <div className={s.roll}>
      <div ref={box} className={s.view}><canvas ref={view} role="img" aria-label={tr('지금까지 이은 모습')} /></div>
      <div className={s.side}>
        <p className={s.size}>{seen ? <>{num(seen.width)} × <b>{num(seen.height)}</b>{seen.breaks > 0 && <span>{' '}{tr('· 끊긴 곳 {breaks}', { breaks: seen.breaks })}</span>}</> : '\u00a0'}</p>
        <p className={s.status} data-tone={status.tone} role="status">{tr(status.text)}</p>
        <div className={s.row}>
          <Button variant="primary" icon={Check} disabled={!seen} onClick={() => session.finish()}>{tr('끝내기')}</Button>
          <Button variant="ghost" icon={Trash2} onClick={onCancel}>{tr('버리기')}</Button>
        </div>
        <p className={s.hint}>{tr('캡처 단축키를 다시 눌러도 끝납니다.')}</p>
      </div>
    </div>
  )
}
