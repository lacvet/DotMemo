/** 기록 우클릭 메뉴. 목록 전체를 한 번만 감싸고, 누른 위치의 data-entry-id로 대상을 찾는다. */
import { Archive, ArchiveRestore, CalendarDays, CalendarPlus, CircleDot, Clock, Combine, Copy, ExternalLink, FileOutput, Flag, Folder, MoreHorizontal, Pin, PinOff, SlidersHorizontal, SquareArrowOutUpRight, Star, StarOff, Tag, Trash2, FilePenLine } from 'lucide-react'
import { openCompanyForm } from '../forms'
import { josa } from 'es-hangul'
import { useMemo, useState, type MouseEvent, type ReactElement } from 'react'
import { api, type EntryPatch, type EntrySummary } from '../../lib/api'
import { addDays, localDate } from '../../lib/format'
import { useLang } from '../../lib/lang'
import { usePropertyDefs, useProjects, useTags } from '../../lib/queries'
import { runCommand } from '../../lib/shortcuts'
import { useUi } from '../../lib/store'
import { toastError } from '../../lib/toast'
import { ContextMenu, IconButton, prompt, type MenuItem } from '../../ui'
import { change, countLabel, duplicate, trash } from './actions'
import { buildFields, changeFor, readValue, type Field, type Value, type ValueMap } from './model/fields'
import { nextMonday } from './model/query'
import { askDate } from './parts'
import { askEntryTime } from './TaskTime'
import { tr } from '../../../../shared/i18n'

export type FieldMap = ReadonlyMap<string, Field>
/** 화면 밖(홈·달력 등)에서 쓰는 속성 정의. 사용자 속성은 공통 속성만 */
export function useFieldMap(projectId?: string | null): { fields: Field[]; map: FieldMap } {
  const projects = useProjects().data
  const tags = useTags().data
  const defs = usePropertyDefs(projectId).data
  const lang = useLang()
  // biome-ignore lint/correctness/useExhaustiveDependencies: 언어가 바뀌면 속성의 이름도 새로 읽는다
  return useMemo(() => {
    const fields = buildFields(projects ?? [], tags ?? [], defs ?? [])
    return { fields, map: new Map(fields.map((f) => [f.key, f])) }
  }, [projects, tags, defs, lang])
}

