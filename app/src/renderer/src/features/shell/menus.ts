/** 기록·프로젝트·태그의 메뉴 구성. 사이드바와 기록 페이지가 함께 쓴다. */
import { Archive, AppWindow, ArrowDown, ArrowUp, CalendarPlus, CircleDot, Columns2, Combine, Copy, FilePlus2, FolderInput, FolderPlus, Hash, Link, ListTree, Palette, Pencil, Pin, SlidersHorizontal, SquareArrowOutUpRight, Star, Trash2, Undo2 } from 'lucide-react'
import { PROJECT_STATUSES, PROJECT_STATUS_LABEL, type EntrySummary, type Project, type SmartFolder } from '../../../../shared/types'
import { api } from '../../lib/api'
import { projectLook, projectTree } from '../../lib/project-marks'
import { canRun, runCommand } from '../../lib/shortcuts'
import { useUi } from '../../lib/store'
import { toast, toastError } from '../../lib/toast'
import { confirm, type MenuItem } from '../../ui'
import { copyLink, createEntry, duplicateEntry, groupTag, moveToProject, openRoute, openSplit, openWindow, toggleFlag, trashEntries } from './actions'
import { changeProject } from './project-change'
import { startRename, useShell } from './state'
import { ALL_TAGS, canGroupTag, canNest, shiftProject, tagPaths, type TagNode } from './tree'
import { type Msg, tr, trLater } from '../../../../shared/i18n'

/** 색 10종은 구버전 프로젝트 편집 창과 같다 */
export const COLORS: readonly { value: string; label: Msg }[] = [
  { value: '#6C63FF', label: trLater('보라') }, { value: '#A78BFA', label: trLater('연보라') }, { value: '#EC4899', label: trLater('분홍') }, { value: '#F43F5E', label: trLater('빨강') }, { value: '#F59E0B', label: trLater('주황') },
  { value: '#10B981', label: trLater('초록') }, { value: '#3B82F6', label: trLater('파랑') }, { value: '#06B6D4', label: trLater('청록') }, { value: '#8B5CF6', label: trLater('진보라') }, { value: '#64748B', label: trLater('회색') }
]
const run = (p: Promise<unknown>): void => void p.catch(toastError)
const colorMenu = (value: string, pick: (c: string) => void): MenuItem => ({
  label: tr('색 바꾸기'), icon: Palette,
  children: COLORS.map((c) => ({ label: tr(c.label), color: c.value, checked: c.value.toLowerCase() === value.toLowerCase(), onSelect: () => pick(c.value) }))
})

/** 프로젝트를 고르는 메뉴. 하위는 가지 선으로 상위에 잇는다 */
export function projectMenu(projects: readonly Project[], current: string | null, pick: (p: Project | null) => void, none = tr('프로젝트 없음')): MenuItem[] {
  const rows = projectTree(projects, (p) => p.status !== 'archive')
  return [
    { label: none, checked: current === null, onSelect: () => pick(null) },
    ...(rows.length ? [{ separator: true } as const] : []),
    ...rows.map((x) => ({ ...projectLook(x), checked: x.project.id === current, onSelect: () => pick(x.project) }))
  ]
}

export function entryMenu(e: EntrySummary, projects: readonly Project[], rename?: () => void): MenuItem[] {
  return [
    { label: tr('새 탭에서 열기'), icon: SquareArrowOutUpRight, onSelect: () => useUi.getState().openEntry(e.id, { newTab: true }) },
    { label: tr('옆에 나란히 열기'), icon: Columns2, onSelect: () => openSplit(e.id) },
    { label: tr('새 창에서 열기'), icon: AppWindow, onSelect: () => run(openWindow(e.id)) },
    { separator: true },
    { label: tr('하위 기록 추가'), icon: FilePlus2, onSelect: () => run(createEntry({ parentId: e.id, projectId: e.projectId })) },
    ...(e.startTime && canRun('next_meeting') ? [{ label: tr('다음 회의 쓰기'), icon: CalendarPlus, onSelect: () => runCommand('next_meeting', e.id) }] : []),
    ...(rename ? [{ label: tr('이름 바꾸기'), icon: Pencil, shortcut: 'F2', onSelect: rename }] : []),
    { label: e.isFavorite ? tr('즐겨찾기 해제') : tr('즐겨찾기에 추가'), icon: Star, onSelect: () => run(toggleFlag(e.id, 'isFavorite')) },
    { label: e.isPinned ? tr('고정 해제') : tr('목록 위에 고정'), icon: Pin, onSelect: () => run(toggleFlag(e.id, 'isPinned')) },
    { label: tr('프로젝트로 이동'), icon: FolderInput, children: projectMenu(projects, e.projectId, (p) => run(moveToProject([e.id], p?.id ?? null, p?.name ?? tr('미분류')))) },
    { label: tr('복제'), icon: Copy, onSelect: () => run(duplicateEntry(e.id)) },
    { label: tr('다른 기록과 합치기…'), icon: Combine, onSelect: () => runCommand('merge_entries', e.id) },
    { label: tr('링크 복사'), icon: Link, onSelect: () => run(copyLink(e)) },
    { label: e.isArchived ? tr('보관 해제') : tr('보관'), icon: Archive, onSelect: () => run(toggleFlag(e.id, 'isArchived')) },
    { separator: true },
    { label: tr('휴지통으로 이동'), icon: Trash2, danger: true, shortcut: 'Delete', onSelect: () => run(trashEntries([e.id])) }
  ]
}

