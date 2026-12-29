import { useVirtualizer } from '@tanstack/react-virtual'
import { ChevronRight, Pin, Plus } from 'lucide-react'
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactElement } from 'react'
import { showTitle } from '../../../../../shared/day-title'
import type { EntrySummary, Project, PropertyValues } from '../../../lib/api'
import { friendlyDate, localDate, shortDate } from '../../../lib/format'
import { Dot, Flip, IconButton } from '../../../ui'
import { MoreButton } from '../menu'
import { colWidth, fitCols } from '../model/cols'
import { changeFor, projectPath, type Field } from '../model/fields'
import { groupValue, type Group } from '../model/query'
import { Checkbox, EntryTitle, previewOf } from '../parts'
import { ValueView } from './cells'
import { useRowActions, visibleFields } from './shared'
import { useColl, type Coll } from './state'
import s from './views.module.css'
import { tr } from '../../../../../shared/i18n'
import { useLang } from '../../../lib/lang'

export type Item = { kind: 'group'; group: Group; open: boolean } | { kind: 'entry'; entry: EntrySummary; group: string }
const PINNED = '__pinned'
/** 손대지 않은 기록마다 붙는 상태. 줄마다 되풀이하면 다른 상태가 묻히므로 적지 않는다 */
const PLAIN: EntrySummary['status'] = 'Active'
/** 묶음 머리글과 기록을 한 줄 목록으로 편다. 목록 보기는 고정한 기록을 맨 위 묶음으로 뺀다 */
export function flatten(c: Pick<Coll, 'groups' | 'rows' | 'cfg'>, pinnedGroup: boolean): Item[] {
  const items: Item[] = []
  const closed = new Set(c.cfg.collapsed)
  const push = (group: Group): void => {
    const open = !closed.has(group.key)
    items.push({ kind: 'group', group, open })
    if (open) for (const entry of group.entries) items.push({ kind: 'entry', entry, group: group.key })
  }
  if (!c.groups) return c.rows.map((entry) => ({ kind: 'entry', entry, group: '' }))
  if (pinnedGroup) {
    const pinned = c.rows.filter((e) => e.isPinned)
    if (pinned.length) push({ key: PINNED, label: tr('고정@@상태'), entries: pinned })
    for (const g of c.groups) {
      const entries = g.entries.filter((e) => !e.isPinned)
      if (entries.length || !g.entries.length) push({ ...g, entries })
    }
  } else c.groups.forEach(push)
  return items
}
export function GroupHead({ item }: { item: Item & { kind: 'group' } }): ReactElement {
  const c = useColl()
  const { group: g, open } = item
  const f = c.groupField
  const value = f && g.key !== PINNED ? groupValue(f, g.key) : undefined
  const label = f?.kind === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(g.key) ? friendlyDate(g.key) : g.label
  const toggle = (): void => {
    const cur = c.cfg.collapsed ?? []
    c.update({ collapsed: open ? [...cur, g.key] : cur.filter((k) => k !== g.key) })
  }
  return (
    <>
      <button type="button" className={s.toggle} aria-expanded={open} onClick={toggle}>
        <ChevronRight size={14} />
        {g.key === PINNED ? <Pin size={13} /> : g.color && <Dot color={g.color} />}
        <span className="truncate">{label}</span>
      </button>
      <span className={s.count}>{g.entries.length}</span>
      {f && value !== undefined && f.editable && <IconButton className={s.groupAdd} icon={Plus} size="sm" label={tr('{label}에 새 기록', { label })} onClick={() => void c.create([changeFor(f, value)])} />}
    </>
  )
}

/** 이름만 보이고 전체 경로는 마우스를 올리면 보인다. 보고 있는 프로젝트의 이름은 줄마다 되풀이하지 않는다 */
function ProjectCell({ id, own, projects }: { id: string | null; own: string | null; projects: ReadonlyMap<string, Project> }): ReactElement | null {
  const p = id && id !== own ? projects.get(id) : undefined
  return p ? <span className={s.project} title={projectPath(p, projects)}><Dot color={p.color} /><span className="truncate">{p.name}</span></span> : null
}
const Row = memo(function Row({ entry: e, props, fields, long, projects, own, preview, on, tab, onToggle, onClick, onKeyDown }: {
  entry: EntrySummary; props?: PropertyValues; fields: Field[]; long: boolean; projects: ReadonlyMap<string, Project>; own: string | null; preview: boolean; on: boolean; tab: boolean
  onToggle: (id: string, range?: boolean) => void; onClick: (id: string, e: MouseEvent) => void; onKeyDown: (id: string, e: KeyboardEvent) => void
}): ReactElement {
  useLang()
  return (
    // biome-ignore lint/a11y/useSemanticElements: 안에 체크박스와 버튼이 있어 button으로 만들 수 없다
    <div className={s.row} style={{ '--tint': projects.get(e.projectId ?? '')?.color } as CSSProperties} role="button" tabIndex={tab ? 0 : -1} data-entry-id={e.id} data-on={on} aria-label={showTitle(e.title)} onClick={(x) => onClick(e.id, x)} onAuxClick={(x) => x.button === 1 && onClick(e.id, { ...x, metaKey: true, ctrlKey: true } as MouseEvent)} onKeyDown={(x) => x.target === x.currentTarget && onKeyDown(e.id, x)}>
      <Checkbox className={s.box} checked={on} aria-label={tr('{title} 선택', { title: showTitle(e.title) })} tabIndex={-1} onChange={() => {}} onClick={(x) => { x.stopPropagation(); onToggle(e.id, x.shiftKey) }} />
      <span className={s.main}>
        <EntryTitle entry={e} />
        {preview && e.preview && <span className={`${s.preview} truncate`}>{previewOf(e)}</span>}
      </span>
      <span className={s.side}>{fields.map((f) => <span key={f.key} className={s.cell} data-f={f.key} style={{ width: colWidth(f.key, long) }}>{f.key === 'entryDate' ? shortDate(e.entryDate) : f.key === 'project' ? <ProjectCell id={e.projectId} own={own} projects={projects} /> : f.key === 'status' && e.status === PLAIN ? null : <ValueView field={f} entry={e} props={props} />}</span>)}</span>
      <MoreButton className={s.more} />
    </div>
  )
})