/** 고른 기록들의 값을 바꾸는 하위 메뉴. 모두 같은 값이면 체크로 표시한다 */
export function valueMenu(targets: readonly EntrySummary[], f: Field, values: ValueMap): MenuItem[] {
  const set = (v: Value, message = tr('{targets}의 {label}{을} 바꿨습니다.', { targets: countLabel(targets), label: f.label, 을: josa.pick(f.label, '을/를') })): void => void change(targets, () => changeFor(f, v), { message, values })
  const all = (test: (v: Value) => boolean): boolean => targets.length > 0 && targets.every((e) => test(readValue(e, f, values)))
  if (f.kind === 'bool') return [{ label: tr('예'), checked: all((v) => v === true), onSelect: () => set(true) }, { label: tr('아니요'), checked: all((v) => v === false), onSelect: () => set(false) }]
  if (f.kind === 'date') {
    const today = localDate()
    const first = targets[0] ? (readValue(targets[0], f, values) as string | null) : null
    return [
      { label: tr('오늘'), onSelect: () => set(today) },
      { label: tr('내일'), onSelect: () => set(addDays(today, 1)) },
      { label: tr('다음 월요일'), onSelect: () => set(nextMonday(today)) },
      ...(targets.length === 1 && first ? [{ separator: true } as const, { label: tr('하루 앞당기기'), onSelect: () => set(addDays(first, -1)) }, { label: tr('하루 미루기'), onSelect: () => set(addDays(first, 1)) }] : []),
      { separator: true },
      { label: tr('날짜 선택…'), onSelect: () => void askDate(f.label, first ?? today).then((d) => { if (d) set(d) }) },
      ...(f.nullable ? [{ label: tr('비우기@@값'), onSelect: () => set(null) }] : [])
    ]
  }
  if (f.kind === 'multi') {
    const toggle = (id: string, on: boolean): void =>
      void change(targets, (e) => {
        const cur = (readValue(e, f, values) as string[] | null) ?? []
        const next = on ? [...new Set([...cur, id])] : cur.filter((x) => x !== id)
        return changeFor(f, next.length ? next : null)
      }, { message: tr('{targets}의 {label}{을} 바꿨습니다.', { targets: countLabel(targets), label: f.label, 을: josa.pick(f.label, '을/를') }), values })
    const items: MenuItem[] = f.options.map((o) => {
      const on = all((v) => Array.isArray(v) && v.includes(o.id))
      return { label: o.label, color: o.color, checked: on, onSelect: () => toggle(o.id, !on) }
    })
    if (f.key === 'tags') {
      if (items.length) items.push({ separator: true })
      items.push({ label: tr('새 태그…'), onSelect: () => void prompt({ title: tr('새 태그'), placeholder: tr('업무/회의'), confirmLabel: tr('추가') }).then((n) => { if (n?.trim()) toggle(n.trim().replace(/^#/, '').toLowerCase(), true) }) })
    }
    return items.length ? items : [{ label: tr('선택지가 없습니다'), disabled: true }]
  }
  const items: MenuItem[] = f.options.map((o) => ({ label: o.label, color: o.color, checked: all((v) => v === o.id), onSelect: () => set(o.id) }))
  if (f.nullable) items.push({ separator: true }, { label: f.key === 'project' ? tr('프로젝트 없음') : tr('비우기@@값'), checked: all((v) => v === null), onSelect: () => set(null) })
  return items
}

export function entryMenu(targets: readonly EntrySummary[], map: FieldMap, values: ValueMap = {}): MenuItem[] {
  const e = targets[0]
  if (!e) return []
  const one = targets.length === 1
  const ui = useUi.getState()
  const sub = (key: string, label: string, icon: typeof Flag): MenuItem[] => {
    const f = map.get(key)
    return f ? [{ label, icon, children: valueMenu(targets, f, values) }] : []
  }
  const of = { countLabel: countLabel(targets) }
  const flag = (patch: EntryPatch, message: string) => (): void => void change(targets, () => ({ patch }), { message })
  const pinned = targets.every((x) => x.isPinned)
  const fav = targets.every((x) => x.isFavorite)
  const arch = targets.every((x) => x.isArchived)
  const props = [...map.values()].filter((f) => f.prop && f.kind !== 'text' && f.kind !== 'url' && f.kind !== 'number')
  return [
    ...(one
      ? [
          { label: tr('새 탭에서 열기'), icon: ExternalLink, onSelect: () => ui.openEntry(e.id, { newTab: true }) },
          { label: tr('새 창에서 열기'), icon: SquareArrowOutUpRight, onSelect: () => void api.window.openEntry(e.id).catch(toastError) },
          { separator: true } as const
        ]
      : [{ heading: tr('{n}개 선택', { n: targets.length }) }]),
    ...sub('status', tr('상태'), CircleDot),
    ...sub('priority', tr('우선순위'), Flag),
    ...sub('project', tr('프로젝트로 이동'), Folder),
    ...sub('tags', tr('태그'), Tag),
    ...sub('entryDate', tr('날짜'), CalendarDays),
    ...(one ? [{ label: e.startTime ? tr('시간 바꾸기…') : tr('시간 정하기…'), icon: Clock, onSelect: () => askEntryTime(e) }] : []),
    ...(one && e.startTime ? [{ label: tr('다음 회의 쓰기'), icon: CalendarPlus, onSelect: () => runCommand('next_meeting', e.id) }] : []),
    ...(props.length ? [{ label: tr('속성'), icon: SlidersHorizontal, children: props.map((f): MenuItem => ({ label: f.label, children: valueMenu(targets, f, values) })) }] : []),
    { separator: true },
    { label: pinned ? tr('고정 해제') : tr('고정'), icon: pinned ? PinOff : Pin, onSelect: flag({ isPinned: !pinned }, pinned ? tr('{countLabel}을 고정 해제했습니다.', of) : tr('{countLabel}을 고정했습니다.', of)) },
    { label: fav ? tr('즐겨찾기 해제') : tr('즐겨찾기'), icon: fav ? StarOff : Star, onSelect: flag({ isFavorite: !fav }, fav ? tr('{countLabel}을 즐겨찾기에서 뺐습니다.', of) : tr('{countLabel}을 즐겨찾기에 넣었습니다.', of)) },
    { label: arch ? tr('보관 해제') : tr('보관'), icon: arch ? ArchiveRestore : Archive, onSelect: flag({ isArchived: !arch }, arch ? tr('{countLabel}을 보관함에서 꺼냈습니다.', of) : tr('{countLabel}을 보관했습니다.', of)) },
    { separator: true },
    { label: tr('복제'), icon: Copy, onSelect: () => void duplicate(targets) },
    { label: one ? tr('다른 기록과 합치기…') : tr('하나로 합치기…'), icon: Combine, onSelect: () => runCommand('merge_entries', targets.map((x) => x.id).join(',')) },
    { label: tr('내보내기…'), icon: FileOutput, onSelect: () => ui.showDialog('export', { entryIds: targets.map((x) => x.id) }) },
    ...(one ? [{ label: tr('회사 양식에 채우기…'), icon: FilePenLine, onSelect: () => openCompanyForm({ entryId: e.id }) }] : []),
    { label: tr('휴지통으로 이동'), icon: Trash2, danger: true, onSelect: () => void trash(targets) }
  ]
}

/** 버튼이나 키보드에서도 같은 우클릭 메뉴를 연다 */
export function openContextMenu(el: Element, at?: { x: number; y: number }): void {
  const r = el.getBoundingClientRect()
  el.dispatchEvent(new window.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: at?.x ?? r.left + Math.min(24, r.width / 2), clientY: at?.y ?? r.bottom }))
}
export const isMenuKey = (e: { key: string; shiftKey: boolean }): boolean => e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)
export function MoreButton({ className }: { className?: string }): ReactElement {
  return <IconButton icon={MoreHorizontal} size="sm" label={tr('더 보기')} className={className} tabIndex={-1} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); openContextMenu(e.currentTarget) }} />
}

/** children은 ref를 받는 단일 요소. find가 null을 돌려주면 메뉴를 열지 않는다 */
export function EntryContext({ children, find, map, values }: { children: ReactElement; find: (id: string) => readonly EntrySummary[] | null; map: FieldMap; values?: ValueMap }): ReactElement {
  const [targets, setTargets] = useState<readonly EntrySummary[]>([])
  const onCapture = (e: MouseEvent): void => {
    const id = (e.target as Element).closest?.('[data-entry-id]')?.getAttribute('data-entry-id')
    const hit = id ? find(id) : null
    if (!hit?.length) {
      // 할 일, 알림, 날짜처럼 제 메뉴가 있는 것(item-menu.tsx)
      if (!id && (e.target as Element).closest?.('[data-menu]')) return
      e.preventDefault()
      e.stopPropagation()
      return
    }
    setTargets(hit)
  }
  return (
    <ContextMenu items={() => entryMenu(targets, map, values)}>
      <div style={{ display: 'contents' }} onContextMenuCapture={onCapture}>{children}</div>
    </ContextMenu>
  )
}
