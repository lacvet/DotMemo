/** 모아보기 범위(store.ts의 Route 설명 참고) 해석 */
import type { EntryCreate, EntryFilter, Project, SmartFolder } from '../../../../../shared/types'
import { tr } from '../../../../../shared/i18n'

/** 스마트 폴더는 전용 API로 읽으므로 null */
export function scopeFilter(scope: string): EntryFilter | null {
  const [kind, arg] = splitScope(scope)
  switch (kind) {
    case 'favorites': return { favorite: true }
    case 'archived': return { archived: 'only' }
    case 'unassigned': return { unassigned: true }
    case 'project': return { projectId: arg, includeSubprojects: true }
    case 'tag': return { tag: arg }
    case 'smart': return null
    default: return {}
  }
}
export function splitScope(scope: string): [string, string] {
  const i = scope.indexOf(':')
  return i < 0 ? [scope, ''] : [scope.slice(0, i), scope.slice(i + 1)]
}
export function scopeTitle(scope: string, projects: ReadonlyMap<string, Project>, smart: readonly SmartFolder[]): string {
  const [kind, arg] = splitScope(scope)
  switch (kind) {
    case 'favorites': return tr('즐겨찾기')
    case 'archived': return tr('보관함')
    case 'unassigned': return tr('미분류')
    case 'project': return projects.get(arg)?.name ?? tr('프로젝트')
    case 'tag': return `#${arg}`
    case 'smart': return smart.find((s) => s.id === arg)?.name ?? tr('스마트 폴더')
    default: return tr('모든 기록')
  }
}
/** 새 기록이 이 범위에 속하게 하는 초기값 */
export function scopeCreate(scope: string, smart: readonly SmartFolder[] = [], projects: readonly Project[] = []): EntryCreate {
  const [kind, arg] = splitScope(scope)
  if (kind === 'favorites') return { isFavorite: true }
  if (kind === 'project') return { projectId: arg }
  if (kind === 'tag') return { tags: [arg] }
  if (kind === 'smart') {
    const f = smart.find((s) => s.id === arg)
    const project = projects.find((p) => p.name === f?.filterProject || p.id === f?.filterProject)
    const tag = f?.filterTags?.split(',')[0]?.trim()
    return { ...(project ? { projectId: project.id } : {}), ...(tag ? { tags: [tag] } : {}) }
  }
  return {}
}
