/** 제목 표시줄: 이동 버튼, 탭, 창 버튼. 빈 곳을 끌면 창이 움직인다. */
import { tr } from '../../../../shared/i18n'
import { ChevronLeft, ChevronRight, Copy, Minus, PanelLeft, Plus, Square, X } from 'lucide-react'
import { memo, useEffect, useRef, useState, type DragEvent, type ReactElement } from 'react'
import { shortcutOf } from '../../../../shared/commands'
import { api } from '../../lib/api'
import { cx } from '../../lib/format'
import { useLang } from '../../lib/lang'
import { useSettings } from '../../lib/queries'
import { runCommand } from '../../lib/shortcuts'
import { routeOf, useUi, type Tab } from '../../lib/store'
import { toastError } from '../../lib/toast'
import { ContextMenu, Flip, Glide, IconButton, type MenuItem } from '../../ui'
import { VoicePill } from '../tools'
import { closeTabs, dropTab, openSplit, openWindow, pinTab } from './actions'
import { MarkIcon, useRouteMark } from './route'
import { toggleSidebar } from './state'
import s from './shell.module.css'

const TAB_MIME = 'application/x-snotion-tab'

export function useWindowState(): { maximized: boolean; fullScreen: boolean; focused: boolean } {
  const [state, setState] = useState({ maximized: false, fullScreen: false, focused: true })
  useEffect(() => api.on('window:state', setState), [])
  return state
}
/** Windows·Linux용 창 버튼. macOS는 시스템 신호등을 쓰므로 CSS(data-platform)로 숨긴다 */
export function WindowControls(): ReactElement {
  const { maximized } = useWindowState()
  const run = (f: () => Promise<void>) => () => void f().catch(toastError)
  return (
    <div className={cx(s.winButtons, 'no-drag')}>
      <button type="button" tabIndex={-1} aria-label={tr('최소화')} onClick={run(api.window.minimize)}><Minus size={15} /></button>
      <button type="button" tabIndex={-1} aria-label={maximized ? tr('이전 크기로') : tr('최대화')} onClick={run(api.window.toggleMaximize)}>{maximized ? <Copy size={12} /> : <Square size={12} />}</button>
      <button type="button" tabIndex={-1} aria-label={tr('창 닫기')} data-close onClick={run(api.window.close)}><X size={16} /></button>
    </div>
  )
}

export const TopBar = memo(function TopBar({ sidebarShown }: { sidebarShown: boolean }): ReactElement {
  useLang()
  const settings = useSettings()
  const { fullScreen } = useWindowState()
  const tabs = useUi((x) => x.tabs)
  const active = useUi((x) => x.activeTab)
  const cur = tabs.find((t) => t.id === active)!
  const [dropAt, setDropAt] = useState<number | null>(null)
  const strip = useRef<HTMLDivElement>(null)

  useEffect(() => {
    strip.current?.querySelector(`[data-tab="${active}"]`)?.scrollIntoView({ inline: 'nearest', block: 'nearest' })
  }, [active])

  /** 포인터 위치를 탭 사이의 자리(0..n)로 바꾼다 */
  const slotOf = (e: DragEvent): number => {
    const els = [...(strip.current?.querySelectorAll('[data-tab]') ?? [])]
    const i = els.findIndex((el) => { const r = el.getBoundingClientRect(); return e.clientX < r.left + r.width / 2 })
    return i < 0 ? els.length : i
  }
  const onDrop = (e: DragEvent): void => {
    const id = e.dataTransfer.getData(TAB_MIME)
    setDropAt(null)
    if (!id) return
    e.preventDefault()
    const from = tabs.findIndex((t) => t.id === id)
    const to = slotOf(e)
    dropTab(id, to > from ? to - 1 : to)
  }

  return (
    <header className={cx(s.topbar, 'drag')} data-lights={!sidebarShown && !fullScreen}>
      <div className={cx(s.topNav, 'no-drag')}>
        {!sidebarShown && <IconButton icon={PanelLeft} label={tr('사이드바 열기')} shortcut={shortcutOf('sidebar_toggle', settings)} onClick={toggleSidebar} />}
        <IconButton icon={ChevronLeft} label={tr('뒤로')} shortcut={shortcutOf('nav_back', settings)} disabled={cur.index === 0} onClick={() => useUi.getState().back()} />
        <IconButton icon={ChevronRight} label={tr('앞으로')} shortcut={shortcutOf('nav_forward', settings)} disabled={cur.index >= cur.history.length - 1} onClick={() => useUi.getState().forward()} />
      </div>
      <div
        ref={strip}
        className={s.tabs}
        role="tablist"
        aria-label={tr('열린 탭')}
        onDragOver={(e) => { if (e.dataTransfer.types.includes(TAB_MIME)) { e.preventDefault(); setDropAt(slotOf(e)) } }}
        onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropAt(null) }}
        onDrop={onDrop}
        onWheel={(e) => { if (!e.deltaX && strip.current) strip.current.scrollLeft += e.deltaY }}
      >
        <Flip of={strip} sig={tabs.map((t) => t.id).join()} />
        <Glide of={strip} sig={active} to='[data-active="true"]' pseudo="::after" />
        {tabs.map((t, i) => <TabItem key={t.id} tab={t} active={t.id === active} drop={dropAt === i ? 'before' : dropAt === tabs.length && i === tabs.length - 1 ? 'after' : undefined} />)}
      </div>
      <div className="no-drag"><IconButton icon={Plus} label={tr('새 탭')} onClick={newTab} /></div>
      <div className={s.topSpace} />
      <VoicePill />
      <WindowControls />
    </header>
  )
})
/** 이미 열려 있는 홈 탭이 있으면 그 탭으로 간다. 거기서 바로 찾을 수 있게 빠른 전환을 띄운다 */
function newTab(): void {
  useUi.getState().open({ type: 'home' }, { newTab: true })
  runCommand('quick_switcher')
}

