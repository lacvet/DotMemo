/** 셸의 데이터 동작. 메뉴·단축키·끌어 놓기가 같은 함수를 쓴다. */
import type { Spot } from '../../../../shared/spot'
import type { MouseEvent } from 'react'
import { api, isMac, type Entry, type EntryCreate, type EntrySummary, type OpenTask, type Project } from '../../lib/api'
import { findBlank, startContent } from '../../lib/blank'
import { localDate } from '../../lib/format'
import { queryClient } from '../../lib/queries'
import { currentEntryId, routeOf, useUi, type Route } from '../../lib/store'
import { toast, toastError } from '../../lib/toast'
import { flushEditors } from '../editor'
import { isTitled, showTitle as titleOf } from '../../../../shared/day-title'
import { scanTasks } from '../../../../shared/task-scan'
import { showHomeDate } from '../views/home-date'
import { changeProject, renameFolders } from './project-change'
import { useShell } from './state'
import { sentences, tr } from '../../../../shared/i18n'

export { showTitle as titleOf } from '../../../../shared/day-title'
/** 링크에 적는 제목. 저장된 글자 그대로여야 이어진다 */
export const linkTitle = (t: string): string => t.trim() || tr('제목 없음')

// ── 저장 대기 중인 입력 ──
const pending = new Set<() => Promise<unknown> | undefined>()
/** 제목처럼 셸이 지연 저장하는 입력을 등록한다 */
export function registerFlush(fn: () => Promise<unknown> | undefined): () => void {
  pending.add(fn)
  return () => void pending.delete(fn)
}
/** 제목과 본문의 저장되지 않은 변경을 모두 저장한다 */
export async function flushAll(): Promise<void> {
  await Promise.all([...pending].map((f) => f()))
  await flushEditors()
}
const works = new Set<Promise<void>>()
/** 제목을 바꾼 뒤 다른 기록의 링크를 고치는 일처럼, 앱을 끝내기 전에 마쳐야 하는 일 */
export function finishBeforeQuit(work: Promise<void>): Promise<void> {
  works.add(work)
  return work.finally(() => works.delete(work))
}
/** 창을 닫거나 앱을 끝내기 전에 부른다 */
export async function flushToEnd(): Promise<void> {
  await flushAll()
  while (works.size) await Promise.all(works)
}
/** 따로 연 창까지 저장한다. 여러 기록의 본문을 한꺼번에 고치기 전에 쓴다 */
export async function flushWindows(): Promise<void> {
  await flushAll()
  await api.window.saveAll()
}

// ── 이동 ──
export type OpenEvent = Pick<MouseEvent, 'metaKey' | 'ctrlKey' | 'button'>
/** ⌘/Ctrl+클릭과 가운데 클릭은 새 탭을 뒤에 연다 */
export function openRoute(route: Route, e?: OpenEvent): void {
  const background = !!e && ((isMac ? e.metaKey : e.ctrlKey) || e.button === 1)
  useUi.getState().open(route, { newTab: background, background })
  if (!background) useShell.setState({ overlay: false })
}
export function openEntry(id: string, e?: OpenEvent, spot?: Spot): void {
  useUi.getState().aim(id, spot)
  openRoute({ type: 'entry', id }, e)
}
export function openSplit(id: string): void {
  useUi.getState().set({ splitEntryId: id })
}
export async function openWindow(id: string): Promise<void> {
  await flushAll()
  await api.window.openEntry(id)
}

/** 고정한 탭은 앞에 모아 둔다 */
const pinnedBefore = (id: string): number => useUi.getState().tabs.filter((t) => t.pinned && t.id !== id).length
export function pinTab(id: string): void {
  useUi.getState().togglePinTab(id)
  useUi.getState().moveTab(id, pinnedBefore(id))
}
export function dropTab(id: string, to: number): void {
  const { tabs, moveTab } = useUi.getState()
  const edge = pinnedBefore(id)
  moveTab(id, tabs.find((t) => t.id === id)?.pinned ? Math.min(to, edge) : Math.max(to, edge))
}

