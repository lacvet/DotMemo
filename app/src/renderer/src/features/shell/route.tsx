/** 이동 대상의 이름과 아이콘 */
import { Archive, CalendarDays, ChartColumn, Component, Diamond, FileChartColumn, FileText, Folder, FolderSearch, Hash, Inbox, ListTodo, NotebookText, Paperclip, Star, Sun, Trash2, Waypoints, Wrench, type LucideIcon } from 'lucide-react'
import type { ReactElement } from 'react'
import { TOOLS } from '../../../../shared/tools/registry'
import { useEntry, useProjectMap, useSmartFolders } from '../../lib/queries'
import type { Route } from '../../lib/store'
import { titleOf } from './actions'
import s from './shell.module.css'
import { type Msg, tr, trLater } from '../../../../shared/i18n'

export const PAGES = {
  home: { label: trLater('오늘'), icon: Sun },
  calendar: { label: trLater('달력'), icon: CalendarDays },
  tasks: { label: trLater('할 일'), icon: ListTodo },
  decisions: { label: trLater('정한 것'), icon: Diamond },
  report: { label: trLater('보고서'), icon: FileChartColumn },
  tools: { label: trLater('도구'), icon: Component },
  files: { label: trLater('파일@@여럿'), icon: Paperclip },
  graph: { label: trLater('그래프'), icon: Waypoints },
  stats: { label: trLater('통계'), icon: ChartColumn },
  trash: { label: trLater('휴지통'), icon: Trash2 }
} as const satisfies Record<string, { label: Msg; icon: LucideIcon }>
export const SCOPES: Record<string, { label: Msg; icon: LucideIcon }> = {
  all: { label: trLater('모든 기록'), icon: NotebookText },
  favorites: { label: trLater('즐겨찾기'), icon: Star },
  archived: { label: trLater('보관함'), icon: Archive },
  unassigned: { label: trLater('미분류'), icon: Inbox }
}

export interface Mark {
  title: string
  icon: LucideIcon
  emoji?: string | null
  color?: string
}
export function useRouteMark(route: Route): Mark {
  const { data: entry } = useEntry(route.type === 'entry' ? route.id : null)
  const projects = useProjectMap()
  const { data: folders } = useSmartFolders()
  if (route.type === 'entry') return { title: entry === null ? tr('없는 기록') : entry ? titleOf(entry.title) : '', icon: FileText, emoji: entry?.icon }
  if (route.type === 'tool') return { title: tr(TOOLS.find((t) => t.id === route.id)?.name ?? trLater('도구')), icon: Wrench }
  if (route.type !== 'collection') return { title: tr(PAGES[route.type].label), icon: PAGES[route.type].icon }
  const known = SCOPES[route.scope]
  if (known) return { title: tr(known.label), icon: known.icon }
  const id = route.scope.slice(route.scope.indexOf(':') + 1)
  if (route.scope.startsWith('project:')) {
    const p = projects.get(id)
    return { title: p?.name ?? tr('프로젝트'), icon: Folder, emoji: p?.icon, color: p?.color }
  }
  if (route.scope.startsWith('smart:')) return { title: folders?.find((f) => f.id === id)?.name ?? tr('스마트 폴더'), icon: FolderSearch }
  return { title: id, icon: Hash }
}
/** 이모지 → 프로젝트 색 → 기본 아이콘 순으로 표시 */
export function MarkIcon({ mark, size = 16 }: { mark: Pick<Mark, 'icon' | 'emoji' | 'color'>; size?: number }): ReactElement {
  if (mark.emoji) return <span className={s.emoji} style={{ fontSize: size - 1 }} aria-hidden>{mark.emoji}</span>
  if (mark.color) return <span className={s.square} style={{ background: mark.color }} aria-hidden />
  const Icon = mark.icon
  return <Icon size={size} aria-hidden />
}