export async function removeProject(p: Project): Promise<void> {
  const own = (await api.properties.defs(p.id)).filter((d) => d.projectId === p.id).length
  const message = `${tr('기록 {entryCount}개는 지우지 않고 미분류로 옮깁니다.', { entryCount: p.entryCount })}${own ? tr(' 이 프로젝트의 속성 {own}개에 적은 값도 지웁니다.', { own }) : ''}${tr(' 지운 직후에는 알림에서 되돌릴 수 있습니다.')}`
  if (!(await confirm({ title: tr('‘{name}’ 프로젝트를 삭제할까요?', { name: p.name }), message, confirmLabel: tr('프로젝트 삭제'), danger: true }))) return
  const undo = await api.projects.remove(p.id)
  if (undo) toast(tr('‘{name}’ 프로젝트를 삭제했습니다.', { name: p.name }), { label: tr('실행 취소'), run: () => run(api.projects.undoRemove(undo)) })
}
async function setStatus(p: Project, status: Project['status']): Promise<void> {
  await api.projects.update(p.id, { status })
  if (status === 'archive') toast(tr('‘{name}’ 프로젝트를 보관했습니다.', { name: p.name }), { label: tr('실행 취소'), run: () => run(api.projects.update(p.id, { status: p.status })) })
}
export function projectItemMenu(p: Project, projects: readonly Project[]): MenuItem[] {
  const up = shiftProject(projects, p.id, -1)
  const down = shiftProject(projects, p.id, 1)
  const parents = projectMenu(projects.filter((x) => x.id !== p.id && canNest(projects, p.id, x.id)), p.parentId, (to) => run(changeProject(() => api.projects.update(p.id, { parentId: to?.id ?? null }), (r) => r.marks)), tr('최상위'))
  return [
    { label: tr('새 기록'), icon: FilePlus2, onSelect: () => { useShell.getState().toggle(`project:${p.id}`, true); run(createEntry({ projectId: p.id })) } },
    { label: tr('하위 프로젝트 추가'), icon: FolderPlus, disabled: !canNest(projects, null, p.id), onSelect: () => useUi.getState().showDialog('project', { parentId: p.id }) },
    { separator: true },
    { label: tr('이름 바꾸기'), icon: Pencil, shortcut: 'F2', onSelect: () => startRename(`project:${p.id}`) },
    { label: tr('편집'), icon: SlidersHorizontal, onSelect: () => useUi.getState().showDialog('project', { id: p.id }) },
    colorMenu(p.color, (color) => run(api.projects.update(p.id, { color }))),
    { label: tr('상태'), icon: CircleDot, children: PROJECT_STATUSES.map((st) => ({ label: tr(PROJECT_STATUS_LABEL[st]), checked: p.status === st, onSelect: () => run(setStatus(p, st)) })) },
    { separator: true },
    { label: p.isPinned ? tr('고정 해제') : tr('위에 고정'), icon: Pin, onSelect: () => run(api.projects.update(p.id, { isPinned: !p.isPinned })) },
    { label: tr('위로 이동'), icon: ArrowUp, disabled: !up, onSelect: () => up && run(api.projects.reorder(up)) },
    { label: tr('아래로 이동'), icon: ArrowDown, disabled: !down, onSelect: () => down && run(api.projects.reorder(down)) },
    { label: tr('상위 프로젝트'), icon: FolderInput, children: parents },
    { separator: true },
    p.status === 'archive'
      ? { label: tr('보관 해제'), icon: Undo2, onSelect: () => run(setStatus(p, 'active')) }
      : { label: tr('보관'), icon: Archive, onSelect: () => run(setStatus(p, 'archive')) },
    { label: tr('삭제'), icon: Trash2, danger: true, onSelect: () => run(removeProject(p)) }
  ]
}