export async function closeTabs(ids: string[]): Promise<void> {
  if (!ids.length) return
  await flushAll()
  for (const id of ids) useUi.getState().closeTab(id)
}

// ── 기록 만들기 ──
let focusTitle: string | null = null
/** 방금 만든 기록이면 한 번만 true */
export function takeTitleFocus(id: string): boolean {
  if (focusTitle !== id) return false
  focusTitle = null
  return true
}
export async function createEntry(data: EntryCreate = {}, opts: { newTab?: boolean } = {}): Promise<Entry> {
  const content = await startContent(data)
  await flushAll()
  const blank = await findBlank(data, content)
  const e = (blank && (await api.entries.get(blank.id))) ?? (await api.entries.create({ ...data, content }))
  queryClient.setQueryData(['entry', e.id], e)
  focusTitle = e.id
  if (data.parentId) useShell.getState().toggle(`entry:${data.parentId}`, true)
  useUi.getState().openEntry(e.id, opts)
  useShell.setState({ overlay: false })
  return e
}
/** 보고 있는 화면에 맞춰 새 기록의 프로젝트·태그를 정한다 */
export async function contextDefaults(): Promise<EntryCreate> {
  const s = useUi.getState()
  const r = routeOf(s.tabs.find((t) => t.id === s.activeTab)!)
  if (r.type === 'collection') {
    if (r.scope.startsWith('project:')) return { projectId: r.scope.slice(8) }
    if (r.scope.startsWith('tag:')) return { tags: [r.scope.slice(4)] }
    if (r.scope === 'favorites') return { isFavorite: true }
    return {}
  }
  if (r.type === 'entry') return { projectId: (await api.entries.get(r.id))?.projectId ?? null }
  return {}
}
export async function createFromTemplate(templateId: string): Promise<void> {
  const base = await contextDefaults()
  const name = (await api.templates.list()).find((t) => t.id === templateId)?.name
  await createEntry({ ...base, title: name ? `${name} — ${localDate()}` : '', content: await api.templates.render(templateId, base.projectId) })
}
function showMeeting(e: Entry): void {
  queryClient.setQueryData(['entry', e.id], e)
  focusTitle = e.id
  openRoute({ type: 'entry', id: e.id })
}
/** 보고 있는 프로젝트의 회의를 지금 시간으로 만든다 */
export async function newMeeting(date?: string): Promise<void> {
  const { projectId, tags } = await contextDefaults()
  await flushAll()
  showMeeting(await api.entries.startMeeting({ projectId, tags, entryDate: date }))
}
/** 이 회의에서 이어 쓴다. 못 끝낸 할 일은 고른 것만 옮긴다 */
export async function nextMeeting(id: string): Promise<void> {
  await flushWindows()
  const was = await api.entries.get(id)
  if (!was) return
  const e = await api.entries.startMeeting({ from: id })
  showMeeting(e)
  const tasks = scanTasks(was.content).filter((t) => !t.done)
  if (!tasks.length) return
  if (was.isLocked) toast(tr('지난 회의가 잠겨 있어 못 끝낸 할 일을 가져오지 않았습니다.'))
  else useUi.getState().showDialog('carry', { to: e.id, tasks: tasks.map((t): OpenTask => ({ entryId: id, line: t.line, text: t.text, dueDate: t.due, entryTitle: was.title, projectId: was.projectId, entryDate: was.entryDate })) })
}
/** 오늘 화면을 열고 일지에 바로 쓸 수 있게 한다. 계획표형에서는 화면만 연다 */
export async function openToday(): Promise<void> {
  await flushAll()
  const plan = (await api.settings.all())['v5_home_layout'] === 'plan'
  if (!plan) await api.entries.journal(localDate(), true)
  openRoute({ type: 'home' })
  showHomeDate(null, !plan)
}
export async function openTodayEntry(): Promise<void> {
  const e = await api.entries.journal(localDate(), true)
  if (e) openEntry(e.id)
}
export async function duplicateEntry(id: string): Promise<void> {
  await flushAll()
  openEntry((await api.entries.duplicate(id)).id)
}

