/** 셸 안에서만 쓰는 화면 상태 */
import { useSyncExternalStore } from 'react'
import { create } from 'zustand'
import { useUi, type RightPanel } from '../../lib/store'
import { afterOverlay } from '../../lib/overlay'

interface ShellState {
  /** 저장된 탭·사이드바를 읽기 전에는 화면을 그리지도 저장하지도 않는다 */
  ready: boolean
  expanded: ReadonlySet<string>
  closed: ReadonlySet<string>
  showArchived: boolean
  /** 좁은 창에서 겹쳐 띄운 사이드바 */
  overlay: boolean
  /** 이름을 바꾸는 중인 줄 */
  renaming: string | null
  toggle(key: string, open?: boolean): void
  toggleSection(id: string): void
}
export const useShell = create<ShellState>()((set, get) => {
  const flip = (s: ReadonlySet<string>, key: string, on = !s.has(key)): ReadonlySet<string> => {
    if (s.has(key) === on) return s
    const next = new Set(s)
    if (on) next.add(key)
    else next.delete(key)
    return next
  }
  return {
    ready: false,
    expanded: new Set(),
    closed: new Set(['calendar']),
    showArchived: false,
    overlay: false,
    renaming: null,
    toggle: (key, open) => set({ expanded: flip(get().expanded, key, open) }),
    toggleSection: (id) => set({ closed: flip(get().closed, id) })
  }
})

const media = (q: string): { match: () => boolean; use: () => boolean } => {
  const m = window.matchMedia(q)
  const sub = (cb: () => void): (() => void) => {
    m.addEventListener('change', cb)
    return () => m.removeEventListener('change', cb)
  }
  return { match: () => m.matches, use: () => useSyncExternalStore(sub, () => m.matches) }
}
/** 사이드바를 본문 위에 겹쳐 띄우는 폭 */
export const narrow = media('(max-width: 860px)')
/** 오른쪽 패널을 본문 위에 겹쳐 띄우는 폭 */
export const compact = media('(max-width: 1080px)')

export { afterOverlay }
/** 트리에서 이름 바꾸기 입력란을 연다 */
export const startRename = (key: string): void => afterOverlay(() => useShell.setState({ renaming: key }))

export function toggleSidebar(): void {
  if (narrow.match()) useShell.setState((s) => ({ overlay: !s.overlay }))
  else useUi.getState().set({ sidebarOpen: !useUi.getState().sidebarOpen, focusMode: false })
}
export function togglePanel(panel?: RightPanel): void {
  const ui = useUi.getState()
  const next = panel ? (ui.rightPanel === panel ? null : panel) : ui.rightPanel ? null : lastPanel
  if (next) lastPanel = next
  ui.set({ rightPanel: next })
}
let lastPanel: RightPanel = 'info'
export function showPanel(panel: RightPanel): void {
  lastPanel = panel
  useUi.getState().set({ rightPanel: panel })
}
