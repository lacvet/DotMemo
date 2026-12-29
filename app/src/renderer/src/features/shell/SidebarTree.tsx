/** 사이드바 트리. 줄을 평평하게 펼쳐 가상화하고, 초점·끌어 놓기·메뉴를 한 곳에서 처리한다. */
import { useQueries, useQueryClient } from '@tanstack/react-query'
import { defaultRangeExtractor, useVirtualizer, type Range } from '@tanstack/react-virtual'
import { ChevronRight, Ellipsis, FileText, Folder, FolderSearch, Hash, Inbox, Pin, Plus } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent, type MouseEvent, type ReactElement } from 'react'
import { api, type EntryFilter, type EntrySummary, type Project } from '../../lib/api'
import { cx } from '../../lib/format'
import { useCounts, useEntries, useProjects, useSmartFolders, useTags } from '../../lib/queries'
import { useRoute, useUi, type Route } from '../../lib/store'
import { toastError } from '../../lib/toast'
import { ContextMenu, Flip, type MenuItem } from '../../ui'
import { addTag, createEntry, followTag, groupTag, linkTitle, moveToProject, nestEntry, openRoute, renameEntry, saveProject, titleOf, trashEntries, type OpenEvent } from './actions'
import { changeProject } from './project-change'
import { entryMenu, projectItemMenu, removeProject, smartMenu, tagMenu } from './menus'
import { MarkIcon } from './route'
import { startRename, useShell } from './state'
import { canExpand, canGroupTag, canNest, ENTRY_LIMIT, flattenTree, moveProject, parentIndex, type DropZone, type Loaded, type Row } from './tree'
import s from './sidebar.module.css'
import { tr } from '../../../../shared/i18n'
import { num } from '../../../../shared/i18n/dates'

const ROW_H = 30
const NONE: Project[] = []
export const ENTRIES_MIME = 'application/x-snotion-entries'
const PROJECT_MIME = 'application/x-snotion-project'
export const TAG_MIME = 'application/x-snotion-tag'

/** 펼친 항목의 하위 기록을 불러오는 조건 */
function filterOf(key: string): EntryFilter {
  if (key === 'unassigned') return { unassigned: true, parentId: null, limit: ENTRY_LIMIT + 1 }
  const id = key.slice(key.indexOf(':') + 1)
  return key.startsWith('project:') ? { projectId: id, parentId: null, limit: ENTRY_LIMIT + 1 } : { parentId: id, sort: 'manual' }
}
const loaded = <T,>(q: { data?: T; isError: boolean }): Loaded<T> => ({ data: q.data, error: q.isError })
/** 내용이 같으면 같은 객체를 돌려줘 트리를 다시 계산하지 않게 한다 */
function useLoaded<T>({ data, isError }: { data?: T; isError: boolean }): Loaded<T> {
  return useMemo(() => ({ data, error: isError }), [data, isError])
}

function useRows(): { rows: Row[]; projects: Project[] } {
  const expanded = useShell((x) => x.expanded)
  const closed = useShell((x) => x.closed)
  const showArchived = useShell((x) => x.showArchived)
  const favorites = useLoaded(useEntries({ favorite: true, sort: 'title', ascending: true, limit: 100 }))
  const projects = useLoaded(useProjects())
  const smart = useLoaded(useSmartFolders())
  const tags = useLoaded(useTags())
  const { data: counts } = useCounts()
  const keys = useMemo(() => [...expanded].filter((k) => k === 'unassigned' || k.startsWith('project:') || k.startsWith('entry:')), [expanded])
  const children = useQueries({
    queries: keys.map((k) => ({ queryKey: ['entries', 'tree', k], queryFn: () => loadChildren(filterOf(k)) })),
    combine: useCallback((r: { data?: EntrySummary[]; isError: boolean }[]) => new Map(r.map((q, n) => [keys[n]!, loaded(q)])), [keys])
  })
  const rows = useMemo(
    () => flattenTree({ expanded, closed, showArchived, children, unassigned: counts?.unassigned ?? 0, favorites, projects, smart, tags }),
    [expanded, closed, showArchived, children, counts?.unassigned, favorites, projects, smart, tags]
  )
  return { rows, projects: projects.data ?? NONE }
}

