/** 그림 편집 창의 뼈대 */
import { ImageDown } from 'lucide-react'
import { type ReactElement, useEffect } from 'react'
import { api } from '../../../lib/api'
import { toastError } from '../../../lib/toast'
import { useSettings } from '../../../lib/queries'
import { DropHint } from '../common/DropHint'
import { useNarrow } from '../common/narrow'
import { unlocked } from '../common/unlocked'
import { take } from './actions'
import s from './editor.module.css'
import { useKeys } from './keys'
import { beginJob } from './quick'
import { usePaint } from './store'
import { Colors } from './view/Colors'
import { Dock } from './view/Dock'
import { ExportDialog } from './view/ExportDialog'
import { Header } from './view/Header'
import { Layers } from './view/Layers'
import { Menus } from './view/Menus'
import { NewPicture } from './view/NewPicture'
import { OptionBar } from './view/Options'
import { PlaceDialog } from './view/PlaceDialog'
import { SaveDialog } from './view/SaveDialog'
import { SizeDialogs } from './view/SizeDialogs'
import { Stage } from './view/Stage'
import { Start } from './view/Start'
import { Status } from './view/Status'
import { Steps } from './view/Steps'
import { Tools } from './view/Tools'
import { tr } from '../../../../../shared/i18n'

export function Editor(): ReactElement {
  const has = usePaint((x) => x.doc !== null)
  const ready = usePaint((x) => x.ready && !x.coming)
  const panels = usePaint((x) => x.panels)
  const saving = usePaint((x) => x.saving)
  const narrow = useNarrow()
  const settings = useSettings()
  useKeys()
  useEffect(() => {
    // 뜨는 사이에 잠겼으면 풀린 뒤에 읽는다
    const read = (): void => void unlocked(() => api.paint.inbox()).then(async (x) => {
      await take(x)
      await beginJob(x.job)
    }).catch(toastError)
    read()
    const off = [
      api.on('tool:changed', read),
      // 잠긴 동안 숨어 있던 창을 다시 보인다
      api.on('lock:changed', (x) => { if (!x.enabled || x.unlocked) void api.paint.reveal().catch(() => {}) })
    ]
    return () => { for (const f of off) f() }
  }, [])
  // biome-ignore lint/correctness/useExhaustiveDependencies: 테마가 바뀐 뒤에 색을 읽는다
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const css = getComputedStyle(document.documentElement)
      void api.paint.frame(css.getPropertyValue('--titlebar').trim(), css.getPropertyValue('--text').trim()).catch(() => {})
    })
    return () => cancelAnimationFrame(id)
  }, [settings])
  return (
    <div className={s.root} inert={saving}>
      <Header />
      {has && <OptionBar><Menus /></OptionBar>}
      <main className={s.main}>
        {has && <Tools />}
        <Stage>{ready && !has ? <Start /> : <Dock />}<DropHint icon={ImageDown} note={has && tr('지금 그림은 그대로 두고 옆에 엽니다')} /></Stage>
        {has && (!narrow || panels) && (
          <aside className={s.side} data-over={narrow} aria-label={tr('색, 레이어, 되돌리기 목록')}>
            <Colors /><Layers /><Steps />
          </aside>
        )}
      </main>
      <Status />
      <NewPicture />
      <SizeDialogs />
      <ExportDialog />
      <PlaceDialog />
      <SaveDialog />
    </div>
  )
}
