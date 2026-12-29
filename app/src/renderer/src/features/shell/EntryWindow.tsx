/** 별도 창: 기록 하나를 탭·사이드바 없이 보여 준다. 링크를 따라가면 같은 창에서 열린다. */
import { tr } from '../../../../shared/i18n'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useLayoutEffect, useState, type ReactElement } from 'react'
import { api } from '../../lib/api'
import { cx } from '../../lib/format'
import { runCommand, useReady } from '../../lib/shortcuts'
import { routeOf, useUi } from '../../lib/store'
import { toastError } from '../../lib/toast'
import { Dialog, IconButton } from '../../ui'
import { VoiceAsk, VoicePill } from '../tools'
import { ViewsCommands } from '../views'
import { flushAll } from './actions'
import { useWindowCommands } from './commands'
import { ShellDialogs } from './dialogs'
import { useRouteMark } from './route'
import { Work } from './Shell'
import { useWindowState, WindowControls } from './TopBar'
import s from './shell.module.css'

export function EntryWindow({ entryId }: { entryId: string }): ReactElement {
  const [ready, setReady] = useState(false)
  useLayoutEffect(() => {
    useUi.getState().restoreTabs([{ id: 'window', history: [{ type: 'entry', id: entryId }], index: 0, pinned: false }], 'window')
    useUi.getState().set({ rightPanel: null })
    setReady(true)
  }, [entryId])
  useReady(ready)
  return ready ? <Body /> : <div className={s.shell} aria-busy />
}
/** 데이터베이스를 점검하는 동안에는 저장할 수 없으므로 편집을 막는다 */
function Checking(): ReactElement | null {
  const [on, setOn] = useState(false)
  useEffect(() => api.on('progress', (p) => { if (p.task === 'maintenance') setOn(p.percent < 100) }), [])
  return on ? <Dialog title={tr('데이터베이스를 점검하는 중')} width={360} onClose={() => {}}><p>{tr('금방 끝납니다. 끝나면 이어서 쓸 수 있습니다.')}</p></Dialog> : null
}
function Body(): ReactElement {
  useWindowCommands()
  const tab = useUi((x) => x.tabs.find((t) => t.id === x.activeTab)!)
  const mark = useRouteMark(routeOf(tab))
  const { fullScreen } = useWindowState()
  // 기록을 휴지통으로 옮기면 남는 화면이 없으므로 창을 닫는다
  const empty = routeOf(tab).type === 'home'
  useEffect(() => { if (empty) void flushAll().then(() => api.window.close()).catch(toastError) }, [empty])
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !e.defaultPrevented && !e.isComposing && !useUi.getState().dialog) runCommand('close_tab')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return (
    <div className={s.shell}>
      <Checking />
      <div className={s.body}>
        <header className={cx(s.topbar, 'drag')} data-lights={!fullScreen}>
          <div className={cx(s.topNav, 'no-drag')}>
            <IconButton icon={ChevronLeft} label={tr('뒤로')} disabled={tab.index === 0} onClick={() => useUi.getState().back()} />
            <IconButton icon={ChevronRight} label={tr('앞으로')} disabled={tab.index >= tab.history.length - 1} onClick={() => useUi.getState().forward()} />
          </div>
          <span className={cx(s.windowTitle, 'truncate')}>{mark.title}</span>
          <VoicePill />
          <WindowControls />
        </header>
        <Work inWindow />
      </div>
      <ShellDialogs />
      <VoiceAsk />
      <ViewsCommands />
    </div>
  )
}