function routeOfRow(r: Row): Route | null {
  switch (r.kind) {
    case 'project': return { type: 'collection', scope: `project:${r.project.id}` }
    case 'unassigned': return { type: 'collection', scope: 'unassigned' }
    case 'entry': return { type: 'entry', id: r.entry.id }
    case 'smart': return { type: 'collection', scope: `smart:${r.folder.id}` }
    case 'tag': return { type: 'collection', scope: `tag:${r.node.name}` }
    case 'more': return { type: 'collection', scope: r.scope }
    default: return null
  }
}
/** 고정한 기록을 앞에 둔다. 개수 제한에 잘리지 않도록 따로 읽는다 */
async function loadChildren(filter: EntryFilter): Promise<EntrySummary[]> {
  const [pinned, all] = await Promise.all([api.entries.list({ ...filter, pinned: true }), api.entries.list(filter)])
  return [...pinned, ...all.filter((e) => !e.isPinned)]
}
/** 펼침 상태 저장 키. 기록은 어느 자리에 나오든 같은 상태를 쓴다 */
const expandKey = (r: Row): string => (r.kind === 'entry' ? `entry:${r.entry.id}` : r.key)

/** 태그의 id는 이름이다 */
interface Drag { kind: 'project' | 'entry' | 'tag'; id: string }
interface Drop { key: string; zone: DropZone }

