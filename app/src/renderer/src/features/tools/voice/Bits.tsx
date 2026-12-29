/** 첫 화면에 늘 있는 작은 것들: 기록 머리줄의 녹음 단추, 다른 화면을 볼 때 탭 줄에 남는 표시 */
import { tr } from '../../../../../shared/i18n'
import { Flag, Mic } from 'lucide-react'
import { lazy, type MouseEvent, type ReactElement, Suspense, useEffect, useRef, useState } from 'react'
import { isOff, TOOL_TABLE } from '../../../../../shared/tools/registry'
import { voiceClock } from '../../../../../shared/tools/voice'
import { api, type Entry } from '../../../lib/api'
import { localDate } from '../../../lib/format'
import type { OpenTrack } from '../../../lib/line-track'
import { useCompany } from '../../../lib/queries'
import { routeOf, useUi } from '../../../lib/store'
import { toastError } from '../../../lib/toast'
import { Tooltip } from '../../../ui'
import { deck, elapsed, useHasVoice, useVoice } from './live'
import s from './bits.module.css'

const useOff = (): boolean => isOff(TOOL_TABLE.voice, useCompany()?.off)
/** 마우스로 눌러도 본문에서 쓰던 자리를 놓지 않는다. 놓으면 이어 적는 띄어쓰기가 그 단추를 또 눌러 녹음이 멈춘다 */
export const hold = (e: MouseEvent): void => {
  const button = (e.target as Element).closest('button')
  if (button && e.currentTarget.contains(button)) e.preventDefault()
}
const start = (id: string): void => void api.voice.start(id).catch(toastError)

/** 오늘 시간이 적힌 회의면 글자를 붙인다. 녹음이 있으면 띠의 메뉴에서 새로 녹음한다 */
export function VoiceStart({ entry, readOnly }: { entry: Entry; readOnly: boolean }): ReactElement | null {
  const off = useOff()
  const has = useHasVoice(entry.id)
  const here = useVoice((x) => x.live?.entry?.id === entry.id)
  if (off || has || here || readOnly || entry.isLocked || entry.deletedAt) return null
  const meeting = !!entry.startTime && entry.entryDate === localDate()
  return (
    <Tooltip label={tr('녹음하며 쓰기')}>
      <button type="button" className={s.start} data-meeting={meeting || undefined} aria-label={tr('녹음하며 쓰기')} onMouseDown={hold} onClick={() => start(entry.id)}><Mic size={15} />{meeting && <span>{tr('녹음')}</span>}</button>
    </Tooltip>
  )
}

/** 녹음한 시간. 화면을 다시 그리지 않고 글자만 고친다 */
export function Elapsed({ className }: { className?: string }): ReactElement {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const tick = (): void => {
      const text = voiceClock(elapsed())
      if (ref.current && ref.current.textContent !== text) ref.current.textContent = text
    }
    tick()
    const t = setInterval(tick, 200)
    return () => clearInterval(t)
  }, [])
  return <b ref={ref} className={className} role="timer" aria-label={tr('녹음한 시간')} />
}
export function FlagButton({ children, className }: { children?: ReactElement | false; className?: string | undefined }): ReactElement {
  const [hit, setHit] = useState(false)
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  const press = async (): Promise<void> => {
    await api.voice.flag(Math.round(elapsed()))
    setHit(true)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(setHit, 600, false)
  }
  return (
    <Tooltip label={tr('지금을 표시하기')}>
      <button type="button" className={className} aria-label={tr('표시')} data-hit={hit || undefined} onMouseDown={hold} onClick={() => void press().catch(toastError)}><Flag size={children ? 16 : 14} />{children}</button>
    </Tooltip>
  )
}
/** 녹음하는 기록이 보이지 않을 때 */
export function VoicePill(): ReactElement | null {
  const live = useVoice((x) => x.live)
  const open = useUi((x) => { const r = routeOf(x.tabs.find((t) => t.id === x.activeTab)!); return r.type === 'entry' ? r.id : null })
  const split = useUi((x) => x.splitEntryId)
  if (!live?.entry || !['live', 'paused', 'finishing'].includes(live.phase) || live.entry.id === open || live.entry.id === split) return null
  const { entry, phase } = live
  return (
    <div className={`${s.pill} no-drag`} data-phase={phase}>
      <Tooltip label={tr('녹음하는 기록으로 가기')}>
        <button type="button" onClick={() => useUi.getState().openEntry(entry.id)}><i className={s.gem} aria-hidden="true" /><Elapsed /><span className="truncate">{phase === 'paused' ? tr('멈춤@@상태') : entry.title || tr('제목 없는 기록')}</span></button>
      </Tooltip>
      {phase !== 'finishing' && <FlagButton className={s.flag} />}
    </div>
  )
}

const Deck = lazy(deck)
const Ask = lazy(() => import('./Ask'))
/** 기록 화면의 띠와 줄의 시각. 녹음이 없는 기록에서는 코드를 읽지 않는다 */
export function VoiceDeck({ entry, readOnly, track }: { entry: Entry; readOnly: boolean; track: OpenTrack | null }): ReactElement | null {
  const off = useOff()
  const has = useHasVoice(entry.id)
  const here = useVoice((x) => x.live?.entry?.id === entry.id)
  if (off || !(has || here)) return null
  return <Suspense fallback={null}><Deck key={entry.id} entryId={entry.id} readOnly={readOnly || entry.isLocked || !!entry.deletedAt} track={track} /></Suspense>
}
export function VoiceAsk(): ReactElement | null {
  const on = useVoice((x) => x.asking)
  return on ? <Suspense fallback={null}><Ask /></Suspense> : null
}
