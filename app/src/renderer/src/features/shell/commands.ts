/** 셸이 맡은 명령 등록 (계획 6절) */
import { tr } from '../../../../shared/i18n'
import { useEffect } from 'react'
import { readOpenArg } from '../../../../shared/spot'
import { api, isMac } from '../../lib/api'
import { eventToShortcut, runCommand, useCommand } from '../../lib/shortcuts'
import { currentEntryId, routeOf, useUi } from '../../lib/store'
import { toast, toastError } from '../../lib/toast'
import { closeTabs, contextDefaults, createEntry, createFromTemplate, duplicateEntry, flushAll, newMeeting, nextMeeting, openEntry, openRoute, openToday, openTodayEntry, openWindow, toggleFlag, trashEntries } from './actions'
import { openCarryOver } from './CarryOver'
import { openMerge, openReplaceAll } from './many'
import { openWaitingFiles, pickAndOpenFiles } from './open-files'
import { useToolCommands, useToolResume, useVoiceFeed } from '../tools'
import { showReport } from '../views'
import { showHomeDate } from '../views/home-date'
import { togglePanel, toggleSidebar, useShell } from './state'

const ui = useUi.getState
/** 인자로 받은 기록, 없으면 현재 기록에 대해 실행한다 */
const onEntry = (f: (id: string) => unknown) => (arg?: string): unknown => {
  const id = arg || currentEntryId()
  if (!id) return void toast(tr('먼저 기록을 여세요.'))
  return f(id)
}
const flip = (key: 'focusMode' | 'readingMode' | 'sourceMode'): void => ui().set({ [key]: !ui()[key] })

/** 메인 창과 별도 창이 함께 쓰는 명령 */
function useSharedCommands(main: boolean): void {
  // 여러 기록은 쉼표로 이어서 준다
  useCommand('merge_entries', onEntry((ids) => openMerge(ids.split(','))))
  useCommand('delete_entry', onEntry((id) => trashEntries([id])))
  useCommand('pin_toggle', onEntry((id) => toggleFlag(id, 'isPinned')))
  useCommand('favorite_toggle', onEntry((id) => toggleFlag(id, 'isFavorite')))
  useCommand('archive_toggle', onEntry((id) => toggleFlag(id, 'isArchived')))
  useCommand('quick_switcher', () => ui().showDialog('switcher'))
  useCommand('recent_access', () => ui().showDialog('switcher'))
  useCommand('global_search', (arg) => ui().showDialog('search', arg))
  useCommand('command_palette', () => ui().showDialog('palette'))
  useCommand('nav_back', () => ui().back())
  useCommand('nav_forward', () => ui().forward())
  useCommand('right_panel_toggle', () => togglePanel())
  useCommand('toc_panel', () => togglePanel('toc'))
  useCommand('reading_mode', () => flip('readingMode'))
  useCommand('source_mode', async () => { await flushAll(); flip('sourceMode') })
  useCommand('carry_over', openCarryOver)
  useToolCommands()
  useToolResume()
  useVoiceFeed(main)
  useCommand('replace_all', (find) => openReplaceAll({ find }))
  useCommand('open_entry', (arg) => {
    if (!arg) return
    const { id, spot } = readOpenArg(arg)
    openEntry(id, undefined, spot)
  })
  // Ctrl+K는 편집기의 링크 명령과 같은 키다. 편집기가 처리(preventDefault)하지 않았을 때만 빠른 전환을 연다
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.defaultPrevented || e.isComposing) return
      if (eventToShortcut(e) === 'Ctrl+K') { e.preventDefault(); runCommand('quick_switcher') }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}

export function useShellCommands(): void {
  useSharedCommands(true)
  // 새 회의 기록에 녹음한다. 앱이 기록을 만들고 이 창에 맡긴다
  useCommand('voice_here', async (id) => {
    if (!id) return
    openEntry(id)
    await api.voice.start(id)
  })
  useCommand('new_entry', async () => { await createEntry(await contextDefaults()) })
  useCommand('new_meeting', (date) => newMeeting(date))
  useCommand('next_meeting', onEntry(nextMeeting))
  useCommand('new_from_template', (id) => (id ? createFromTemplate(id) : ui().showDialog('pickTemplate')))
  useCommand('today', () => openToday())
  useCommand('duplicate', onEntry(duplicateEntry))
  useCommand('open_file', (from) => (from === 'waiting' ? openWaitingFiles() : pickAndOpenFiles()))
  useEffect(() => void openWaitingFiles().catch(toastError), [])
  useCommand('new_project', () => ui().showDialog('project'))
  useCommand('go_home', () => { openRoute({ type: 'home' }); showHomeDate(null) })
  useCommand('today_entry', () => openTodayEntry())
  useCommand('go_calendar', () => openRoute({ type: 'calendar' }))
  useCommand('go_tasks', () => openRoute({ type: 'tasks' }))
  useCommand('go_decisions', () => openRoute({ type: 'decisions' }))
  useCommand('report', () => showReport())
  useCommand('trash', () => openRoute({ type: 'trash' }))
  useCommand('graph_view', () => openRoute({ type: 'graph' }))
  useCommand('tools_page', () => openRoute({ type: 'tools' }))
  useCommand('stats_dashboard', () => openRoute({ type: 'stats' }))
  useCommand('next_tab', () => ui().cycleTab(1))
  useCommand('prev_tab', () => ui().cycleTab(-1))
  useCommand('close_tab', async () => {
    const { tabs, activeTab } = ui()
    const t = tabs.find((x) => x.id === activeTab)!
    if (t.pinned) return toast(tr('고정한 탭입니다. 닫으려면 먼저 고정을 해제하세요.'))
    if (tabs.length === 1 && routeOf(t).type === 'home') { await flushAll(); return api.window.close() }
    return closeTabs([t.id])
  })
  useCommand('sidebar_toggle', toggleSidebar)
  useCommand('focus_mode', () => flip('focusMode'))
  useCommand('split_view', () => (ui().splitEntryId ? ui().set({ splitEntryId: null }) : ui().showDialog('switcher', { split: true })))
  useCommand('open_in_window', onEntry(openWindow))
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.defaultPrevented || e.isComposing) return
      if ((e.key === 'PageDown' || e.key === 'PageUp') && (isMac ? e.metaKey : e.ctrlKey)) { e.preventDefault(); ui().cycleTab(e.key === 'PageDown' ? 1 : -1) }
      else if (e.key === 'Escape' && !ui().dialog) {
        if (useShell.getState().overlay) useShell.setState({ overlay: false })
        else if (ui().focusMode) ui().set({ focusMode: false })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
export function useWindowCommands(): void {
  useSharedCommands(false)
  useCommand('close_tab', async () => { await flushAll(); await api.window.close() })
  useCommand('today', () => openTodayEntry())
}