export function SidebarTree({ scroller }: { scroller: HTMLDivElement | null }): ReactElement {
  const { rows, projects } = useRows()
  const client = useQueryClient()
  const { data: tags } = useTags()
  const route = useRoute()
  const renaming = useShell((x) => x.renaming)
  const [focusKey, setFocusKey] = useState<string | null>(null)
  const wantFocus = useRef(false)
  const [menuKey, setMenuKey] = useState<string | null>(null)
  const [drop, setDrop] = useState<Drop | null>(null)
  const drag = useRef<Drag | null>(null)
  const hover = useRef<{ key: string; timer: number } | null>(null)
  const tree = useRef<HTMLDivElement>(null)

  const focusAt = Math.max(0, rows.findIndex((r) => r.key === focusKey))
  const virtual = useVirtualizer({
    count: rows.length, getScrollElement: () => scroller, estimateSize: () => ROW_H, overscan: 8, getItemKey: (i) => rows[i]!.key,
    // 초점이 있는 줄은 스크롤로 벗어나도 남겨 초점을 잃지 않게 한다
    rangeExtractor: (r: Range) => { const list = defaultRangeExtractor(r); return list.includes(focusAt) || focusAt >= rows.length ? list : [...list, focusAt].sort((a, b) => a - b) }
  })

  // 가상화된 줄은 그려진 뒤에야 초점을 줄 수 있다
  useLayoutEffect(() => {
    if (!wantFocus.current) return
    const el = tree.current?.querySelector<HTMLElement>(`[data-index="${focusAt}"]`)
    if (el) { wantFocus.current = false; el.focus({ preventScroll: true }) }
  })
  const focusRow = (i: number): void => {
    const r = rows[Math.max(0, Math.min(i, rows.length - 1))]
    if (!r) return
    wantFocus.current = true
    setFocusKey(r.key)
    virtual.scrollToIndex(rows.indexOf(r))
  }
  useEffect(() => () => { if (hover.current) clearTimeout(hover.current.timer) }, [])

  const toggle = (r: Row, open?: boolean): void => {
    if (r.kind === 'section') useShell.getState().toggleSection(r.id)
    else useShell.getState().toggle(expandKey(r), open)
  }
  const activate = (r: Row, e?: OpenEvent): void => {
    const to = routeOfRow(r)
    if (to) openRoute(to, e)
    else if (r.kind === 'section') toggle(r)
    else if (r.kind === 'hint') {
      if (r.action) useUi.getState().showDialog(r.action)
      else if (r.retry) void client.refetchQueries({ predicate: (q) => q.state.status === 'error' })
    }
  }
  const canRename = (r: Row): boolean => r.kind === 'project' || r.kind === 'entry' || (r.kind === 'tag' && !!r.node.tag)
  const rename = async (r: Row, value: string, refocus: boolean): Promise<void> => {
    const name = value.trim()
    useShell.setState({ renaming: null })
    wantFocus.current = refocus
    if (r.kind === 'entry') await renameEntry(r.entry.id, name)
    else if (!name) return
    else if (r.kind === 'project' && name !== r.project.name) await saveProject(r.project, { name })
    else if (r.kind === 'tag' && r.node.tag) {
      const cut = r.node.name.lastIndexOf('/')
      const next = (cut < 0 ? '' : r.node.name.slice(0, cut + 1)) + name
      if (next !== r.node.name) followTag(r.node.name, (await api.tags.update(r.node.tag.id, { name: next })).name)
    }
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    if (e.nativeEvent.isComposing || (e.target as HTMLElement).tagName === 'INPUT') return
    const r = rows[focusAt]
    if (!r) return
    const plain = !e.metaKey && !e.ctrlKey && !e.altKey
    const open = 'open' in r && r.open
    let handled = true
    if (e.key === 'ArrowDown' && plain) focusRow(focusAt + 1)
    else if (e.key === 'ArrowUp' && plain) focusRow(focusAt - 1)
    else if (e.key === 'Home' && plain) focusRow(0)
    else if (e.key === 'End' && plain) focusRow(rows.length - 1)
    else if (e.key === 'ArrowRight' && plain) { if (canExpand(r) && !open) toggle(r, true); else if (canExpand(r)) focusRow(focusAt + 1) }
    else if (e.key === 'ArrowLeft' && plain) { if (canExpand(r) && open) toggle(r, false); else focusRow(parentIndex(rows, focusAt)) }
    else if (e.key === 'Enter' || (e.key === ' ' && plain)) activate(r, { metaKey: e.metaKey, ctrlKey: e.ctrlKey, button: 0 })
    else if (e.key === 'F2' && canRename(r)) useShell.setState({ renaming: r.key })
    else if ((e.key === 'Delete' || (e.key === 'Backspace' && (e.metaKey || e.ctrlKey))) && r.kind === 'entry') { focusRow(focusAt + 1); void trashEntries([r.entry.id]).catch(toastError) }
    else if (e.key === 'Delete' && r.kind === 'project') void removeProject(r.project).catch(toastError)
    else if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) openMenuAt(e.target as HTMLElement)
    else handled = false
    if (handled) { e.preventDefault(); e.stopPropagation() }
  }

  // ── 메뉴: 줄마다 만들지 않고 트리에 하나만 둔다 ──
  const menuRow = rows.find((r) => r.key === menuKey)
  const menuItems = (): MenuItem[] => {
    if (!menuRow) return []
    switch (menuRow.kind) {
      case 'entry': return entryMenu(menuRow.entry, projects, () => startRename(menuRow.key))
      case 'project': return projectItemMenu(menuRow.project, projects)
      case 'smart': return smartMenu(menuRow.folder)
      case 'tag': return tagMenu(menuRow.node, tags ?? [])
      default: return sectionMenu()
    }
  }
  const sectionMenu = (): MenuItem[] => [
    { label: tr('새 프로젝트'), icon: Folder, onSelect: () => useUi.getState().showDialog('project') },
    { label: tr('새 스마트 폴더'), icon: FolderSearch, onSelect: () => useUi.getState().showDialog('smartFolder') },
    { separator: true },
    { label: tr('보관한 프로젝트 보기'), checked: useShell.getState().showArchived, onSelect: () => useShell.setState((x) => ({ showArchived: !x.showArchived })) }
  ]

  // ── 끌어 놓기 ──
  const dropFor = (e: DragEvent, r: Row): Drop | null => {
    const d = drag.current
    const isProject = d ? d.kind === 'project' : e.dataTransfer.types.includes(PROJECT_MIME)
    const isEntry = d ? d.kind === 'entry' : e.dataTransfer.types.includes(ENTRIES_MIME)
    if (isProject && r.kind === 'project' && d) {
      const box = e.currentTarget.getBoundingClientRect()
      const y = (e.clientY - box.top) / box.height
      const zones: DropZone[] = y < 0.28 ? ['before'] : y > 0.72 ? ['after'] : ['inside', y < 0.5 ? 'before' : 'after']
      const zone = zones.find((z) => moveProject(projects, d.id, r.project.id, z))
      return zone ? { key: r.key, zone } : null
    }
    if (isProject && d && r.kind === 'section' && r.id === 'projects') return { key: r.key, zone: 'inside' }
    if (d?.kind === 'tag') return (r.kind === 'tag' && canGroupTag(d.id, r.node.name)) || (r.kind === 'section' && r.id === 'tags' && canGroupTag(d.id, null)) ? { key: r.key, zone: 'inside' } : null
    if (!isEntry) return null
    if (r.kind === 'project' || r.kind === 'unassigned' || r.kind === 'tag' || (r.kind === 'section' && r.id === 'favorites')) return { key: r.key, zone: 'inside' }
    if (r.kind === 'entry' && r.entry.id !== d?.id) return { key: r.key, zone: 'inside' }
    return null
  }
  const clearDrag = (): void => {
    drag.current = null
    if (hover.current) clearTimeout(hover.current.timer)
    hover.current = null
    setDrop(null)
  }
  const onDragOver = (e: DragEvent, r: Row): void => {
    const next = dropFor(e, r)
    if (next) { e.preventDefault(); e.dataTransfer.dropEffect = 'move' }
    if (next?.key !== drop?.key || next?.zone !== drop?.zone) setDrop(next)
    // 접힌 프로젝트 위에 잠시 머물면 펼친다
    if (hover.current?.key !== r.key) {
      if (hover.current) clearTimeout(hover.current.timer)
      hover.current = { key: r.key, timer: window.setTimeout(() => { if (canExpand(r) && r.kind !== 'section') toggle(r, true) }, 700) }
    }
  }
  const onDrop = (e: DragEvent, r: Row): void => {
    const to = dropFor(e, r)
    const d = drag.current
    const raw = e.dataTransfer.getData(ENTRIES_MIME)
    clearDrag()
    if (!to) return
    e.preventDefault()
    const done = (p: Promise<unknown>): void => void p.catch(toastError)
    if (d?.kind === 'project') {
      if (r.kind === 'section') {
        done(changeProject(() => api.projects.update(d.id, { parentId: null }), (x) => x.marks))
        return
      }
      const items = r.kind === 'project' ? moveProject(projects, d.id, r.project.id, to.zone) : null
      if (items) done(changeProject(() => api.projects.reorder(items), (x) => x))
      if (to.zone === 'inside') useShell.getState().toggle(r.key, true)
      return
    }
    if (d?.kind === 'tag') {
      done(groupTag(d.id, r.kind === 'tag' ? r.node.name : null))
      return
    }
    let ids: string[] = []
    try { ids = (JSON.parse(raw) as unknown[]).filter((x): x is string => typeof x === 'string') } catch { return }
    if (!ids.length) return
    if (r.kind === 'project') done(moveToProject(ids, r.project.id, r.project.name))
    else if (r.kind === 'unassigned') done(moveToProject(ids, null, tr('미분류')))
    else if (r.kind === 'entry') done(nestEntry(ids[0]!, r.entry))
    else if (r.kind === 'tag') done(addTag(ids, r.node.name))
    else done(api.entries.updateMany(ids, { isFavorite: true }))
  }
  const onDragStart = (e: DragEvent, r: Row): void => {
    if (r.kind === 'project') {
      drag.current = { kind: 'project', id: r.project.id }
      e.dataTransfer.setData(PROJECT_MIME, r.project.id)
    } else if (r.kind === 'entry') {
      drag.current = { kind: 'entry', id: r.entry.id }
      e.dataTransfer.setData(ENTRIES_MIME, JSON.stringify([r.entry.id]))
      // 본문에 놓으면 링크가 된다
      e.dataTransfer.setData('text/plain', `[[${linkTitle(r.entry.title)}]]`)
    } else if (r.kind === 'tag') {
      drag.current = { kind: 'tag', id: r.node.name }
      e.dataTransfer.setData(TAG_MIME, r.node.name)
    } else {
      e.preventDefault()
      return
    }
    e.dataTransfer.effectAllowed = 'copyMove'
  }

  return (
    <ContextMenu items={menuItems}>
      <div
        ref={tree}
        role="tree"
        tabIndex={-1}
        aria-label={tr('기록 트리')}
        className={s.tree}
        style={{ height: virtual.getTotalSize() }}
        onKeyDown={onKeyDown}
        onContextMenuCapture={(e) => {
          const at = (e.target as HTMLElement).closest('[data-index]')?.getAttribute('data-index')
          const r = at ? rows[Number(at)] : undefined
          if (r) { setMenuKey(r.key); setFocusKey(r.key) }
        }}
        onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrop(null) }}
        onDragEnd={clearDrag}
      >
        <Flip of={{ current: scroller }} sig={rows} />
        {virtual.getVirtualItems().map((v) => {
          const r = rows[v.index]!
          const to = routeOfRow(r)
          return (
            <TreeRow
              key={r.key}
              row={r}
              index={v.index}
              top={v.start}
              tabbable={v.index === focusAt}
              current={!!to && sameTarget(route, to)}
              renaming={renaming === r.key}
              drop={drop?.key === r.key ? drop.zone : undefined}
              canAdd={r.kind !== 'project' || canNest(projects, null, r.project.id)}
              onFocus={() => setFocusKey(r.key)}
              onActivate={(e) => activate(r, e)}
              onToggle={() => toggle(r)}
              onRename={(name, byKey) => void rename(r, name, byKey).catch(toastError)}
              onCancelRename={() => { wantFocus.current = true; useShell.setState({ renaming: null }) }}
              onDragStart={(e) => onDragStart(e, r)}
              onDragOver={(e) => onDragOver(e, r)}
              onDrop={(e) => onDrop(e, r)}
            />
          )
        })}
      </div>
    </ContextMenu>
  )
}
const sameTarget = (a: Route, b: Route): boolean =>
  a.type === 'entry' ? b.type === 'entry' && a.id === b.id : a.type === 'collection' && b.type === 'collection' && a.scope === b.scope