export function ListView(): ReactElement {
  const c = useColl()
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLDivElement>(null)
  // biome-ignore lint/correctness/useExhaustiveDependencies: c는 렌더마다 새 객체라 실제로 쓰는 값만 적는다
  const items = useMemo(() => flatten(c, true), [c.groups, c.rows, c.cfg.collapsed])
  const order = useMemo(() => items.flatMap((i) => (i.kind === 'entry' ? i.entry.id : [])), [items])
  const act = useRowActions(c, order)
  const fields = visibleFields(c)
  const preview = fields.some((f) => f.key === 'preview')
  const own = c.scope.startsWith('project:') ? c.scope.slice(8) : null
  // 20px 단위로 내려 읽어 창을 끄는 동안 줄을 매번 다시 그리지 않는다
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const el = box.current!
    const read = (): void => setWidth(Math.floor(el.clientWidth / 20) * 20)
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  // biome-ignore lint/correctness/useExhaustiveDependencies: fields는 렌더마다 새 배열이라 키로 비교한다
  const used = useMemo(() => {
    // 보고 있는 프로젝트의 이름이나 모두 비어 있는 칸은 자리만 차지하므로 뺀다. 상태는 처음 값(진행)이면 비워 둔다
    const has: Record<string, (e: EntrySummary) => boolean> = { project: (e) => !!e.projectId && e.projectId !== own, tasks: (e) => e.taskTotal > 0, tags: (e) => e.tags.length > 0, status: (e) => e.status !== PLAIN }
    return fields.filter((f) => f.key !== 'preview' && (!has[f.key] || c.rows.some(has[f.key]!)))
  }, [fields.map((f) => f.key).join(), c.map, c.rows, own])
  // 다른 해의 날짜는 연도까지 적어 길다. 그런 줄이 있을 때만 날짜 칸을 넓힌다
  const long = useMemo(() => { const year = localDate().slice(0, 4); return c.rows.some((e) => !e.entryDate.startsWith(year)) }, [c.rows])
  const cols = useMemo(() => {
    const keep = fitCols(width, used.map((f) => f.key), long)
    return used.filter((f) => keep.includes(f.key))
  }, [used, width, long])
  const [cursor, setCursor] = useState(0)
  const focus = useRef<number | null>(null)
  const v = useVirtualizer({ count: items.length, getScrollElement: () => box.current, estimateSize: (i) => (items[i]!.kind === 'group' ? 36 : preview ? 52 : 36), overscan: 8, paddingStart: 8, paddingEnd: 96 })
  // biome-ignore lint/correctness/useExhaustiveDependencies: 줄 구성이 바뀌면 높이를 다시 잰다
  useEffect(() => v.measure(), [items, preview, v])
  useEffect(() => {
    if (focus.current === null) return
    box.current?.querySelector<HTMLElement>(`[data-index="${focus.current}"] [data-entry-id]`)?.focus()
    if (document.activeElement?.closest('[data-index]')?.getAttribute('data-index') === String(focus.current)) focus.current = null
  })
  const live = useRef({ items, act, cursor })
  live.current = { items, act, cursor }
  const onKeyDown = useMemo(() => (id: string, e: KeyboardEvent): void => {
    const { items, act } = live.current
    if (act.onKey(id, e)) return
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (!step && e.key !== 'Home' && e.key !== 'End') return
    e.preventDefault()
    let i = step ? items.findIndex((x) => x.kind === 'entry' && x.entry.id === id) + step : e.key === 'Home' ? 0 : items.length - 1
    while (items[i] && items[i]!.kind !== 'entry') i += e.key === 'Home' ? 1 : e.key === 'End' ? -1 : step
    if (!items[i]) return
    if (e.shiftKey && step) act.toggle((items[i] as Item & { kind: 'entry' }).entry.id, true)
    focus.current = i
    setCursor(i)
    v.scrollToIndex(i)
  }, [v])
  const first = items.findIndex((x) => x.kind === 'entry')
  const tab = items[cursor]?.kind === 'entry' ? cursor : first
  return (
    <div className={`${s.scroller} edge`} ref={box} data-picking={c.selected.size > 0} data-testid="list-scroller">
      <div ref={canvas} className={s.canvas} style={{ height: v.getTotalSize() }}>
        <Flip of={canvas} sig={items} />
        {v.getVirtualItems().map((r) => {
          const it = items[r.index]!
          return (
            <div key={it.kind === 'group' ? `g:${it.group.key}` : `${it.group}:${it.entry.id}`} data-index={r.index} data-flip={it.kind === 'group' ? `g:${it.group.key}` : `${it.group}:${it.entry.id}`} className={s.abs} style={{ height: r.size, transform: `translateY(${r.start}px)`, paddingInline: 24 }}>
              {it.kind === 'group' ? <div className={s.group}><GroupHead item={it} /></div> : <Row entry={it.entry} props={c.values[it.entry.id]} fields={cols} long={long} projects={c.projects} own={own} preview={preview} on={c.selected.has(it.entry.id)} tab={r.index === tab} onToggle={act.toggle} onClick={act.onClick} onKeyDown={onKeyDown} />}
            </div>
          )
        })}
      </div>
    </div>
  )
}
