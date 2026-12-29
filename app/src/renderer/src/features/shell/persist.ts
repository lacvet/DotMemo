/** v5_sidebar, v5_tabs, 최근 기록, 검색 기록의 저장 형식. 깨진 값은 버리고 기본값으로 시작한다. */
import { TOOLS } from '../../../../shared/tools/registry'
import { routeOf, type RightPanel, type Route, type Tab } from '../../lib/store'

export interface SidebarState {
  open: boolean
  width: number
  right: RightPanel | null
  rightWidth: number
  expanded: string[]
  closed: string[]
  showArchived: boolean
}
export interface TabsState {
  tabs: Tab[]
  activeTab: string
  split: string | null
}
export const SIDEBAR = { min: 200, max: 420, initial: 260 }
export const RIGHT = { min: 240, max: 480, initial: 300 }
const PANELS: readonly string[] = ['info', 'toc', 'links', 'files', 'history']
const HISTORY_KEEP = 20

const clamp = (v: unknown, r: { min: number; max: number; initial: number }): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(r.max, Math.max(r.min, Math.round(v))) : r.initial
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
function parse(raw: string | undefined): Record<string, unknown> | null {
  try {
    const v: unknown = JSON.parse(raw || 'null')
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null
  } catch {
    return null
  }
}

export function parseSidebar(raw: string | undefined): SidebarState {
  const v = parse(raw) ?? {}
  return {
    open: v['open'] !== false,
    width: clamp(v['width'], SIDEBAR),
    right: PANELS.includes(v['right'] as string) ? (v['right'] as RightPanel) : null,
    rightWidth: clamp(v['rightWidth'], RIGHT),
    expanded: strings(v['expanded']).slice(-300),
    // 작은 달력은 처음에 접어 둔다
    closed: Array.isArray(v['closed']) ? strings(v['closed']) : ['calendar'],
    showArchived: v['showArchived'] === true
  }
}

const SIMPLE: readonly string[] = ['home', 'calendar', 'tasks', 'decisions', 'report', 'graph', 'stats', 'files', 'trash', 'tools']
function parseRoute(v: unknown): Route | null {
  const r = v as { type?: unknown; id?: unknown; scope?: unknown } | null
  if (!r || typeof r !== 'object') return null
  if (r.type === 'entry') return typeof r.id === 'string' && r.id ? { type: 'entry', id: r.id } : null
  if (r.type === 'tool') return TOOLS.some((t) => t.id === r.id) ? { type: 'tool', id: r.id as string } : null
  if (r.type === 'collection') return typeof r.scope === 'string' && r.scope ? { type: 'collection', scope: r.scope } : null
  return typeof r.type === 'string' && SIMPLE.includes(r.type) ? ({ type: r.type } as Route) : null
}
export function parseTabs(raw: string | undefined): TabsState | null {
  const v = parse(raw)
  if (!v || !Array.isArray(v['tabs'])) return null
  const tabs = (v['tabs'] as Partial<Tab>[]).flatMap((t): Tab[] => {
    if (!t || typeof t.id !== 'string' || !Array.isArray(t.history)) return []
    const at = typeof t.index === 'number' ? t.index : t.history.length - 1
    const current = parseRoute(t.history[at])
    if (!current) return []
    const before = t.history.slice(0, at).map(parseRoute).filter((r) => r !== null)
    const after = t.history.slice(at + 1).map(parseRoute).filter((r) => r !== null)
    return [{ id: t.id, history: [...before, current, ...after], index: before.length, pinned: t.pinned === true }]
  })
  if (!tabs.length) return null
  return { tabs, activeTab: typeof v['activeTab'] === 'string' ? v['activeTab'] : tabs[0]!.id, split: typeof v['split'] === 'string' ? v['split'] : null }
}
export function serializeTabs(s: TabsState): string {
  const tabs = s.tabs.map((t) => {
    const from = Math.max(0, t.index - HISTORY_KEEP + 1)
    return { ...t, history: t.history.slice(from, t.index + HISTORY_KEEP), index: t.index - from }
  })
  return JSON.stringify({ v: 1, tabs, activeTab: s.activeTab, split: s.split })
}
/** 고정하지 않은 같은 탭은 하나로 줄인다. 보던 탭을 남기고, 줄인 탭의 뒤로 가기 기록은 버린다 */
export function mergeSameTabs(tabs: readonly Tab[], activeTab: string): Tab[] {
  const place = (t: Tab): string => JSON.stringify(routeOf(t))
  const shown = tabs.find((t) => t.id === activeTab && !t.pinned)
  const seen = new Set(shown ? [place(shown)] : [])
  return tabs.filter((t) => {
    if (t.pinned || t === shown) return true
    const first = !seen.has(place(t))
    seen.add(place(t))
    return first
  })
}
/** 탭 기록에 나오는 모든 기록 id */
export const entryIdsOf = (tabs: readonly Tab[]): string[] => [...new Set(tabs.flatMap((t) => t.history).flatMap((r) => (r.type === 'entry' ? [r.id] : [])))]
export const currentRoutes = (tabs: readonly Tab[]): Route[] => tabs.map(routeOf)

/** 구버전 형식: 쉼표로 이은 기록 id */
export const parseRecent = (raw: string | undefined): string[] => (raw ?? '').split(',').filter(Boolean)
export function pushRecent(raw: string | undefined, id: string, max: number): string {
  return [id, ...parseRecent(raw).filter((x) => x !== id)].slice(0, Math.max(1, max)).join(',')
}
/** 구버전 형식: U+001F로 이은 검색어 */
const SEP = '\x1F'
export const parseHistory = (raw: string | undefined): string[] => (raw ?? '').split(SEP).filter(Boolean)
export function pushHistory(raw: string | undefined, query: string): string {
  const q = query.trim()
  return [q, ...parseHistory(raw).filter((x) => x !== q)].slice(0, 20).join(SEP)
}
