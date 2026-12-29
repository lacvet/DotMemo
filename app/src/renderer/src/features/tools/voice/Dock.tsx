/** 다른 앱을 볼 때 떠 있는 작은 막대. 녹음하는 것을 잊지 않게 숨길 수 없다 */
import { tr, trLater } from '../../../../../shared/i18n'
import { ArrowRight, Flag } from 'lucide-react'
import { type ReactElement, useEffect, useRef, useState } from 'react'
import { type VoiceDesk, voiceClock } from '../../../../../shared/tools/voice'
import { api } from '../../../lib/api'
import { toastError } from '../../../lib/toast'
import { dock, Item, useFit } from '../common/Dock'
import s from './dock.module.css'
import type { Session } from './session'
import { drawLive } from './wave'

const DRAW = 100
const HUSH = { mic: trLater('소리가 들어오지 않습니다. 마이크를 확인하세요'), long: trLater('오래 조용합니다. 회의가 끝났으면 기록에서 끝내세요') }

export function Dock({ session }: { session: Session }): ReactElement {
  const [desk, setDesk] = useState<VoiceDesk | null>(null)
  const box = useFit((w, h) => api.voice.fit(w, h))
  const time = useRef<HTMLElement>(null)
  const wave = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const read = (): void => void api.voice.desk().then((d) => {
      setDesk(d)
      session.follow(d)
    }, toastError)
    read()
    return api.on('tool:changed', read)
  }, [session])
  const live = desk?.live
  const paused = live?.phase === 'paused'
  useEffect(() => {
    const tick = (): void => {
      // 숨은 동안에는 그리지 않는다
      if (document.hidden) return
      const now = session.elapsed()
      const text = voiceClock(now)
      if (time.current && time.current.textContent !== text) time.current.textContent = text
      if (wave.current) drawLive(wave.current, { now, recent: session.recent, flags: live?.flags ?? [], on: !paused })
    }
    tick()
    const t = setInterval(tick, DRAW)
    return () => clearInterval(t)
  }, [session, live, paused])
  const help = live && (live.why ?? (live.hush && tr(HUSH[live.hush])))
  const name = live?.entry?.title || (desk?.locked ? tr('앱이 잠겨 있습니다') : tr('제목 없는 기록'))
  return (
    <div ref={box} className={s.dock}>
      {help && <p className={dock.help} role="status">{help}</p>}
      <div className={`${dock.bar} drag`} role="toolbar" aria-label={paused ? tr('녹음을 멈췄습니다') : tr('녹음하는 중')}>
        <div className={s.now} data-paused={paused || undefined}>
          <i aria-hidden="true" />
          <p><b ref={time} role="timer" aria-label={tr('녹음한 시간')} /><small className="truncate">{paused ? tr('멈춤@@상태') : name}</small></p>
          <span aria-hidden="true"><canvas ref={wave} /></span>
        </div>
        <i />
        <Item icon={Flag} label={live?.flags.length ? tr('표시 {n}', { n: live.flags.length }) : tr('표시')} onPress={() => void api.voice.flag(session.elapsed()).catch(toastError)} />
        <Item icon={ArrowRight} label={tr('기록으로')} onPress={() => void api.voice.back().catch(toastError)} />
      </div>
    </div>
  )
}
