/** 녹음하는 동안의 띠. 기록의 머리줄 아래에 붙어 본문을 내려도 보인다 */
import { tr, trLater } from '../../../../../shared/i18n'
import { ChevronDown, CircleAlert, Mic, Pause, Square } from 'lucide-react'
import { type ReactElement, type ReactNode, useEffect, useRef } from 'react'
import type { VoiceLive } from '../../../../../shared/tools/voice'
import { api } from '../../../lib/api'
import { fileSize } from '../../../lib/format'
import { toastError } from '../../../lib/toast'
import { Menu, type MenuItem } from '../../../ui'
import { Elapsed, FlagButton, hold } from './Bits'
import { beat, elapsed } from './live'
import s from './deck.module.css'
import { drawLive } from './wave'

const order = (x: Parameters<typeof api.voice.order>[0]): void => void api.voice.order(x).catch(toastError)
const SAY = { opening: trLater('마이크를 여는 중입니다'), finishing: trLater('녹음을 마무리하는 중입니다'), rescuing: trLater('앞서 끝맺지 못한 녹음을 마무리하는 중입니다') }
const DRAW = 50

export const micItems = (live: Pick<VoiceLive, 'mics' | 'mic'>): MenuItem[] => live.mics.length
  ? live.mics.map((m) => ({ label: m.name, checked: m.id === live.mic, toggle: 'radio', onSelect: () => order({ what: 'mic', mic: m.id }) }))
  : [{ heading: tr('찾은 마이크가 없습니다') }]
export function MicMenu({ live, children }: { live: VoiceLive; children: ReactElement }): ReactElement {
  return <Menu align="end" trigger={children} items={() => micItems(live)} />
}
/** 띠 아래의 한 줄 */
export function Tell({ calm, icon: Icon = CircleAlert, children }: { calm?: boolean; icon?: typeof CircleAlert; children: ReactNode }): ReactElement {
  return <div className={s.tell} role="status" data-calm={calm || undefined} onMouseDown={hold}><Icon size={17} />{children}</div>
}

export function LiveStrip({ live }: { live: VoiceLive }): ReactElement {
  const { phase } = live
  const mic = live.mics.find((m) => m.id === live.mic)?.name ?? tr('마이크')
  if (phase === 'trouble')
    return (
      <Tell>
        <span>{live.why ?? tr('녹음하지 못했습니다.')}</span>
        <button type="button" className={s.btn} onClick={() => void api.voice.openSettings().catch(toastError)}>{tr('마이크 설정 열기')}</button>
        <button type="button" className={s.btn} onClick={() => void api.voice.cancel().catch(toastError)}>{tr('닫기')}</button>
      </Tell>
    )
  if (phase === 'ask') return <></>
  const taping = phase === 'live' || phase === 'paused'
  return (
    <>
      <section className={s.strip} data-phase={phase} aria-label={tr('회의 녹음')} onMouseDown={hold}>
        <div className={s.now}>
          <i className={s.gem} aria-hidden="true" />
          {taping ? <p><Elapsed /><Sub paused={phase === 'paused'} /></p> : <p className={s.say} role="status">{tr(phase === 'opening' ? SAY.opening : live.rescued ? SAY.rescuing : SAY.finishing)}</p>}
        </div>
        {taping && (
          <>
            <Wave flags={live.flags} on={phase === 'live'} />
            <div className={s.tools}>
              <MicMenu live={live}><button type="button" className={s.btn} aria-label={tr('마이크: {name}', { name: mic })} title={tr('마이크: {name}', { name: mic })}><Mic size={16} /><ChevronDown size={12} /></button></MicMenu>
              <FlagButton className={s.btn}><><span>{tr('표시')}</span>{live.flags.length > 0 && <em>{live.flags.length}</em>}</></FlagButton>
              {phase === 'live'
                ? <button type="button" className={s.btn} aria-label={tr('멈춤')} onClick={() => order({ what: 'pause' })}><Pause size={16} /><span>{tr('멈춤')}</span></button>
                : <button type="button" className={s.btn} aria-label={tr('이어 녹음')} onClick={() => order({ what: 'resume' })}><Mic size={16} /><span>{tr('이어 녹음')}</span></button>}
              <button type="button" className={s.btn} data-kind="end" onClick={() => order({ what: 'stop' })}><Square size={12} />{tr('끝내기')}</button>
            </div>
          </>
        )}
      </section>
      {taping && live.why
        ? <Tell><span>{live.why}</span><MicMenu live={live}><button type="button" className={s.btn}>{tr('마이크 고르기')}</button></MicMenu></Tell>
        : live.hush === 'mic'
          ? <Tell><span>{tr('6초째 소리가 들어오지 않습니다. ‘{mic}’의 소리가 켜져 있는지 확인하세요.', { mic })}</span><MicMenu live={live}><button type="button" className={s.btn}>{tr('마이크 바꾸기')}</button></MicMenu></Tell>
          : live.hush === 'long' && (
            <Tell>
              <span>{tr('오래 조용합니다. 회의가 끝났으면 녹음을 끝내세요.')}</span>
              <button type="button" className={s.btn} onClick={() => order({ what: 'stay' })}>{tr('계속 녹음')}</button>
              <button type="button" className={s.btn} onClick={() => order({ what: 'stop' })}>{tr('끝내기')}</button>
            </Tell>
          )}
    </>
  )
}
function Sub({ paused }: { paused: boolean }): ReactElement {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const tick = (): void => { if (ref.current) ref.current.textContent = paused ? tr('멈춤 · 소리를 담지 않습니다') : tr('저장 중 · {size}', { size: fileSize(beat.bytes) }) }
    tick()
    const t = setInterval(tick, 1000)
    return () => clearInterval(t)
  }, [paused])
  return <small ref={ref} />
}
function Wave({ flags, on }: { flags: readonly number[]; on: boolean }): ReactElement {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const tick = (): void => { if (ref.current && !document.hidden) drawLive(ref.current, { now: elapsed(), recent: beat.recent, flags, on }) }
    tick()
    const sizes = new ResizeObserver(tick)
    sizes.observe(ref.current!)
    const t = on ? setInterval(tick, DRAW) : 0
    return () => {
      sizes.disconnect()
      clearInterval(t)
    }
  }, [flags, on])
  return <span className={s.wave} aria-hidden="true"><canvas ref={ref} /></span>
}
