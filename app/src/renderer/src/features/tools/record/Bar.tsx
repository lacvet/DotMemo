/** 녹화 막대. 고르기, 세기, 찍는 중, 끝 카드를 한 창에서 차례로 보인다 */
import { type ReactElement, useEffect, useState, useSyncExternalStore } from 'react'
import type { RecordState } from '../../../../../shared/tools/record'
import { api } from '../../../lib/api'
import { toastError } from '../../../lib/toast'
import { useFit } from '../common/Dock'
import { DoneCard } from './DoneCard'
import { CountBar, LiveBar } from './LiveBar'
import { Denied, Notice, Trouble } from './Notice'
import { PickBar } from './PickBar'
import s from './record.module.css'
import type { Session } from './session'
import { tr } from '../../../../../shared/i18n'

export function Bar({ session }: { session: Session }): ReactElement {
  const view = useSyncExternalStore(session.subscribe, session.snapshot)
  const [state, setState] = useState<RecordState | null>(null)
  const locked = useLocked()
  const box = useFit((w, h) => api.record.fit(w, h))
  useEffect(() => {
    const read = (): void => void api.record.state().then(setState, toastError)
    read()
    return api.on('tool:changed', read)
  }, [])
  useEffect(() => {
    // 지난번에 끝내지 못한 녹화를 마무리한다
    if (state?.left) session.recover(state.left.name)
    if (state?.shown) session.show(state.shown)
    // 다른 앱에서 단축키로 끝냈거나 앱을 끄는 중이다
    if (state?.stop) session.stop()
  }, [state, session])

  return <div ref={box} className={s.dock} style={{ maxWidth: screen.availWidth }}>{state && page(state)}</div>

  function page(st: RecordState): ReactElement | null {
    switch (view.step) {
      case 'pick':
      case 'opening':
        // 이어 할 녹화를 찾거나 여는 중이다
        if (st.phase === 'finishing' || st.shown) return null
        if (!st.granted) return <Denied from={st.from} />
        if (st.full) return <Notice title={tr('저장할 자리가 모자랍니다')}><p>{st.full}</p></Notice>
        return <PickBar state={st} view={view} session={session} change={setState} />
      case 'count': return <CountBar view={view} session={session} />
      case 'live':
      case 'paused': return <LiveBar state={st} view={view} session={session} />
      case 'finishing':
      case 'done': return <DoneCard state={st} view={view} session={session} locked={locked} />
      case 'trouble': return <Trouble why={view.why ?? tr('까닭을 알 수 없습니다.')} kept={view.kept} opening={!!st.shown} from={st.from} retry={() => session.recover()} />
    }
  }
}
function useLocked(): boolean {
  const [locked, setLocked] = useState(false)
  useEffect(() => {
    const put = (x: { enabled: boolean; unlocked: boolean }): void => setLocked(x.enabled && !x.unlocked)
    void api.lock.state().then(put, () => {})
    return api.on('lock:changed', put)
  }, [])
  return locked
}
