/** 메인 창: 사이드바, 탭, 본문, 오른쪽 패널 */
import { tr } from '../../../../shared/i18n'
import { CircleAlert, Minimize2 } from 'lucide-react'
import { memo, useCallback, useEffect, useRef, useState, type CSSProperties, type ReactElement } from 'react'
import type { Draft } from '../../../../shared/types'
import { cx } from '../../lib/format'
import { useLang } from '../../lib/lang'
import { slide } from '../../lib/motion'
import { runCommand, useReady } from '../../lib/shortcuts'
import { routeOf, useUi, type RightPanel as RightPanelId } from '../../lib/store'
import { toastError } from '../../lib/toast'
import { Button, EmptyState } from '../../ui'
import { BackupNotice } from '../settings/BackupNotice'
import { SyncNotice } from '../settings/SyncNotice'
import { VoiceAsk, VoicePill } from '../tools'
import { ViewsCommands } from '../views'
import { boot } from './boot'
import { useShellCommands } from './commands'
import { DraftDialog, ShellDialogs } from './dialogs'
import { EntryPage } from './EntryPage'
import { ErrorBoundary, MainView } from './Main'
import { RIGHT, SIDEBAR } from './persist'
import { Resizer } from './Resizer'
import { RightPanel } from './RightPanel'
import { Sidebar } from './Sidebar'
import { afterOverlay, compact, narrow, useShell } from './state'
import { TopBar, WindowControls } from './TopBar'
import s from './shell.module.css'

export function Shell(): ReactElement {
  const ready = useShell((x) => x.ready)
  const [failed, setFailed] = useState<string | null>(null)
  const [drafts, setDrafts] = useState<Draft[]>([])
  const start = useCallback((retry = false): void => {
    setFailed(null)
    boot(retry).then((r) => setDrafts(r.drafts), (e: unknown) => { toastError(e); setFailed(e instanceof Error ? e.message : String(e)) })
  }, [])
  useEffect(() => start(), [start])
  useReady(ready || !!failed)
  if (failed)
    return (
      <div className={s.center}>
        <EmptyState bad icon={CircleAlert} title={tr('기록을 불러오지 못했습니다')}>
          <p>{failed}</p>
          <div className={s.actions}><Button variant="primary" onClick={() => start(true)}>{tr('다시 시도')}</Button><Button onClick={() => useUi.getState().showDialog('backup')}>{tr('백업에서 복원')}</Button></div>
        </EmptyState>
      </div>
    )
  if (!ready) return <div className={s.shell} aria-busy />
  return <Workspace drafts={drafts} setDrafts={setDrafts} />
}

const side = slide('-20px 0')
const scrim = slide('0 0')
const Workspace = memo(function Workspace({ drafts, setDrafts }: { drafts: Draft[]; setDrafts: (d: Draft[]) => void }): ReactElement {
  useLang()
  useShellCommands()
  const isNarrow = narrow.use()
  const sidebarOpen = useUi((x) => x.sidebarOpen)
  const width = useUi((x) => x.sidebarWidth)
  const focus = useUi((x) => x.focusMode)
  const overlay = useShell((x) => x.overlay)
  const docked = sidebarOpen && !isNarrow && !focus
  const floating = overlay && isNarrow && !focus
  const [review, setReview] = useState(false)
  const closeReview = useCallback(() => setReview(false), [])
  useEffect(() => { if (!isNarrow) useShell.setState({ overlay: false }) }, [isNarrow])
  return (
    <div className={s.shell}>
      {(docked || floating) && (
        <>
          {floating && <div ref={scrim} className={s.scrim} aria-hidden onClick={() => useShell.setState({ overlay: false })} />}
          <div ref={side} className={s.side} data-overlay={floating} style={{ '--side-w': `${width}px` } as CSSProperties}>
            <ErrorBoundary resetKey={String(floating)}><Sidebar /></ErrorBoundary>
            {docked && <Resizer className={s.sideEdge} label={tr('사이드바 폭')} side="left" value={width} range={SIDEBAR} onChange={(v) => useUi.getState().set({ sidebarWidth: v })} />}
          </div>
        </>
      )}
      <div className={s.body}>
        {focus ? <FocusBar /> : <TopBar sidebarShown={docked} />}
        {drafts.length > 0 && !focus && (
          <div className={s.notice} role="status">
            <CircleAlert size={16} />
            <span>{tr('지난번에 저장하지 못한 내용이 있는 기록 {n}개를 찾았습니다.', { n: drafts.length })}</span>
            <Button size="sm" onClick={() => setReview(true)}>{tr('확인하기')}</Button>
          </div>
        )}
        {!focus && <BackupNotice />}
        {!focus && <SyncNotice />}
        <Work />
      </div>
      {review && <DraftDialog drafts={drafts} onChange={setDrafts} onClose={closeReview} />}
      <GuardedDialogs />
      <VoiceAsk />
      <ViewsCommands />
    </div>
  )
})
function GuardedDialogs(): ReactElement {
  const open = useUi((x) => x.dialog?.name ?? '')
  return <ErrorBoundary resetKey={open}><ShellDialogs /></ErrorBoundary>
}
function FocusBar(): ReactElement {
  return (
    <div className={cx(s.focusBar, 'drag')}>
      <Button size="sm" variant="ghost" icon={Minimize2} className="no-drag" onClick={() => runCommand('focus_mode')}>{tr('집중 모드 끝내기 (Esc)')}</Button>
      <VoicePill />
      <WindowControls />
    </div>
  )
}

