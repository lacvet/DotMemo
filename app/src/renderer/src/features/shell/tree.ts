/** 사이드바 트리 계산. 화면·API에 의존하지 않는다. */
import type { EntrySummary, Project, SmartFolder, Tag } from '../../../../shared/types'
import { locale, tr } from '../../../../shared/i18n'

export const MAX_PROJECT_DEPTH = 3
/** 프로젝트 하나에 펼쳐 보이는 기록 수. 넘으면 '모두 보기'로 모아보기 화면을 연다 */
export const ENTRY_LIMIT = 30
const MAX_ENTRY_DEPTH = 8

export interface ProjectNode {
  project: Project
  children: ProjectNode[]
}
/**
 * 부모가 보관되어 숨겨졌거나 사라진 프로젝트는 가장 가까운 보이는 조상 아래(없으면 최상위)에 둔다.
 * 구버전은 이 경우 하위 프로젝트가 통째로 사라졌다.
 */
export function buildProjectTree(projects: readonly Project[], showArchived = false): ProjectNode[] {
  const all = new Map(projects.map((p) => [p.id, p]))
  const nodes = new Map<string, ProjectNode>()
  for (const p of projects) if (showArchived || p.status !== 'archive') nodes.set(p.id, { project: p, children: [] })
  const roots: ProjectNode[] = []
  for (const n of nodes.values()) {
    const seen = new Set([n.project.id])
    let up = n.project.parentId
    while (up && !nodes.has(up) && !seen.has(up)) {
      seen.add(up)
      up = all.get(up)?.parentId ?? null
    }
    const parent = up && !isDescendant(all, up, n.project.id) ? nodes.get(up) : undefined
    if (parent) parent.children.push(n)
    else roots.push(n)
  }
  return roots
}
/** id가 ancestor 자신이거나 그 하위인지 */
function isDescendant(all: ReadonlyMap<string, Project>, id: string, ancestor: string): boolean {
  let cur: string | null | undefined = id
  for (let i = 0; cur && i < 100; i++) {
    if (cur === ancestor) return true
    cur = all.get(cur)?.parentId
  }
  return false
}
function depthOf(all: ReadonlyMap<string, Project>, id: string | null): number {
  let d = 0
  for (let cur = id; cur && d < 100; cur = all.get(cur)?.parentId ?? null) d++
  return d
}
function heightOf(projects: readonly Project[], id: string, guard = 0): number {
  if (guard > 100) return guard
  return 1 + Math.max(0, ...projects.filter((p) => p.parentId === id).map((p) => heightOf(projects, p.id, guard + 1)))
}
/** 프로젝트 id를 parentId 아래로 옮길 수 있는지. id가 없으면 새 프로젝트 */
export function canNest(projects: readonly Project[], id: string | null, parentId: string | null): boolean {
  if (!parentId) return true
  const all = new Map(projects.map((p) => [p.id, p]))
  if (id && isDescendant(all, parentId, id)) return false
  return depthOf(all, parentId) + (id ? heightOf(projects, id) : 1) <= MAX_PROJECT_DEPTH
}
export type DropZone = 'before' | 'inside' | 'after'
/** 놓은 자리에 맞는 형제 전체의 새 순서. 옮길 수 없으면 null */
export function moveProject(projects: readonly Project[], id: string, targetId: string, zone: DropZone): { id: string; parentId: string | null; sortOrder: number }[] | null {
  const target = projects.find((p) => p.id === targetId)
  const moving = projects.find((p) => p.id === id)
  if (!target || !moving || id === targetId) return null
  const parentId = zone === 'inside' ? targetId : target.parentId
  if (!canNest(projects, id, parentId)) return null
  const siblings = projects.filter((p) => p.parentId === parentId && p.id !== id)
  const at = zone === 'inside' ? siblings.length : siblings.indexOf(target) + (zone === 'after' ? 1 : 0)
  siblings.splice(at, 0, moving)
  return siblings.map((p, i) => ({ id: p.id, parentId, sortOrder: i }))
}
/** 키보드·메뉴용: 같은 계층에서 한 칸 이동 */
export function shiftProject(projects: readonly Project[], id: string, delta: -1 | 1): ReturnType<typeof moveProject> {
  const p = projects.find((x) => x.id === id)
  if (!p) return null
  const siblings = projects.filter((x) => x.parentId === p.parentId && x.isPinned === p.isPinned)
  const target = siblings[siblings.indexOf(p) + delta]
  return target ? moveProject(projects, id, target.id, delta < 0 ? 'before' : 'after') : null
}