// ── 휴지통 ──
/** 하위 기록까지 포함한 id. 부모만 지우면 하위 기록이 사이드바에서 사라져 찾을 수 없다 */
async function withDescendants(ids: string[]): Promise<string[]> {
  const all = new Set(ids)
  for (const id of all) for (const c of await api.entries.list({ parentId: id, archived: 'include' })) all.add(c.id)
  return [...all]
}
export async function trashEntries(ids: string[]): Promise<void> {
  await flushAll()
  const all = await withDescendants(ids)
  const ui = useUi.getState()
  const reopen = currentEntryId()
  await api.entries.remove(all)
  ui.dropEntries(all)
  toast(all.length > 1 ? tr('기록 {n}개를 휴지통으로 옮겼습니다.', { n: all.length }) : tr('휴지통으로 옮겼습니다.'), {
    label: tr('실행 취소'),
    run: () => void restoreEntries(all).then(() => { if (reopen && all.includes(reopen)) openEntry(reopen) }).catch(toastError)
  })
}
export async function restoreEntries(ids: string[]): Promise<void> {
  await api.entries.restore(ids)
}

// ── 속성 ──
type Flag = 'isPinned' | 'isFavorite' | 'isArchived' | 'isLocked'
export async function toggleFlag(id: string, flag: Flag): Promise<void> {
  const e = await api.entries.get(id)
  if (!e) return
  if (flag === 'isLocked') await flushAll()
  const on = !e[flag]
  await api.entries.update(id, { [flag]: on })
  if (flag === 'isArchived')
    toast(on ? tr('보관했습니다. 목록과 검색에서 숨깁니다.') : tr('보관을 해제했습니다.'), { label: tr('실행 취소'), run: () => void api.entries.update(id, { isArchived: !on }).catch(toastError) })
}
export async function moveToProject(ids: string[], projectId: string | null, name: string): Promise<void> {
  const before = (await Promise.all(ids.map((id) => api.entries.get(id)))).filter((e) => e !== null)
  const moving = before.filter((e) => e.projectId !== projectId || e.parentId)
  if (!moving.length) return
  const all = await withDescendants(moving.map((e) => e.id))
  const children = await Promise.all(all.filter((id) => !moving.some((m) => m.id === id)).map((id) => api.entries.get(id)))
  await api.entries.updateMany(all, { projectId })
  await api.entries.updateMany(moving.map((e) => e.id), { parentId: null })
  toast(tr('‘{name}’(으)로 옮겼습니다.', { name }), {
    label: tr('실행 취소'),
    run: () => void Promise.all([...moving, ...children].map((e) => e && api.entries.update(e.id, { projectId: e.projectId, parentId: e.parentId }))).catch(toastError)
  })
}
export async function nestEntry(id: string, parent: EntrySummary): Promise<void> {
  const e = await api.entries.get(id)
  if (!e || id === parent.id || e.parentId === parent.id) return
  await api.entries.update(id, { parentId: parent.id, projectId: parent.projectId })
  useShell.getState().toggle(`entry:${parent.id}`, true)
  toast(tr('‘{title}’ 아래로 옮겼습니다.', { title: titleOf(parent.title) }), { label: tr('실행 취소'), run: () => void api.entries.update(id, { parentId: e.parentId, projectId: e.projectId }).catch(toastError) })
}
export async function addTag(ids: string[], tag: string): Promise<void> {
  for (const id of ids) {
    const e = await api.entries.get(id)
    if (e && !e.tags.some((t) => t.name === tag)) await api.entries.update(id, { tags: [...e.tags.map((t) => t.name), tag] })
  }
}
/** 태그 이름이 바뀌면 그 태그를 보던 탭과 펼침 상태도 따라간다 */
export function followTag(from: string, to: string): void {
  const next = (n: string): string => (n === from || n.startsWith(`${from}/`) ? to + n.slice(from.length) : n)
  useUi.setState((x) => ({ tabs: x.tabs.map((t) => ({ ...t, history: t.history.map((r) => (r.type === 'collection' && r.scope.startsWith('tag:') ? { ...r, scope: `tag:${next(r.scope.slice(4))}` } : r)) })) }))
  useShell.setState((x) => ({ expanded: new Set([...x.expanded].map((k) => (k.startsWith('tag:') ? `tag:${next(k.slice(4))}` : k))) }))
}
/** 태그를 하위 태그와 함께 다른 태그 아래로 묶는다. null이면 맨 위로 꺼낸다 */
export async function groupTag(name: string, into: string | null): Promise<void> {
  const cut = name.lastIndexOf('/')
  const label = name.slice(cut + 1)
  const move = async (from: string, to: string | null): Promise<string> => {
    const next = await api.tags.move(from, to)
    followTag(from, next)
    if (to) useShell.getState().toggle(`tag:${to}`, true)
    return next
  }
  const next = await move(name, into)
  toast(into ? tr('‘{label}’ 태그를 ‘{into}’ 아래로 묶었습니다.', { label, into }) : tr('‘{label}’ 태그를 맨 위로 꺼냈습니다.', { label }), { label: tr('실행 취소'), run: () => void move(next, cut < 0 ? null : name.slice(0, cut)).catch(toastError) })
}