const TabItem = memo(function TabItem({ tab, active, drop }: { tab: Tab; active: boolean; drop?: 'before' | 'after' }): ReactElement {
  useLang()
  const route = routeOf(tab)
  const mark = useRouteMark(route)
  const ui = useUi.getState
  const items = (): MenuItem[] => {
    const tabs = ui().tabs
    const others = tabs.filter((t) => t.id !== tab.id && !t.pinned).map((t) => t.id)
    const right = tabs.slice(tabs.findIndex((t) => t.id === tab.id) + 1).filter((t) => !t.pinned).map((t) => t.id)
    return [
      { label: tab.pinned ? tr('탭 고정 해제') : tr('탭 고정'), onSelect: () => pinTab(tab.id) },
      ...(route.type === 'entry' ? [
        { label: tr('옆에 나란히 열기'), onSelect: () => openSplit(route.id) },
        { label: tr('새 창에서 열기'), onSelect: () => void openWindow(route.id).catch(toastError) }
      ] : []),
      { separator: true },
      { label: tr('닫기'), onSelect: () => void closeTabs([tab.id]).catch(toastError) },
      { label: tr('다른 탭 닫기'), disabled: !others.length, onSelect: () => void closeTabs(others).catch(toastError) },
      { label: tr('오른쪽 탭 닫기'), disabled: !right.length, onSelect: () => void closeTabs(right).catch(toastError) }
    ]
  }
  return (
    <ContextMenu items={items}>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: 끌기와 가운데 클릭용. 키보드는 안쪽 탭 단추가 받는다 */}
      <div
        className={cx(s.tab, 'no-drag')}
        data-tab={tab.id}
        data-flip={tab.id}
        data-active={active}
        data-pinned={tab.pinned}
        data-drop={drop}
        title={mark.title}
        draggable
        onDragStart={(e) => { e.dataTransfer.setData(TAB_MIME, tab.id); e.dataTransfer.effectAllowed = 'move' }}
        onMouseDown={(e) => { if (e.button === 1) e.preventDefault() }}
        onAuxClick={(e) => { if (e.button === 1) void closeTabs([tab.id]).catch(toastError) }}
      >
        <button type="button" role="tab" aria-selected={active} aria-label={mark.title || tr('탭')} className={s.tabMain} onClick={() => ui().activate(tab.id)}>
          <MarkIcon mark={mark} size={15} />
          {!tab.pinned && <span className="truncate">{mark.title}</span>}
        </button>
        {!tab.pinned && <button type="button" className={s.tabClose} aria-label={tr('{title} 탭 닫기', { title: mark.title })} tabIndex={active ? 0 : -1} onClick={() => void closeTabs([tab.id]).catch(toastError)}><X size={13} /></button>}
      </div>
    </ContextMenu>
  )
})
