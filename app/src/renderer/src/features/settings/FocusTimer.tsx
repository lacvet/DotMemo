/** 집중 타이머: 25분 집중, 5분 휴식, 네 번마다 15분 휴식 */
import { Pause, Play, SkipForward, X } from 'lucide-react'
import type { ReactElement } from 'react'
import { create } from 'zustand'
import { toast } from '../../lib/toast'
import { IconButton } from '../../ui'
import s from './settings.module.css'
import { type Msg, tr, trLater } from '../../../../shared/i18n'

type Phase = 'focus' | 'short' | 'long'
const MINUTES: Record<Phase, number> = { focus: 25, short: 5, long: 15 }
const LABEL: Record<Phase, Msg> = { focus: trLater('집중'), short: trLater('휴식'), long: trLater('긴 휴식') }
export interface TimerState { phase: Phase; /** 끝낸 집중 횟수 */ rounds: number; left: number; endsAt: number | null }

export const startPhase = (phase: Phase, rounds: number, now: number): TimerState => ({ phase, rounds, left: MINUTES[phase] * 60_000, endsAt: now + MINUTES[phase] * 60_000 })
export function nextPhase(t: TimerState, now: number): TimerState {
  if (t.phase !== 'focus') return startPhase('focus', t.rounds, now)
  const rounds = t.rounds + 1
  return startPhase(rounds % 4 ? 'short' : 'long', rounds, now)
}

const useTimer = create<{ t: TimerState | null }>()(() => ({ t: null }))
let ticker = 0
const stopTicker = (): void => { clearInterval(ticker); ticker = 0 }
/** 화면이 잠기거나 창을 숨겨도 이어지도록 컴포넌트 밖에서 잰다 */
function tick(): void {
  const t = useTimer.getState().t
  if (!t?.endsAt) {
    stopTicker()
    return
  }
  const now = Date.now()
  if (now < t.endsAt) {
    useTimer.setState({ t: { ...t, left: t.endsAt - now } })
    return
  }
  const next = nextPhase(t, now)
  useTimer.setState({ t: next })
  const text = t.phase === 'focus' ? tr('집중 시간이 끝났습니다. {MINUTES}분 쉬세요.', { MINUTES: MINUTES[next.phase] }) : tr('휴식이 끝났습니다. 다시 집중할 시간입니다.')
  toast(text)
  if (notify && document.visibilityState === 'hidden') new Notification(tr('집중 타이머'), { body: text })
}
function set(t: TimerState | null): void {
  useTimer.setState({ t })
  if (t?.endsAt && !ticker) ticker = window.setInterval(tick, 500)
}
let notify = true
export function openFocusTimer(allowNotification: boolean): void {
  notify = allowNotification
  if (!useTimer.getState().t) set(startPhase('focus', 0, Date.now()))
}
const clock = (ms: number): string => { const sec = Math.ceil(ms / 1000); return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}` }

export function FocusTimer(): ReactElement | null {
  const t = useTimer((x) => x.t)
  if (!t) return null
  const now = Date.now()
  return (
    <section className={s.timer} aria-label={tr('집중 타이머')}>
      <strong>{clock(t.left)}</strong>
      <span>{tr(LABEL[t.phase])}{t.rounds ? tr(' · {rounds}회 완료', { rounds: t.rounds }) : ''}</span>
      {t.endsAt ? <IconButton icon={Pause} size="sm" label={tr('잠시 멈춤')} onClick={() => set({ ...t, left: t.endsAt! - now, endsAt: null })} /> : <IconButton icon={Play} size="sm" label={tr('계속')} onClick={() => set({ ...t, endsAt: now + t.left })} />}
      <IconButton icon={SkipForward} size="sm" label={t.phase === 'focus' ? tr('휴식으로 넘어가기') : tr('집중으로 넘어가기')} onClick={() => set(nextPhase(t, now))} />
      <IconButton icon={X} size="sm" label={tr('타이머 끄기')} onClick={() => set(null)} />
    </section>
  )
}
