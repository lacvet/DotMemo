/** 앞뒤를 가르는 선. 끌거나 화살표 키로 옮긴다 */
import { ChevronsLeftRight } from 'lucide-react'
import type { ReactElement } from 'react'
import { usePaint } from '../store'
import s from './effect.module.css'
import { split } from './fx'
import { tr } from '../../../../../../shared/i18n'

export function Split({ at }: { at: number }): ReactElement | null {
  const { view, doc, room } = usePaint()
  if (!doc) return null
  const x = view.x + at * view.z
  const [top, bottom] = [Math.max(0, view.y), Math.min(room.h, view.y + doc.h * view.z)]
  return (
    <div
      className={s.split} data-float role="slider" tabIndex={0} aria-label={tr('앞뒤를 가르는 자리')} aria-valuemin={0} aria-valuemax={doc.w} aria-valuenow={at}
      style={{ translate: `${x}px ${top}px`, height: Math.max(0, bottom - top) }}
      onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
        const left = e.currentTarget.parentElement!.getBoundingClientRect().left
        split((e.clientX - left - view.x) / view.z)
      }}
      onKeyDown={(e) => {
        const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
        if (!d) return
        e.preventDefault()
        e.stopPropagation()
        split(at + (d * (e.shiftKey ? 40 : 8)) / view.z)
      }}
    >
      <span className={s.before}>{tr('앞')}</span>
      <i><ChevronsLeftRight size={14} /></i>
      <span className={s.after}>{tr('뒤')}</span>
    </div>
  )
}