/** 버튼이나 키보드로 우클릭 메뉴를 연다 */
function openMenuAt(el: HTMLElement): void {
  const box = el.getBoundingClientRect()
  el.dispatchEvent(new window.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: box.left + Math.min(24, box.width / 2), clientY: box.bottom - 4 }))
}

interface TreeRowProps {
  row: Row
  index: number
  top: number
  tabbable: boolean
  current: boolean
  renaming: boolean
  drop?: DropZone
  canAdd: boolean
  onFocus: () => void
  onActivate: (e: MouseEvent) => void
  onToggle: () => void
  /** byKey: Enter로 끝냈으면 초점을 줄로 돌려준다 */
  onRename: (name: string, byKey: boolean) => void
  onCancelRename: () => void
  onDragStart: (e: DragEvent) => void
  onDragOver: (e: DragEvent) => void
  onDrop: (e: DragEvent) => void
}
function labelOf(r: Row): string {
  switch (r.kind) {
    case 'section': return r.title
    case 'project': return r.project.name
    case 'unassigned': return tr('미분류')
    case 'entry': return titleOf(r.entry.title)
    case 'smart': return r.folder.name
    case 'tag': return r.node.label
    default: return r.label
  }
}
function TreeRow({ row: r, index, top, tabbable, current, renaming, drop, canAdd, onFocus, onActivate, onToggle, onRename, onCancelRename, onDragStart, onDragOver, onDrop }: TreeRowProps): ReactElement {
  const expandable = canExpand(r)
  const open = 'open' in r && r.open
  const label = labelOf(r)
  const count = r.kind === 'project' ? r.project.entryCount : r.kind === 'unassigned' ? r.count : r.kind === 'tag' ? r.node.tag?.entryCount : undefined
  const stop = (f: (e: MouseEvent) => void) => (e: MouseEvent): void => { e.stopPropagation(); f(e) }
  const add = (): void => {
    if (r.kind === 'section') useUi.getState().showDialog(r.id === 'smart' ? 'smartFolder' : 'project')
    else if (r.kind === 'project') { useShell.getState().toggle(r.key, true); void createEntry({ projectId: r.project.id }).catch(toastError) }
    else if (r.kind === 'entry') void createEntry({ parentId: r.entry.id, projectId: r.entry.projectId }).catch(toastError)
    else if (r.kind === 'tag') void createEntry({ tags: [r.node.name] }).catch(toastError)
  }
  const addLabel = r.kind === 'section' ? (r.id === 'smart' ? tr('스마트 폴더 추가') : r.id === 'projects' ? tr('프로젝트 추가') : null) : r.kind === 'project' ? tr('이 프로젝트에 새 기록') : r.kind === 'entry' ? tr('하위 기록 추가') : r.kind === 'tag' ? tr('이 태그로 새 기록') : null
  const hasMenu = r.kind === 'project' || r.kind === 'entry' || r.kind === 'smart' || r.kind === 'tag' || (r.kind === 'section' && r.id === 'projects')
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: 키보드는 트리 전체(onKeyDown)에서 처리한다
    <div
      role="treeitem"
      aria-level={r.kind === 'section' ? 1 : r.depth + 2}
      aria-expanded={expandable ? open : undefined}
      aria-selected={current}
      aria-label={label}
      tabIndex={tabbable ? 0 : -1}
      data-index={index}
      data-flip={r.key}
      data-kind={r.kind}
      data-drop={drop}
      data-muted={r.kind === 'project' && r.project.status === 'archive'}
      className={cx(s.row, r.kind === 'section' && s.section)}
      style={{ transform: `translateY(${top}px)`, '--depth': r.kind === 'section' ? 0 : r.depth } as React.CSSProperties}
      draggable={(r.kind === 'project' || r.kind === 'entry' || r.kind === 'tag') && !renaming}
      onFocus={onFocus}
      onClick={onActivate}
      onAuxClick={(e) => { if (e.button === 1) onActivate(e) }}
      onMouseDown={(e) => { if (e.button === 1) e.preventDefault() }}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      {r.kind !== 'section' && (
        <span className={s.lead} data-expandable={expandable}>
          <span className={s.mark}><RowIcon row={r} /></span>
          {expandable && <button type="button" tabIndex={-1} className={s.twist} data-open={open} aria-label={open ? tr('접기') : tr('펼치기')} onClick={stop(onToggle)}><ChevronRight size={14} /></button>}
        </span>
      )}
      {renaming ? <RenameInput initial={r.kind === 'entry' ? r.entry.title : label} onDone={onRename} onCancel={onCancelRename} /> : <span className={cx(s.label, 'truncate')}>{label}</span>}
      {r.kind === 'entry' && r.entry.isPinned && !renaming && <Pin size={12} className={s.pin} aria-label={tr('고정됨')} />}
      {r.kind === 'section' && <ChevronRight size={12} className={s.sectionTwist} data-open={open} />}
      {!renaming && (
        <span className={s.trail}>
          {!!count && <span className={s.count}>{num(count)}</span>}
          <span className={s.tools}>
            {hasMenu && <button type="button" tabIndex={-1} aria-label={tr('{label} 메뉴', { label })} onClick={stop((e) => openMenuAt(e.currentTarget as HTMLElement))}><Ellipsis size={15} /></button>}
            {addLabel && canAdd && <button type="button" tabIndex={-1} aria-label={addLabel} title={addLabel} onClick={stop(add)}><Plus size={15} /></button>}
          </span>
        </span>
      )}
    </div>
  )
}
function RowIcon({ row: r }: { row: Row }): ReactElement | null {
  switch (r.kind) {
    case 'project': return <MarkIcon mark={{ icon: Folder, emoji: r.project.icon, color: r.project.color }} />
    case 'entry': return <MarkIcon mark={{ icon: FileText, emoji: r.entry.icon }} />
    case 'unassigned': return <Inbox size={16} />
    case 'smart': return <FolderSearch size={16} />
    case 'tag': return <Hash size={15} style={r.node.tag ? { color: `color-mix(in srgb, ${r.node.tag.color} 70%, var(--text-2))` } : undefined} />
    case 'hint': return r.action ? <Plus size={15} /> : null
    default: return null
  }
}
function RenameInput({ initial, onDone, onCancel }: { initial: string; onDone: (v: string, byKey: boolean) => void; onCancel: () => void }): ReactElement {
  const done = useRef(false)
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => ref.current?.select(), [])
  const finish = (f: () => void): void => {
    if (done.current) return
    done.current = true
    f()
  }
  return (
    <input
      ref={ref}
      className={s.rename}
      defaultValue={initial}
      aria-label={tr('새 이름')}
      spellCheck={false}
      onClick={(e) => e.stopPropagation()}
      onBlur={(e) => finish(() => onDone(e.target.value, false))}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.nativeEvent.isComposing) return
        if (e.key === 'Enter') finish(() => onDone(e.currentTarget.value, true))
        else if (e.key === 'Escape') finish(onCancel)
      }}
    />
  )
}