export interface TagNode {
  /** 전체 경로 (업무/회의) */
  name: string
  label: string
  /** 상위 경로만 있고 실제 태그가 없으면 null */
  tag: Tag | null
  /** 하위 태그까지 합친 수 (한 기록에 둘 다 있으면 중복 집계) */
  children: TagNode[]
}
export function buildTagTree(tags: readonly Tag[]): TagNode[] {
  const roots: TagNode[] = []
  const nodes = new Map<string, TagNode>()
  const ensure = (path: string): TagNode => {
    const hit = nodes.get(path)
    if (hit) return hit
    const cut = path.lastIndexOf('/')
    const n: TagNode = { name: path, label: path.slice(cut + 1), tag: null, children: [] }
    nodes.set(path, n)
    if (cut > 0) ensure(path.slice(0, cut)).children.push(n)
    else roots.push(n)
    return n
  }
  for (const t of tags) {
    // '업무//회의', '/업무'처럼 빈 단계가 있는 이름은 계층으로 나누지 않는다
    if (t.name.split('/').some((x) => !x)) roots.push({ name: t.name, label: t.name, tag: t, children: [] })
    else ensure(t.name).tag = t
  }
  const sort = (list: TagNode[]): void => {
    list.sort((a, b) => a.label.localeCompare(b.label, locale()))
    for (const n of list) sort(n.children)
  }
  sort(roots)
  return roots
}

const parentTag = (name: string): string | null => (name.includes('/') ? name.slice(0, name.lastIndexOf('/')) : null)
const uneven = (name: string): boolean => name.split('/').some((x) => !x)
/** 태그를 into 아래로(null이면 맨 위로) 옮길 수 있는지. 이미 그 자리에 있으면 false */
export const canGroupTag = (name: string, into: string | null): boolean =>
  !uneven(name) && (into === null || !uneven(into)) && into !== parentTag(name) && into !== name && !into?.startsWith(`${name}/`)
/** 실제 태그가 없는 상위 경로까지 포함한 모든 경로 */
export const tagPaths = (names: readonly string[]): string[] =>
  [...new Set(names.filter((n) => !uneven(n)).flatMap((n) => n.split('/').map((_, i, all) => all.slice(0, i + 1).join('/'))))].sort((a, b) => a.localeCompare(b, locale()))

/** 펼침 상태에 이 키가 있으면 태그를 모두 트리로 보인다 */
export const ALL_TAGS = 'tags:all'
const TOP_TAGS = 6
/** 많이 쓴 순서로 몇 개만. 쓰지 않는 태그는 뺀다 */
export const topTags = (tags: readonly Tag[]): Tag[] => tags.filter((t) => (t.entryCount ?? 0) > 0).sort((a, b) => (b.entryCount ?? 0) - (a.entryCount ?? 0) || a.name.localeCompare(b.name, locale())).slice(0, TOP_TAGS)

export type SectionId = 'favorites' | 'projects' | 'smart' | 'tags' | 'calendar'
export type Row =
  | { kind: 'section'; key: string; id: SectionId; title: string; open: boolean }
  | { kind: 'project'; key: string; depth: number; open: boolean; project: Project }
  | { kind: 'unassigned'; key: string; depth: number; open: boolean; count: number }
  | { kind: 'entry'; key: string; depth: number; open: boolean; nestable: boolean; entry: EntrySummary }
  | { kind: 'smart'; key: string; depth: number; folder: SmartFolder }
  | { kind: 'tag'; key: string; depth: number; open: boolean; node: TagNode }
  | { kind: 'more'; key: string; depth: number; label: string; scope: string }
  | { kind: 'hint'; key: string; depth: number; label: string; retry?: boolean; action?: 'project' }

export interface Loaded<T> {
  data?: T
  error?: boolean
}
export interface TreeInput {
  expanded: ReadonlySet<string>
  closed: ReadonlySet<string>
  showArchived: boolean
  favorites: Loaded<EntrySummary[]>
  projects: Loaded<Project[]>
  unassigned: number
  smart: Loaded<SmartFolder[]>
  tags: Loaded<Tag[]>
  /** 'project:<id>' | 'unassigned' | 'entry:<id>' → 펼친 항목의 하위 기록 */
  children: ReadonlyMap<string, Loaded<EntrySummary[]>>
}