export function smartMenu(f: SmartFolder): MenuItem[] {
  return [
    { label: tr('조건 편집'), icon: Pencil, onSelect: () => useUi.getState().showDialog('smartFolder', { id: f.id }) },
    { label: tr('삭제'), icon: Trash2, danger: true, onSelect: () => run(removeSmart(f)) }
  ]
}
async function removeSmart(f: SmartFolder): Promise<void> {
  await api.smartFolders.remove(f.id)
  toast(tr('‘{name}’ 스마트 폴더를 삭제했습니다. 기록은 그대로입니다.', { name: f.name }), { label: tr('실행 취소'), run: () => run(api.smartFolders.save(f)) })
}

/** 자주 쓰는 태그에서 이름을 바꿀 때는 트리에 그 줄을 먼저 펼친다 */
function showTagRow(name: string): void {
  const { toggle, toggleSection, closed } = useShell.getState()
  toggle(ALL_TAGS, true)
  if (closed.has('tags')) toggleSection('tags')
  for (let i = name.indexOf('/'); i > 0; i = name.indexOf('/', i + 1)) toggle(`tag:${name.slice(0, i)}`, true)
}
export function tagMenu(n: TagNode, others: readonly { id: string; name: string; color: string }[]): MenuItem[] {
  const t = n.tag
  const open: MenuItem = { label: tr('새 탭에서 열기'), icon: SquareArrowOutUpRight, onSelect: () => openRoute({ type: 'collection', scope: `tag:${n.name}` }, { metaKey: true, ctrlKey: true, button: 0 }) }
  const group: MenuItem = {
    label: tr('다른 태그 아래로 묶기'), icon: ListTree,
    children: [
      { label: tr('맨 위로 꺼내기'), disabled: !canGroupTag(n.name, null), onSelect: () => run(groupTag(n.name, null)) },
      { separator: true },
      ...tagPaths(others.map((o) => o.name)).filter((p) => canGroupTag(n.name, p)).map((p) => ({ label: p, color: others.find((o) => o.name === p)?.color, onSelect: () => run(groupTag(n.name, p)) }))
    ]
  }
  if (!t) return [open, { separator: true }, group]
  return [
    open,
    { separator: true },
    { label: tr('이름 바꾸기'), icon: Pencil, shortcut: 'F2', onSelect: () => { showTagRow(n.name); startRename(`tag:${n.name}`) } },
    colorMenu(t.color, (color) => run(api.tags.update(t.id, { color }))),
    group,
    { label: tr('다른 태그와 합치기'), icon: Hash, disabled: others.length < 2, children: others.filter((o) => o.id !== t.id).map((o) => ({ label: o.name, color: o.color, onSelect: () => run(mergeTag(t, o)) })) },
    { separator: true },
    { label: tr('삭제'), icon: Trash2, danger: true, onSelect: () => run(removeTag(t)) }
  ]
}
async function mergeTag(from: { id: string; name: string }, into: { id: string; name: string }): Promise<void> {
  if (!(await confirm({ title: tr('‘{name}’을(를) ‘{name2}’에 합칠까요?', { name: from.name, name2: into.name }), message: tr('‘{name}’이(가) 붙은 기록에 ‘{name2}’을(를) 붙이고 ‘{name}’ 태그를 없앱니다. 되돌릴 수 없습니다.', { name: from.name, name2: into.name }), confirmLabel: tr('합치기'), danger: true }))) return
  await api.tags.merge(from.id, into.id)
}
async function removeTag(t: { id: string; name: string; entryCount?: number }): Promise<void> {
  if (!(await confirm({ title: tr('‘{name}’ 태그를 삭제할까요?', { name: t.name }), message: tr('기록 {entryCount}개에서 태그가 떨어집니다. 기록은 지우지 않습니다. 되돌릴 수 없습니다.', { entryCount: t.entryCount ?? 0 }), confirmLabel: tr('태그 삭제'), danger: true }))) return
  await api.tags.remove(t.id)
}
