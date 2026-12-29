/** 동영상 편집 창의 뼈대 */
import { Film } from 'lucide-react'
import { lazy, type ReactElement, Suspense, useEffect } from 'react'
import { api } from '../../../lib/api'
import { useSettings } from '../../../lib/queries'
import { toastError } from '../../../lib/toast'
import { DropHint } from '../common/DropHint'
import { unlocked } from '../common/unlocked'
import s from './editor.module.css'
import { useKeys } from './keys'
import { take } from './state/desk'
import { beginJob } from './state/jobs'
import { followMode, useMode } from './state/mode'
import { shutOf, useVideo } from './state/store'
import { Timeline } from './timeline/Timeline'
import { Header } from './view/Header'
import { Props } from './view/Props'
import { Stage } from './view/Stage'
import { Start } from './view/Start'
import { tr } from '../../../../../shared/i18n'

/** 전문가 모드를 켤 때만 읽는다 */
const Shelf = lazy(() => import('./expert/Shelf'))

export function Editor(): ReactElement {
  const id = useVideo((x) => (x.history ? x.id : null))
  const ready = useVideo((x) => x.ready)
  const busy = useVideo(shutOf)
  const expert = useMode((x) => x.expert)
  const settings = useSettings()
  useKeys()
  useEffect(() => {
    // 뜨는 사이에 잠겼으면 풀린 뒤에 읽는다
    const read = (): void => void unlocked(() => api.video.inbox()).then((x) => take(x, beginJob)).catch(toastError)
    read()
    const off = [
      followMode(),
      api.on('tool:changed', read),
      // 잠긴 동안 숨어 있던 창을 다시 보인다
      api.on('lock:changed', (x) => { if (!x.enabled || x.unlocked) void api.video.reveal().catch(() => {}) })
    ]
    return () => { for (const f of off) f() }
  }, [])
  // biome-ignore lint/correctness/useExhaustiveDependencies: 테마가 바뀐 뒤에 색을 읽는다
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const css = getComputedStyle(document.documentElement)
      void api.video.frame(css.getPropertyValue('--titlebar').trim(), css.getPropertyValue('--text').trim()).catch(() => {})
    })
    return () => cancelAnimationFrame(frame)
  }, [settings])
  return (
    <div className={s.root} inert={busy !== null}>
      <Header />
      <main className={s.main} data-expert={(expert && id !== null) || undefined}>
        {id ? <>{expert && <Suspense fallback={<div className={s.wait} />}><Shelf /></Suspense>}<Stage key={id} /><Props /></> : ready && busy === null && <Start />}
        <DropHint icon={Film} note={id !== null && tr('재생 자리에 끼워 넣습니다')} />
        {busy !== null && <div className={s.busy} role="status"><i /><span>{busy}</span></div>}
      </main>
      {id && <Timeline key={id} />}
    </div>
  )
}
