/** 찍을 곳과 담을 것을 고르는 막대 */
import { AppWindow, Circle, Eye, EyeOff, Mic, MicOff, Monitor, MousePointer2, RefreshCw, SquareDashed, Timer, Volume2, VolumeX, X } from 'lucide-react'
import { type ReactElement, useCallback, useEffect, useRef, useState } from 'react'
import type { RecordPlan, RecordState, What, WindowChoice } from '../../../../../shared/tools/record'
import { api } from '../../../lib/api'
import { toastError } from '../../../lib/toast'
import { Button } from '../../../ui'
import { dock, Item, useKeys } from '../common/Dock'
import { nudge } from './geometry'
import s from './record.module.css'
import type { Session, View } from './session'
import { type Msg, tr, trLater } from '../../../../../shared/i18n'

const KINDS: readonly { id: What; name: Msg; icon: typeof Monitor; help: Msg }[] = [
  { id: 'region', name: trLater('영역'), icon: SquareDashed, help: trLater('찍을 곳을 끌어서 고르세요 · R을 누르면 시작합니다') },
  { id: 'window', name: trLater('창'), icon: AppWindow, help: trLater('찍을 창을 고르세요') },
  { id: 'screen', name: trLater('전체'), icon: Monitor, help: trLater('이 화면 전체를 찍습니다 · R을 누르면 시작합니다') }
]
const STEP = 10

export function PickBar({ state, view, session, change }: {
  state: RecordState; view: View; session: Session; change: (s: RecordState) => void
}): ReactElement {
  const { plan } = state
  const [chosen, setChosen] = useState<WindowChoice | null>(null)
  /** 방금 누른 것이 안 된 까닭 */
  const [why, setWhy] = useState<string | null>(null)
  const go = useRef<HTMLButtonElement>(null)
  const opening = view.step === 'opening'
  const kind = KINDS.find((k) => k.id === plan.what)!
  useEffect(() => { go.current?.focus() }, [])

  const tune = (x: Partial<RecordPlan>): void => {
    if (opening) return
    setWhy(null)
    void api.record.tune(x).then(change, toastError)
  }
  const pick = (what: What): void => {
    setChosen(null)
    if (what !== plan.what) tune({ what })
  }
  const mic = (): void => (state.micOff ? setWhy(tr('회사 정책으로 마이크를 쓸 수 없습니다.')) : tune({ mic: !plan.mic }))
  const sound = (): void => (state.soundOk ? tune({ sound: !plan.sound }) : setWhy(tr('이 macOS에서는 컴퓨터 소리를 담을 수 없습니다. 14.2부터 됩니다.')))
  const start = (): void => {
    if (opening) return
    setWhy(null)
    const target = plan.what === 'window' ? chosen && { type: 'window' as const, id: chosen.id, name: chosen.name } : state.target
    if (target) session.start(state, target)
    else setWhy(tr('찍을 창을 먼저 고르세요.'))
  }
  const cancel = (): void => (opening ? session.cancel() : void api.record.close().catch(() => {}))
  const arrow = (e: KeyboardEvent): unknown => {
    const t = state.target
    if (plan.what !== 'region' || t?.type !== 'monitor') return false
    const box = nudge(t.box, e.key, e.shiftKey, e.altKey ? 1 : STEP, { width: screen.width, height: screen.height })
    return box ? void api.record.setBox(box).catch(toastError) : false
  }
  useKeys({
    Digit1: () => pick('region'), Digit2: () => pick('window'), Digit3: () => pick('screen'),
    KeyM: mic, KeyS: sound, KeyC: () => tune({ cursor: !plan.cursor }), KeyN: () => tune({ app: !plan.app }),
    KeyT: () => tune({ wait: !plan.wait }), KeyR: start, Escape: cancel, ArrowLeft: arrow, ArrowRight: arrow, ArrowUp: arrow, ArrowDown: arrow
  })
  const help = why ?? (opening ? tr('화면을 여는 중') : chosen ? tr('‘{short}’ 창을 찍습니다 · R을 누르면 시작합니다', { short: short(chosen.name) }) : tr(kind.help))
  return (
    <>
      {plan.what === 'window' && !chosen && <Windows onPick={(w) => { setChosen(w); setWhy(null); go.current?.focus() }} />}
      <p className={dock.help} role="status">{help}</p>
      <div className={`${dock.bar} drag`} role="toolbar" aria-label={tr('화면 녹화')}>
        {KINDS.map((k, i) => <Item key={k.id} icon={k.icon} label={tr(k.name)} hint={String(i + 1)} on={k.id === plan.what} onPress={() => pick(k.id)} />)}
        <i />
        <Item
          icon={plan.mic && !state.micOff ? Mic : MicOff} label={tr('마이크')} hint="M" kind="toggle"
          on={plan.mic && !state.micOff} dim={state.micOff} onPress={mic} />
        <Item
          icon={plan.sound && state.soundOk ? Volume2 : VolumeX} label={tr('컴퓨터 소리')} hint="S" kind="toggle"
          on={plan.sound && state.soundOk} dim={!state.soundOk} onPress={sound} />
        <Item icon={MousePointer2} label={tr('커서 강조')} hint="C" kind="toggle" on={plan.cursor} onPress={() => tune({ cursor: !plan.cursor })} />
        <Item icon={plan.app ? Eye : EyeOff} label={tr('DotMemo 보이기')} hint="N" kind="toggle" on={plan.app} onPress={() => tune({ app: !plan.app })} />
        <Item icon={Timer} label={tr('3초 뒤')} hint="T" kind="toggle" on={plan.wait} onPress={() => tune({ wait: !plan.wait })} />
        <i />
        <Item ref={go} icon={Circle} label={tr('녹화')} hint="R" kind="go" dim={opening} onPress={start} />
        <Item icon={X} label={tr('닫기')} hint="Esc" onPress={cancel} />
      </div>
    </>
  )
}
const short = (name: string): string => (name.length > 24 ? `${name.slice(0, 23)}…` : name)

/** 열려 있는 창의 목록 */
function Windows({ onPick }: { onPick: (w: WindowChoice) => void }): ReactElement {
  const [list, setList] = useState<WindowChoice[] | null>(null)
  const look = useCallback((): void => {
    setList(null)
    void api.record.windows().then(setList, (e: unknown) => {
      setList([])
      toastError(e)
    })
  }, [])
  useEffect(look, [look])
  return (
    <section className={`${dock.card} ${s.windows}`} aria-label={tr('열려 있는 창')}>
      <header>
        <h2>{tr('찍을 창')}</h2>
        <Button size="sm" variant="ghost" icon={RefreshCw} onClick={look}>{tr('다시 찾기')}</Button>
      </header>
      <div className={s.grid} aria-busy={!list}>
        {list?.map((w) => (
          <button key={w.id} type="button" title={w.name} onClick={() => onPick(w)}>
            <img src={w.picture} alt="" />
            <span>{w.icon && <img src={w.icon} alt="" />}<b>{w.name}</b></span>
          </button>
        ))}
        {!list && <p>{tr('창을 찾는 중')}</p>}
        {list && !list.length && <p>{tr('찍을 수 있는 창이 없습니다. 최소화한 창은 펼친 뒤 다시 찾으세요.')}</p>}
      </div>
    </section>
  )
}
