/** 찍는 막대 */
import { Camera, Check, EyeOff, ImageMinus, Pause, Play, Timer, X } from 'lucide-react'
import { type ReactElement, useCallback, useEffect, useState } from 'react'
import { tr } from '../../../../../shared/i18n'
import { MOST_STEPS, type StepsState } from '../../../../../shared/tools/steps'
import { api, isMac } from '../../../lib/api'
import { toastError } from '../../../lib/toast'
import { dock, Item, useKeys } from '../common/Dock'
import { useMissed } from './hooks'
import { KeyCard } from './KeyCard'
import { useSmall } from './pictures'
import s from './steps.module.css'

const MARKS: Record<string, string> = { Ctrl: '⌘', Alt: '⌥', Shift: '⇧' }
/** 자판의 키를 하나씩 */
export const keycaps = (keys: string): string[] => keys.split('+').filter(Boolean).map((k) => (isMac ? (MARKS[k] ?? k) : k))
const COUNTS = [3, 2, 1] as const
const run = (f: () => Promise<unknown>) => (): void => void f().catch(toastError)

export function LiveBar({ state }: { state: StepsState }): ReactElement {
  const [keying, setKeying] = useState(false)
  const stopKeying = useCallback(() => setKeying(false), [])
  const missed = useMissed(state)
  const paused = state.phase === 'paused'
  const only = state.only !== null
  const counting = state.wait > 0
  const full = !only && state.count >= MOST_STEPS
  const hit = useHit(state.pending)
  const shoot = run(() => api.steps.shoot(3))
  const toggle = run(() => (paused ? api.steps.goOn() : api.steps.pause()))
  const undo = run(() => api.steps.undo())
  const finish = run(() => (only ? api.steps.leave() : api.steps.finish()))
  useKeys({
    KeyD: () => (paused || full || counting ? undefined : shoot()), Digit3: () => (paused || full || counting ? undefined : shoot()),
    Backspace: () => (only || counting ? undefined : undo()), KeyP: () => (only ? undefined : toggle()), KeyF: () => (only || counting ? undefined : finish()),
    Escape: () => (counting ? run(() => api.steps.unshoot())() : false)
  })
  const alert = state.broken ?? state.why
    ?? (state.black ? tr('화면이 검게 찍혔습니다. 이 앱이나 회사 정책이 찍기를 막은 것 같습니다')
      : missed.alert ? tr('너무 빨라 {n}장을 놓쳤습니다. 그 화면을 다시 찍으세요', { n: missed.alert })
        : full ? tr('200단계까지 찍을 수 있습니다. 끝내고 다듬으세요') : null)
  const help = counting ? tr('메뉴를 펼치거나 커서를 올려 두세요. 0이 되면 찍습니다')
    : alert ? null
      : paused ? tr('멈췄습니다. 찍는 키는 지금 다른 앱의 것입니다')
        : only ? tr('{n}단계의 화면을 다시 찍습니다. 한 장을 찍으면 돌아갑니다', { n: state.only! })
          : state.count === 0 ? tr('누를 곳에 커서를 두고 찍는 키를 누르세요. 고리가 번쩍이면 누르면 됩니다') : null
  const trouble = !!state.why || !!state.broken
  const note = state.pending ? tr('적는 중') : only ? tr('다시 찍기') : paused ? tr('멈춤@@상태') : missed.note ? tr('{n}장 놓침', { n: missed.note }) : tr('찍는 중')
  return (
    <>
      {keying ? <KeyCard onClose={stopKeying} />
        : counting || help ? <p className={dock.help} role="status">{help}</p>
          : alert ? <p className={dock.help} role="alert">{alert}</p> : null}
      <div className={`${dock.bar} drag`} role="toolbar" aria-label={paused ? tr('기록을 멈췄습니다') : tr('절차를 기록하는 중')}>
        <Shots state={state} />
        <p className={s.count} role="status">
          <b key={only ? 'only' : state.count}>{only ? tr('{n}단계', { n: state.only! }) : tr('{n}단계@@수', { n: state.count })}</b>
          <span><i data-kind={trouble ? 'bad' : paused || missed.note ? 'warn' : 'live'} aria-hidden />{note}</span>
        </p>
        <i />
        {counting ? (
          <div className={s.countdown} role="timer" aria-live="assertive">
            <b key={state.wait}>{state.wait}</b>
            <span className={s.gems} aria-hidden="true">{COUNTS.map((n) => <i key={n} data-on={state.wait <= n || undefined} />)}</span>
          </div>
        ) : (
          <button type="button" className={`${s.press} no-drag`} data-hit={hit || undefined} data-off={state.broken ? true : undefined} data-dim={paused || full || undefined} onClick={() => setKeying(true)}>
            <span>{keycaps(state.keys).map((k) => <kbd key={k}>{k}</kbd>)}</span>
            <small>{state.broken ? tr('다른 키로 바꾸기') : state.keys ? tr('커서를 두고 누르세요') : tr('찍는 키 정하기')}</small>
          </button>
        )}
        {counting ? <Item icon={X} label={tr('그만두기@@시작 전')} hint="Esc" onPress={run(() => api.steps.unshoot())} />
          : <Item icon={Timer} label={tr('3초 뒤')} hint="D" kind={state.broken ? 'toggle' : undefined} on={state.broken ? true : undefined} dim={paused || full} onPress={shoot} />}
        {!only && <Item icon={ImageMinus} label={tr('방금 것 빼기')} hint="⌫" kind={state.black ? 'toggle' : undefined} on={state.black ? true : undefined} dim={counting || !state.count} onPress={undo} />}
        {!only && <Item icon={paused ? Play : Pause} label={paused ? tr('이어 찍기') : tr('멈춤')} hint="P" kind={paused ? 'toggle' : undefined} on={paused ? true : undefined} onPress={toggle} />}
        <i />
        {only ? <Item icon={X} label={tr('그만두기@@시작 전')} onPress={finish} /> : <Item icon={Check} label={tr('끝내기')} hint="F" kind="done" dim={counting} onPress={finish} />}
      </div>
    </>
  )
}

/** 화면에 읽은 것이 늘면 글쇠를 잠깐 눌러 보인다 */
function useHit(pending: number): boolean {
  const [hit, setHit] = useState(false)
  const [last, setLast] = useState(pending)
  if (pending !== last) {
    setLast(pending)
    if (pending > last) setHit(true)
  }
  useEffect(() => {
    if (!hit) return
    const t = setTimeout(() => setHit(false), 140)
    return () => clearTimeout(t)
  }, [hit])
  return hit
}

function Shots({ state }: { state: StepsState }): ReactElement {
  const picture = useSmall(state.id, state.last)
  if (!state.last) return <span className={s.shots}><span className={s.none}><Camera size={18} aria-hidden /></span></span>
  return (
    <span className={s.shots}>
      {state.count > 2 && <i className={s.third} />}
      {state.count > 1 && <i className={s.second} />}
      <span key={state.last} className={s.pic} data-black={state.black || undefined}>
        {picture && <img src={picture} alt="" draggable={false} />}
        {state.black && <EyeOff size={18} aria-hidden />}
      </span>
    </span>
  )
}
