/** 세는 중과 찍는 중의 막대 */
import { Flag, Mic, MicOff, Pause, Play, Square, X } from 'lucide-react'
import { type ReactElement, useEffect, useRef, useState } from 'react'
import type { RecordState } from '../../../../../shared/tools/record'
import { fileSize } from '../../../lib/format'
import { useSettings } from '../../../lib/queries'
import { formatShortcut } from '../../../lib/shortcuts'
import { dock, Item, useKeys } from '../common/Dock'
import { clock } from './geometry'
import s from './record.module.css'
import type { Session, View } from './session'
import { tr } from '../../../../../shared/i18n'

/** 세는 동안 하나씩 켜지는 마름모 */
const COUNTS = [3, 2, 1] as const

export function CountBar({ view, session }: { view: View; session: Session }): ReactElement {
  useKeys({ Escape: session.cancel, KeyR: session.cancel })
  return (
    <div className={`${dock.bar} drag`} role="toolbar" aria-label={tr('화면 녹화')}>
      <p className={s.count} role="timer" aria-live="assertive"><b key={view.left}>{view.left}</b><span>{tr('초 뒤에 시작합니다')}</span></p>
      <span className={s.gems} aria-hidden="true">{COUNTS.map((n) => <i key={n} data-on={view.left <= n || undefined} />)}</span>
      <Item icon={X} label={tr('그만두기@@시작 전')} hint="Esc" onPress={session.cancel} />
    </div>
  )
}

/** 소리의 크기를 살피는 간격 */
const LISTEN = 80
/** 이만큼 조용하면 마이크를 확인하라고 알린다 */
const QUIET = 6000
const FAINT = 0.08
/** 커질 때는 바로, 작아질 때는 천천히 내려간다. 말 사이에 깜빡이지 않는다 */
const FALL = 0.82

export function LiveBar({ state, view, session }: { state: RecordState; view: View; session: Session }): ReactElement {
  const paused = view.step === 'paused'
  const micOn = !!view.mic?.on
  const [quiet, setQuiet] = useState(false)
  const meter = useRef<HTMLSpanElement>(null)
  const time = useRef<HTMLElement>(null)
  const key = useSettings()['v5_tool_record_key']
  // 시각과 소리의 크기는 자주 바뀐다. 화면 전체를 다시 그리지 않고 그 자리만 고친다
  useEffect(() => {
    let since = performance.now()
    let shown = 0
    const tick = (): void => {
      const text = clock(session.elapsed())
      if (time.current && time.current.textContent !== text) time.current.textContent = text
      if (!meter.current) return
      const level = paused ? 0 : session.level()
      shown = Math.max(level, shown * FALL)
      meter.current.style.setProperty('--level', String(Math.round(shown * 100) / 100))
      const now = performance.now()
      if (level > FAINT || !micOn || paused) since = now
      setQuiet(now - since > QUIET)
    }
    tick()
    const t = setInterval(tick, LISTEN)
    return () => clearInterval(t)
  }, [session, paused, micOn])
  useKeys({ KeyP: session.toggle, KeyM: session.mark, KeyR: session.stop })

  const help = view.why ?? (quiet ? tr('소리가 들어오지 않습니다. 마이크({name})를 확인하세요', { name: view.mic!.name }) : paused ? tr('멈췄습니다. 멈춘 동안은 영상에 들어가지 않습니다') : seen(state, key ?? ''))
  return (
    <>
      {help && <p className={dock.help} role="status">{help}</p>}
      <div className={`${dock.bar} drag`} role="toolbar" aria-label={paused ? tr('녹화를 멈췄습니다') : tr('녹화하는 중')}>
        <div className={s.now} data-paused={paused || undefined}>
          <i aria-hidden="true" />
          <p>
            <b ref={time} role="timer" aria-label={tr('찍은 시간')} />
            <span>{paused ? tr('멈춤@@상태') : tr('{fileSize} · 저장 중', { fileSize: fileSize(view.bytes) })}</span>
          </p>
          {view.sound && <span ref={meter} className={s.meter} aria-hidden="true" />}
        </div>
        <i />
        <Item icon={paused ? Play : Pause} label={paused ? tr('이어 찍기') : tr('멈춤')} hint="P" onPress={session.toggle} />
        <Item icon={Flag} label={view.marks ? tr('표시 {marks}', { marks: view.marks }) : tr('표시')} hint="M" onPress={session.mark} />
        {view.mic && <Item icon={micOn ? Mic : MicOff} label={tr('마이크')} kind="toggle" on={micOn} onPress={session.mute} />}
        <i />
        <Item icon={Square} label={tr('끝내기')} hint="R" kind="go" onPress={session.stop} />
      </div>
    </>
  )
}
/** 막대가 영상에 찍히는지, 다른 앱에서 어떻게 끝내는지 */
function seen(state: RecordState, key: string): string {
  const t = state.target
  const whole = t?.type === 'monitor' && t.box.w === 1 && t.box.h === 1
  return [
    state.unseen ? tr('이 막대는 녹화에 찍히지 않습니다') : whole ? tr('이 막대가 녹화에 함께 찍힐 수 있습니다') : '',
    key && tr('끝내기 {formatShortcut}', { formatShortcut: formatShortcut(key) })
  ].filter(Boolean).join(' · ')
}
