/** UI 상태(탭·이동·패널·대화상자). 서버 데이터는 넣지 않는다. */
import { create } from 'zustand'
import type { Spot } from '../../../shared/spot'

/** scope: 'all' | 'favorites' | 'archived' | 'unassigned' | 'project:<id>' | 'tag:<name>' | 'smart:<id>' */
export type Route =
  | { type: 'home' }
  | { type: 'entry'; id: string }
  | { type: 'collection'; scope: string }
  | { type: 'calendar' }
  | { type: 'tasks' }
  | { type: 'decisions' }
  | { type: 'report' }
  | { type: 'graph' }
  | { type: 'stats' }
  | { type: 'files' }
  | { type: 'trash' }
  | { type: 'tools' }
  | { type: 'tool'; id: string }

export interface Tab {
  id: string
  history: Route[]
  index: number
  pinned: boolean
}
export type DialogName =
  | 'settings' | 'palette' | 'switcher' | 'search' | 'export' | 'templates' | 'snapshots' | 'reminders' | 'backup' | 'import'
  | 'shortcuts' | 'guide' | 'whatsNew' | 'smartFolder' | 'project' | 'mindmap' | 'recurring' | 'snippets' | 'pickTemplate' | 'carry' | 'replaceAll' | 'merge'
  | 'companyReport' | 'licenses'
export type RightPanel = 'info' | 'toc' | 'links' | 'files' | 'history'

export const routeOf = (t: Tab): Route => t.history[t.index]!
export const sameRoute = (a: Route, b: Route): boolean => JSON.stringify(a) === JSON.stringify(b)
const newTab = (route: Route): Tab => ({ id: crypto.randomUUID(), history: [route], index: 0, pinned: false })

interface UiState {
  tabs: Tab[]
  activeTab: string
  /** 분할 보기의 두 번째 기록 */
  splitEntryId: string | null
  sidebarOpen: boolean
  sidebarWidth: number
  rightPanel: RightPanel | null
  rightWidth: number
  focusMode: boolean
  readingMode: boolean
  sourceMode: boolean
  typewriter: boolean
  paragraphFocus: boolean
  dialog: { name: DialogName; arg?: unknown } | null
  /** 기록을 열면 갈 자리. 편집기가 한 번 쓰고 지운다 */
  spots: Record<string, Spot>

  open(route: Route, opts?: { newTab?: boolean; background?: boolean }): void
  openEntry(id: string, opts?: { newTab?: boolean; background?: boolean; spot?: Spot }): void
  /** 갈 자리를 정하거나(spot) 지운다 */
  aim(entryId: string, spot?: Spot): void
  back(): void
  forward(): void
  activate(tabId: string): void
  cycleTab(delta: number): void
  closeTab(tabId: string): void
  moveTab(tabId: string, toIndex: number): void
  togglePinTab(tabId: string): void
  /** 삭제된 기록을 모든 탭 기록에서 제거 */
  dropEntries(ids: string[]): void
  restoreTabs(tabs: Tab[], activeTab: string): void
  showDialog(name: DialogName, arg?: unknown): void
  closeDialog(): void
  set(patch: Partial<Pick<UiState, 'splitEntryId' | 'sidebarOpen' | 'sidebarWidth' | 'rightPanel' | 'rightWidth' | 'focusMode' | 'readingMode' | 'sourceMode' | 'typewriter' | 'paragraphFocus'>>): void
}

