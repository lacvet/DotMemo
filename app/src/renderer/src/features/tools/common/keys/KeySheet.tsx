/** 편집 창에서 '?'로 여는 단축키 표 */
import { Search, Signpost, X } from 'lucide-react'
import { type ReactElement, useState } from 'react'
import { Button, Dialog, IconButton } from '../../../../ui'
import { KeyTable } from './KeyTable'
import type { KeyGroup } from './model'
import s from './keys.module.css'
import { tr } from '../../../../../../shared/i18n'

interface Props {
  title: string
  groups: readonly KeyGroup[]
  /** 화면 안내를 다시 본다. 짚을 것이 아직 없으면 null */
  onTour: (() => void) | null
  later: string
  onClose(): void
}
export function KeySheet({ title, groups, onTour, later, onClose }: Props): ReactElement {
  const [q, setQ] = useState('')
  return (
    <Dialog title={title} width={960} bare onClose={onClose}>
      <div className={s.sheet}>
        <header>
          <h2>{title}</h2>
          <Button size="sm" variant="ghost" icon={Signpost} disabled={!onTour} title={onTour ? undefined : later} onClick={onTour ?? undefined}>{tr('화면 안내')}</Button>
          <IconButton icon={X} label={tr('닫기')} onClick={onClose} />
        </header>
        <label className={s.find}>
          <Search size={15} aria-hidden />
          <input autoFocus value={q} spellCheck={false} placeholder={tr('동작이나 키로 찾기')} aria-label={tr('동작이나 키로 찾기')} onChange={(e) => setQ(e.target.value)} />
        </label>
        <div className={s.body}><KeyTable groups={groups} q={q} /></div>
      </div>
    </Dialog>
  )
}