/** 화면에 보이는 순서대로 펼친 줄 목록 */
export function flattenTree(i: TreeInput): Row[] {
  const rows: Row[] = []
  const section = (id: SectionId, title: string): boolean => {
    const open = !i.closed.has(id)
    rows.push({ kind: 'section', key: `section:${id}`, id, title, open })
    return open
  }
  const failed = (key: string, depth = 0): void => void rows.push({ kind: 'hint', key: `${key}:error`, depth, label: tr('불러오지 못했습니다. 다시 시도'), retry: true })
  const entries = (owner: string, list: Loaded<EntrySummary[]> | undefined, depth: number, path: string, scope?: string): void => {
    if (list?.error) failed(`${path}${owner}`, depth)
    if (!list?.data || list.error) return
    if (!list.data.length) {
      rows.push({ kind: 'hint', key: `${path}${owner}:empty`, depth, label: owner.startsWith('entry:') ? tr('하위 기록 없음') : tr('기록 없음') })
      return
    }
    for (const entry of list.data.slice(0, scope ? ENTRY_LIMIT : undefined)) {
      const id = `entry:${entry.id}`
      const nestable = depth < MAX_ENTRY_DEPTH && !path.includes(`${id}/`)
      const open = nestable && i.expanded.has(id)
      rows.push({ kind: 'entry', key: `${path}${id}`, depth, open, nestable, entry })
      if (open) entries(id, i.children.get(id), depth + 1, `${path}${id}/`)
    }
    if (scope && list.data.length > ENTRY_LIMIT) rows.push({ kind: 'more', key: `${path}${owner}:more`, depth, label: tr('모두 보기'), scope })
  }

  if (i.favorites.data?.length || i.favorites.error) {
    if (section('favorites', tr('즐겨찾기'))) {
      if (i.favorites.error) failed('favorites')
      for (const entry of i.favorites.data ?? []) rows.push({ kind: 'entry', key: `fav/entry:${entry.id}`, depth: 0, open: false, nestable: false, entry })
    }
  }

  if (section('projects', tr('프로젝트@@여럿'))) {
    if (i.projects.error) failed('projects')
    const walk = (nodes: ProjectNode[], depth: number): void => {
      for (const n of nodes) {
        const id = `project:${n.project.id}`
        const open = i.expanded.has(id)
        rows.push({ kind: 'project', key: id, depth, open, project: n.project })
        if (!open) continue
        walk(n.children, depth + 1)
        const own = i.children.get(id)
        // 하위 프로젝트만 있고 직속 기록이 없으면 '기록 없음'을 굳이 보이지 않는다
        if (!n.children.length || own?.error || own?.data?.length) entries(id, own, depth + 1, `${id}/`, id)
      }
    }
    const tree = buildProjectTree(i.projects.data ?? [], i.showArchived)
    walk(tree, 0)
    if (i.projects.data && !tree.length) rows.push({ kind: 'hint', key: 'projects:empty', depth: 0, label: tr('프로젝트 만들기'), action: 'project' })
    if (i.unassigned > 0) {
      const open = i.expanded.has('unassigned')
      rows.push({ kind: 'unassigned', key: 'unassigned', depth: 0, open, count: i.unassigned })
      if (open) entries('unassigned', i.children.get('unassigned'), 1, 'unassigned/', 'unassigned')
    }
  }

  // 하나도 없으면 자리를 차지하지 않는다. 만들기는 프로젝트 메뉴와 명령 팔레트에 있다
  if (i.smart.data?.length || i.smart.error) {
    if (section('smart', tr('스마트 폴더'))) {
      if (i.smart.error) failed('smart')
      for (const folder of i.smart.data ?? []) rows.push({ kind: 'smart', key: `smart:${folder.id}`, depth: 0, folder })
    }
  }

  // 평소에는 자주 쓰는 태그만 트리 아래에 따로 보인다 (Sidebar의 TagChips)
  if (i.expanded.has(ALL_TAGS) && (i.tags.data?.length || i.tags.error)) {
    if (section('tags', tr('모든 태그'))) {
      if (i.tags.error) failed('tags')
      const walk = (nodes: TagNode[], depth: number): void => {
        for (const node of nodes) {
          const id = `tag:${node.name}`
          const open = node.children.length > 0 && i.expanded.has(id)
          rows.push({ kind: 'tag', key: id, depth, open, node })
          if (open) walk(node.children, depth + 1)
        }
      }
      walk(buildTagTree(i.tags.data ?? []), 0)
    }
  }
  return rows
}

export const rowDepth = (r: Row): number => (r.kind === 'section' ? -1 : r.depth)
export const canExpand = (r: Row): boolean =>
  r.kind === 'section' || r.kind === 'project' || r.kind === 'unassigned' || (r.kind === 'entry' && r.nestable) || (r.kind === 'tag' && r.node.children.length > 0)
/** ←: 접힌 줄에서 상위 줄 찾기 */
export function parentIndex(rows: readonly Row[], at: number): number {
  const d = rowDepth(rows[at]!)
  for (let i = at - 1; i >= 0; i--) if (rowDepth(rows[i]!) < d) return i
  return at
}