/** 본문과 나란히 보기, 오른쪽 패널. 별도 창도 같은 것을 쓴다 */
export function Work({ inWindow }: { inWindow?: boolean }): ReactElement {
  const tab = useUi((x) => x.tabs.find((t) => t.id === x.activeTab)!)
  const route = routeOf(tab)
  const split = useUi((x) => x.splitEntryId)
  const panel = useUi((x) => x.rightPanel)
  const rightWidth = useUi((x) => x.rightWidth)
  const focus = useUi((x) => x.focusMode)
  const isCompact = compact.use()
  const entryId = route.type === 'entry' ? route.id : null
  const closeSplit = useCallback(() => useUi.getState().set({ splitEntryId: null }), [])
  // 창이 좁아지면 겹쳐진 패널이 본문을 가리므로 닫고, 다시 넓어지면 되돌린다
  const folded = useRef<RightPanelId | null>(null)
  useEffect(() => {
    const ui = useUi.getState()
    if (isCompact && ui.rightPanel) {
      folded.current = ui.rightPanel
      ui.set({ rightPanel: null })
    } else if (!isCompact && folded.current) {
      if (!ui.rightPanel) ui.set({ rightPanel: folded.current })
      folded.current = null
    }
  }, [isCompact])
  // biome-ignore lint/correctness/useExhaustiveDependencies: 다른 화면으로 옮기면 겹쳐 띄운 사이드바를 닫는다
  useEffect(() => useShell.setState({ overlay: false }), [route])
  const panes = useRef<HTMLElement>(null)
  // biome-ignore lint/correctness/useExhaustiveDependencies: 단축키나 명령으로 다른 화면을 열면 Tab이 사이드바가 아니라 그 화면에서 시작하게 한다
  useEffect(() => afterOverlay(() => {
    const el = panes.current
    if (!el || document.activeElement !== document.body) return
    // 초점을 두었다 바로 뺀다. 테두리가 그려지지 않고, 글쇠를 받는 곳도 전과 같다
    el.tabIndex = -1
    el.focus({ preventScroll: true })
    el.blur()
    el.removeAttribute('tabindex')
  }), [route])
  return (
    <div className={s.work} style={{ '--panel-w': `${rightWidth}px` } as CSSProperties}>
      <main ref={panes} className={s.panes}>
        <div className={s.pane}><ErrorBoundary resetKey={`${tab.id}:${JSON.stringify(route)}`}><MainView route={route} tabId={tab.id} pane={inWindow ? 'window' : 'main'} /></ErrorBoundary></div>
        {split && !inWindow && (
          <div className={s.pane}><ErrorBoundary resetKey={split}><EntryPage key={split} id={split} pane="split" scrollKey="split" readOnly={split === entryId} onClose={closeSplit} /></ErrorBoundary></div>
        )}
      </main>
      {panel && entryId && !focus && (
        <>
          {!isCompact && <Resizer label={tr('정보 패널 폭')} side="right" value={rightWidth} range={RIGHT} onChange={(v) => useUi.getState().set({ rightWidth: v })} />}
          <ErrorBoundary resetKey={`${entryId}:${panel}`}><RightPanel entryId={entryId} panel={panel} overlay={isCompact} /></ErrorBoundary>
        </>
      )}
    </div>
  )
}
