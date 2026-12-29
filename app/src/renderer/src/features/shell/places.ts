/** 찾기 창에서 이름으로 바로 가는 화면 */
import { Settings, type LucideIcon } from 'lucide-react'
import type { Route } from '../../lib/store'
import { PAGES, SCOPES } from './route'
import { type Msg, trLater } from '../../../../shared/i18n'

export interface Place {
  id: string
  label: Msg
  icon: LucideIcon
  /** 없으면 명령으로 연다 */
  route?: Route
  /** 단축키를 함께 보일 명령 */
  command?: string
}
const COMMAND: Partial<Record<keyof typeof PAGES, string>> = {
  home: 'go_home', calendar: 'go_calendar', tasks: 'go_tasks', decisions: 'go_decisions',
  report: 'report', graph: 'graph_view', stats: 'stats_dashboard', trash: 'trash', tools: 'tools_page'
}
export const PLACES: readonly Place[] = [
  ...(Object.keys(PAGES) as (keyof typeof PAGES)[]).map((type) => (
    { id: type, label: PAGES[type].label, icon: PAGES[type].icon, route: { type }, command: COMMAND[type] }
  )),
  ...Object.entries(SCOPES).map(([scope, x]) => ({ id: scope, label: x.label, icon: x.icon, route: { type: 'collection' as const, scope } })),
  { id: 'settings', label: trLater('설정'), icon: Settings, command: 'settings' }
]
