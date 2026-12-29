/** 파일을 창 위로 끌고 온 동안 놓으면 어떻게 되는지 보인다 */
import type { LucideIcon } from 'lucide-react'
import { type ReactElement, useEffect, useState } from 'react'
import { Gem } from '../../../ui'
import s from './welcome.module.css'
import { tr } from '../../../../../shared/i18n'

/** note: 놓으면 지금 것이 어떻게 되는지 */
export function DropHint({ icon, note }: { icon: LucideIcon; note?: string | false }): ReactElement | null {
  const [on, setOn] = useState(false)
  useEffect(() => {
    // 창을 벗어나면 옮겨 간 곳이 없다
    const move = (e: DragEvent): void => { if (e.dataTransfer?.types.includes('Files')) setOn(true) }
    const leave = (e: DragEvent): void => { if (!e.relatedTarget) setOn(false) }
    const end = (): void => setOn(false)
    window.addEventListener('dragenter', move)
    window.addEventListener('dragleave', leave)
    window.addEventListener('drop', end)
    return () => {
      window.removeEventListener('dragenter', move)
      window.removeEventListener('dragleave', leave)
      window.removeEventListener('drop', end)
    }
  }, [])
  return on ? <div className={s.drop} aria-hidden><div><Gem icon={icon} /><strong>{tr('놓으면 열립니다')}</strong>{note && <span>{note}</span>}</div></div> : null
}