/**
 * 제목을 바꾼 뒤 다른 기록의 [[옛 제목]]을 새 제목으로 고친다.
 * 옛 제목을 쓰는 다른 기록이 남아 있으면 그 기록을 가리키는 링크일 수 있어 건드리지 않는다.
 */
export async function updateLinks(id: string, from: string, to: string): Promise<void> {
  const old = from.trim()
  const next = to.trim()
  if (!old || !next || old.toLowerCase() === next.toLowerCase()) return
  const settings = await api.settings.all()
  if (settings['v5_update_links_on_rename'] === 'false') return
  if (isTitled(await api.entries.findByTitle(old), old)) return
  await flushEditors()
  const { changed, kept, why, undo } = await api.links.renameReferences(old, next, id)
  if (!changed && !kept) return
  const back = async (): Promise<void> => {
    await flushEditors()
    await api.entries.update(id, { title: from })
    const left = await api.links.undoRename(undo)
    if (left) toast(tr('제목을 되돌렸습니다. 기록 {left}개는 그사이 고친 줄이 있어 그 줄의 링크를 그대로 두었습니다.', { left }))
  }
  const done = changed ? tr('다른 기록 {changed}개의 링크를 새 제목으로 고쳤습니다.', { changed }) : ''
  toast(kept ? sentences(why, done, tr('기록 {kept}개의 링크는 옛 제목으로 남아 이 기록으로 이어지지 않습니다.', { kept })) : done, { label: tr('실행 취소'), run: () => void finishBeforeQuit(back()).catch(toastError) })
}
export const renameEntry = (id: string, title: string): Promise<void> => finishBeforeQuit(rename(id, title))
async function rename(id: string, title: string): Promise<void> {
  await flushAll()
  const e = await api.entries.get(id)
  if (!e || e.title === title) return
  await api.entries.update(id, { title })
  await updateLinks(id, e.title, title)
}
export async function copyLink(e: Pick<EntrySummary, 'title'>): Promise<void> {
  const text = `[[${linkTitle(e.title)}]]`
  await api.clipboard.write({ text }).catch(() => navigator.clipboard.writeText(text))
  toast(tr('링크를 복사했습니다. 다른 기록에 붙여 넣으세요.'))
}

export async function saveProject(before: Project | null, data: { name: string } & Partial<Project>): Promise<Project> {
  const p = await changeProject(() => (before ? api.projects.update(before.id, data) : api.projects.create(data)), (r) => r.marks)
  if (before) await renameFolders(before.name, p.name)
  return p
}
