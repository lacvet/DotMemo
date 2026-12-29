/** 편집 창 머리줄의 '?'. 단축키 표를 열고, 처음 쓰는 사람에게 화면 안내를 한 번만 권한다 */
import { CircleQuestionMark } from 'lucide-react'
import { type ReactElement, useEffect, useRef, useState } from 'react'
import { create } from 'zustand'
import { api } from '../../../lib/api'
import { useSettings } from '../../../lib/queries'
import { toastError } from '../../../lib/toast'
import { IconButton } from '../../../ui'
import type { KeyGroup } from './keys/model'
import { KeySheet } from './keys/KeySheet'
import { Tip } from './tour/Tip'
import { type Stop, stopsNow, Tour } from './tour/Tour'
import tour from './tour/tour.module.css'
import s from './help.module.css'
import { tr, } from '../../../../../shared/i18n'

const useHelp = create<{ open: 'keys' | 'tour' | null }>(() => ({ open: null }))
/** '?' 글쇠로 연다 */
export const openHelp = (): void => useHelp.setState({ open: 'keys' })

interface Props {
  /** 도구의 id. 안내를 권했는지 이 이름으로 적는다 */
  id: string
  name: string
  groups(): KeyGroup[]
  stops: readonly Stop[]
  /** 짚을 것이 화면에 있고 하던 일이 없다 */
  ready: boolean
  /** 지금 권해도 되는지. 이미 하던 일이 있으면 막아선다. 적지 않으면 ready와 같다 */
  offer?: boolean
  /** ready가 아닐 때 언제 볼 수 있는지 */
  later: string
  /** 표나 안내를 열 때. 재생을 멈추는 것처럼 뒤에서 돌던 것을 쉬게 한다 */
  onOpen?(): void
}
/** 말풍선 밖에서 눌러도 접지 않는 글쇠. 말풍선의 단추로 가는 길이다 */
const PASSING = ['Tab', 'Shift', 'Control', 'Meta', 'Alt']
const COUNT = ['한', '두', '세', '네', '다섯']
export function Help({ id, name, groups, stops, ready, offer = ready, later, onOpen }: Props): ReactElement {
  const { open } = useHelp()
  const done = useSettings()['v5_tours_done']!.split(',').includes(id)
  const box = useRef<HTMLSpanElement>(null)
  const [asking, setAsking] = useState(false)
  const asked = useRef(false)
  /** 답을 들었거나 그냥 쓰기 시작했다. 다시 권하지 않는다 */
  const settle = (): void => {
    setAsking(false)
    if (!done) void api.settings.toured(id).catch(toastError)
  }
  const show = (what: 'keys' | 'tour' | null): void => {
    useHelp.setState({ open: what })
    // 권하기 전에 표만 열어 본 것은 답이 아니다
    if (what === 'tour' || (what && asking)) settle()
  }
  const last = useRef(settle)
  last.current = settle
  const opening = useRef(onOpen)
  opening.current = onOpen
  useEffect(() => { if (open) opening.current?.() }, [open])
  useEffect(() => {
    if (!offer || asked.current) return
    // 설정을 읽은 뒤에 정한다. 읽기 전에는 이미 본 사람에게도 권할 수 있다
    let on = true
    void api.settings.all().then((x) => {
      if (!on || asked.current) return
      asked.current = true
      setAsking(!(x['v5_tours_done'] ?? '').split(',').includes(id))
    }).catch(() => {})
    return () => { on = false }
  }, [offer, id])
  useEffect(() => {
    if (!asking) return
    // 말풍선 밖을 누르거나 글쇠를 쓰면 접는다. 누른 것은 그대로 듣는다
    const away = (e: Event): void => {
      if ((e.target as Element).closest?.(`.${tour['tip']}`) || (e instanceof KeyboardEvent && PASSING.includes(e.key))) return
      last.current()
    }
    window.addEventListener('pointerdown', away, true)
    window.addEventListener('keydown', away, true)
    return () => {
      window.removeEventListener('pointerdown', away, true)
      window.removeEventListener('keydown', away, true)
    }
  }, [asking])
  return (
    <span ref={box} className={s.help} data-new={asking || undefined}>
      <IconButton icon={CircleQuestionMark} label={tr('단축키와 화면 안내')} shortcut="?" onClick={() => show('keys')} />
      {asking && !open && (
        <Tip at={() => box.current} side="bottom" label={tr('화면 안내')}>
          <div role="status">
            <strong>{tr('처음이시면 {한} 곳만 짚어 드립니다', { 한: COUNT[stopsNow(stops).length - 1]! })}</strong>
            <p>{tr('그냥 시작해도 됩니다. 안내와 단축키는 언제든 여기 ‘?’에 있습니다.')}</p>
          </div>
          <footer>
            <button type="button" onClick={settle}>{tr('괜찮습니다')}</button>
            <button type="button" className={tour['main']} onClick={() => show('tour')}>{tr('보기')}</button>
          </footer>
        </Tip>
      )}
      {open === 'keys' && (
        <KeySheet title={tr('{name} 단축키', { name })} groups={groups()} onTour={ready ? () => show('tour') : null} later={later} onClose={() => show(null)} />
      )}
      {open === 'tour' && <Tour stops={stops} onEnd={() => show(null)} />}
    </span>
  )
}