const first = newTab({ type: 'home' })
export const useUi = create<UiState>()((set, get) => {
  const patchTab = (id: string, f: (t: Tab) => Tab): void => set((s) => ({ tabs: s.tabs.map((t) => (t.id === id ? f(t) : t)) }))
  return {
    tabs: [first],
    activeTab: first.id,
    splitEntryId: null,
    sidebarOpen: true,
    sidebarWidth: 260,
    rightPanel: null,
    rightWidth: 300,
    focusMode: false,
    readingMode: false,
    sourceMode: false,
    typewriter: false,
    paragraphFocus: false,
    dialog: null,
    spots: {},

    open(route, opts = {}) {
      const s = get()
      const cur = s.tabs.find((t) => t.id === s.activeTab)!
      // 이미 열린 곳은 그 탭으로 간다
      const hit = sameRoute(routeOf(cur), route) ? cur : s.tabs.find((t) => sameRoute(routeOf(t), route))
      if (hit) { if (!opts.background) set({ activeTab: hit.id }); return }
      if (opts.newTab || cur.pinned) {
        const t = newTab(route)
        const at = s.tabs.indexOf(cur) + 1
        set({ tabs: [...s.tabs.slice(0, at), t, ...s.tabs.slice(at)], ...(opts.background ? {} : { activeTab: t.id }) })
        return
      }
      patchTab(cur.id, (t) => {
        const history = [...t.history.slice(0, t.index + 1), route].slice(-50)
        return { ...t, history, index: history.length - 1 }
      })
    },
    openEntry(id, { spot, ...opts } = {}) {
      get().aim(id, spot)
      get().open({ type: 'entry', id }, opts)
    },
    aim(id, spot) {
      const { [id]: old, ...spots } = get().spots
      if (old || spot) set({ spots: spot ? { ...spots, [id]: spot } : spots })
    },
    back() { patchTab(get().activeTab, (t) => ({ ...t, index: Math.max(0, t.index - 1) })) },
    forward() { patchTab(get().activeTab, (t) => ({ ...t, index: Math.min(t.history.length - 1, t.index + 1) })) },
    activate(activeTab) { set({ activeTab }) },
    cycleTab(d) {
      const { tabs, activeTab } = get()
      const i = tabs.findIndex((t) => t.id === activeTab)
      set({ activeTab: tabs[(i + d + tabs.length) % tabs.length]!.id })
    },
    closeTab(id) {
      const { tabs, activeTab } = get()
      const i = tabs.findIndex((t) => t.id === id)
      if (i < 0) return
      const rest = tabs.filter((t) => t.id !== id)
      if (!rest.length) rest.push(newTab({ type: 'home' }))
      set({ tabs: rest, activeTab: activeTab === id ? rest[Math.min(i, rest.length - 1)]!.id : activeTab })
    },
    moveTab(id, to) {
      const tabs = [...get().tabs]
      const i = tabs.findIndex((t) => t.id === id)
      if (i < 0) return
      const [t] = tabs.splice(i, 1)
      tabs.splice(Math.max(0, Math.min(to, tabs.length)), 0, t!)
      set({ tabs })
    },
    togglePinTab(id) { patchTab(id, (t) => ({ ...t, pinned: !t.pinned })) },
    dropEntries(ids) {
      const gone = new Set(ids)
      set((s) => {
        const tabs = s.tabs.map((t) => {
          const keep = t.history.filter((r) => !(r.type === 'entry' && gone.has(r.id)))
          if (keep.length === t.history.length) return t
          const removedBefore = t.history.slice(0, t.index + 1).filter((r) => r.type === 'entry' && gone.has(r.id)).length
          const history: Route[] = keep.length ? keep : [{ type: 'home' }]
          return { ...t, history, index: Math.max(0, Math.min(history.length - 1, t.index - removedBefore)) }
        })
        return { tabs, splitEntryId: s.splitEntryId && gone.has(s.splitEntryId) ? null : s.splitEntryId }
      })
    },
    restoreTabs(tabs, activeTab) {
      const ok = tabs.filter((t) => t.history?.length && t.history[t.index])
      if (ok.length) set({ tabs: ok, activeTab: ok.some((t) => t.id === activeTab) ? activeTab : ok[0]!.id })
    },
    showDialog(name, arg) { set({ dialog: { name, arg } }) },
    closeDialog() { set({ dialog: null }) },
    set(patch) { set(patch) }
  }
})

export function useRoute(): Route {
  return useUi((s) => routeOf(s.tabs.find((t) => t.id === s.activeTab)!))
}
/** 현재 탭이 기록이면 그 id */
export function currentEntryId(): string | null {
  const s = useUi.getState()
  const r = routeOf(s.tabs.find((t) => t.id === s.activeTab)!)
  return r.type === 'entry' ? r.id : null
}
