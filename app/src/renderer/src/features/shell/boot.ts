/** 시작할 때 이전 상태를 되살리고, 이후 바뀐 상태를 저장한다. */
import { startupBehavior } from '../../../../shared/settings'
import { api, type Draft, type LockState } from '../../lib/api'
import { queryClient } from '../../lib/queries'
import { currentEntryId, useUi } from '../../lib/store'
import { toast, toastError } from '../../lib/toast'
import { readCollection } from '../views'
import { entryIdsOf, mergeSameTabs, parseRecent, parseSidebar, parseTabs, pushRecent, serializeTabs } from './persist'
import { clearInterrupted, interruptedReplace } from './many'
import { compact, useShell } from './state'
import { tr } from '../../../../shared/i18n'

export interface BootResult {
  drafts: Draft[]
}
let once: Promise<BootResult> | null = null
/** 잠금 해제 뒤 셸이 다시 나타나도 탭을 되감지 않도록 한 번만 실행한다 */
export function boot(retry = false): Promise<BootResult> {
  if (retry) once = null
  return (once ??= start())
}

async function start(): Promise<BootResult> {
  const settings = await api.settings.all()
  queryClient.setQueryData(['settings'], settings)
  const ui = useUi.getState()

  const side = parseSidebar(settings['v5_sidebar'])
  // 패널을 겹쳐 띄우는 좁은 창에서는 본문을 가리지 않게 닫고 시작한다
  ui.set({ sidebarOpen: side.open, sidebarWidth: side.width, rightPanel: compact.match() ? null : side.right, rightWidth: side.rightWidth })
  useShell.setState({ expanded: new Set(side.expanded), closed: new Set(side.closed), showArchived: side.showArchived })

  const saved = parseTabs(settings['v5_tabs'])
  if (saved) {
    const ids = [...new Set([...entryIdsOf(saved.tabs), ...(saved.split ? [saved.split] : [])])]
    const found = await Promise.all(ids.map((id) => api.entries.get(id)))
    ui.restoreTabs(saved.tabs, saved.activeTab)
    ui.set({ splitEntryId: saved.split })
    found.forEach((e) => e && queryClient.setQueryData(['entry', e.id], e))
    ui.dropEntries(ids.filter((_, i) => !found[i] || found[i].deletedAt))
    // 지운 기록을 빼고 나면 같아지는 탭도 있다
    const { tabs, activeTab } = useUi.getState()
    ui.restoreTabs(mergeSameTabs(tabs, activeTab), activeTab)
  }
  await openStartupEntry(settings, !!saved).catch(toastError)
  useShell.setState({ ready: true })
  watch(settings)
  setTimeout(warmUp, 1200)
  const undone = interruptedReplace(settings)
  if (undone) {
    toast(undone, { label: tr('확인'), run: () => {} })
    clearInterrupted().catch(toastError)
  }
  const drafts = await api.drafts.pending().catch((e: unknown) => { toastError(e); return [] })
  return { drafts }
}

/** 빠른 전환이 쓰는 제목 목록과, 자주 여는 목록 화면의 코드를 미리 읽는다. 읽지 못하면 열 때 다시 읽고 그때 알린다 */
function warmUp(): void {
  void queryClient.prefetchQuery({ queryKey: ['entries', 'titles'], queryFn: () => api.entries.titles(), gcTime: Infinity })
  readCollection().catch(() => {})
}

async function openStartupEntry(settings: Record<string, string>, restored: boolean): Promise<void> {
  const mode = startupBehavior(settings)
  if (mode === 'none') return
  const [counts, projects] = await Promise.all([
    // 사이드바가 같은 값을 다시 읽지 않게 캐시에 넣는다
    queryClient.fetchQuery({ queryKey: ['counts'], queryFn: () => api.entries.counts() }), queryClient.fetchQuery({ queryKey: ['projects'], queryFn: () => api.projects.list() })
  ])
  // 처음 실행하면 빈 기록을 만들지 않고 시작 안내를 보여 준다
  if (!counts.all && !counts.archived && !counts.trash && !projects.length) return
  if (mode === 'today') {
    // 오늘 쓴 기록이 하나도 없을 때만 일지를 만들어 둔다
    await api.entries.ensureToday()
    return useUi.getState().open({ type: 'home' }, { newTab: restored })
  }
  const entry = restored ? undefined : (await api.entries.list({ sort: 'updatedAt', limit: 1 }))[0]
  if (entry) useUi.getState().openEntry(entry.id, { newTab: restored })
}

const isLocked = (): boolean => {
  const lock = queryClient.getQueryData<LockState>(['lock'])
  return !!lock?.enabled && !lock.unlocked
}
let watching = false
function watch(settings: Record<string, string>): void {
  if (watching) return
  watching = true
  const last: Record<string, string> = { v5_sidebar: settings['v5_sidebar'] ?? '', v5_tabs: settings['v5_tabs'] ?? '', recent_entry_ids: settings['recent_entry_ids'] ?? '' }
  let timer = 0
  const collect = (): Record<string, string> => {
    const u = useUi.getState()
    const x = useShell.getState()
    const id = currentEntryId()
    const max = Number(queryClient.getQueryData<Record<string, string>>(['settings'])?.['recent_entries_max_count']) || 15
    const next: Record<string, string> = {
      v5_sidebar: JSON.stringify({ v: 1, open: u.sidebarOpen, width: u.sidebarWidth, right: u.rightPanel, rightWidth: u.rightWidth, expanded: [...x.expanded], closed: [...x.closed], showArchived: x.showArchived }),
      v5_tabs: serializeTabs({ tabs: u.tabs, activeTab: u.activeTab, split: u.splitEntryId }),
      recent_entry_ids: id && parseRecent(last['recent_entry_ids'])[0] !== id ? pushRecent(last['recent_entry_ids'], id, max) : last['recent_entry_ids']!
    }
    return Object.fromEntries(Object.entries(next).filter(([k, v]) => v !== last[k]))
  }
  const save = (): void => {
    clearTimeout(timer)
    timer = 0
    // 잠긴 동안에는 쓸 수 없다. 잠금을 풀 때 아래의 lock:changed에서 저장한다
    if (isLocked()) return
    const changed = collect()
    if (!Object.keys(changed).length) return
    const before = Object.fromEntries(Object.keys(changed).map((k) => [k, last[k]!]))
    Object.assign(last, changed)
    void api.settings.setMany(changed).catch((e: unknown) => {
      Object.assign(last, before)
      if (!isLocked()) toastError(e)
    })
  }
  const later = (): void => {
    if (!timer) timer = window.setTimeout(save, 500)
  }
  useUi.subscribe(later)
  useShell.subscribe(later)
  api.on('lock:changed', later)
  window.addEventListener('beforeunload', save)
  document.addEventListener('visibilitychange', () => { if (document.hidden) save() })
}
