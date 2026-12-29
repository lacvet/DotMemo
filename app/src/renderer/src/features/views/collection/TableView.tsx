import { closestCenter, DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { horizontalListSortingStrategy, SortableContext, useSortable } from '@dnd-kit/sortable'
import { useVirtualizer } from '@tanstack/react-virtual'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Calendar, CheckSquare, CircleDot, EyeOff, Group as GroupIcon, Hash, Link, ListFilter, MoveHorizontal, Pencil, Pin, Plus, Tags, Type, type LucideIcon } from 'lucide-react'
import { memo, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type PointerEventHandler, type ReactElement } from 'react'
import { showTitle } from '../../../../../shared/day-title'
import type { EntrySummary, PropertyValues, SummaryKind } from '../../../lib/api'
import { Button, Flip, IconButton, Menu, Popover, type MenuItem } from '../../../ui'
import type { Field, FieldKind, ValueMap } from '../model/fields'
import { OPS, withSorts } from '../model/query'
import { isGrid, parseTsv } from '../model/sheet'
import { summarize, SUMMARY_LABEL, SUMMARY_SHORT, summaryKinds, summaryOf, summaryText } from '../model/summary'
import { Checkbox, EntryTitle, QuickAdd } from '../parts'
import { CellEditor, PropertyForm, saveValue, ValueView } from './cells'
import { useHeld } from './hold'
import { flatten, GroupHead, type Item } from './ListView'
import { pasteCells, type TableItem } from './paste'
import { useRowActions, visibleFields } from './shared'
import { useColl, viewName, type Coll } from './state'
import { dirLabels } from './toolbar'
import s from './views.module.css'
import { tr } from '../../../../../shared/i18n'
import { useLang } from '../../../lib/lang'

const KIND_ICON: Record<FieldKind, LucideIcon> = { text: Type, url: Link, number: Hash, select: CircleDot, multi: Tags, date: Calendar, bool: CheckSquare }
const WIDTH: Record<string, number> = { title: 320, project: 160, tags: 180, status: 96, priority: 96, tasks: 112, preview: 320, favorite: 88, pinned: 72, attachment: 72 }
const BY_KIND: Record<FieldKind, number> = { text: 180, url: 180, number: 96, select: 128, multi: 180, date: 136, bool: 88 }
const MIN = 64
const widthOf = (c: Coll, f: Field): number => c.cfg.columnWidths?.[f.key] ?? WIDTH[f.key] ?? BY_KIND[f.kind]
const cssVar = (key: string): string => `--c-${key.replace(/[^\w-]/g, '_')}`
const w = (key: string): CSSProperties => ({ '--w': `var(${cssVar(key)})` }) as CSSProperties

function HeadCell({ f, index, count, root, onEdit }: { f: Field; index: number; count: number; root: React.RefObject<HTMLDivElement | null>; onEdit: (f: Field) => void }): ReactElement {
  const c = useColl()
  const sort = useSortable({ id: f.key, disabled: f.key === 'title' })
  const [sizing, setSizing] = useState(false)
  const rule = c.sorts.find((r) => r.field === f.key)
  const keys = visibleFields(c).map((x) => x.key)
  const setSort = (dir: 'asc' | 'desc'): void => { const { sorts, sort: k, ascending } = withSorts(c.cfg, [{ field: f.key, dir }]); c.update({ sorts, sort: k, ascending }) }
  const move = (d: number): void => { const n = [...keys]; const i = n.indexOf(f.key); n.splice(i, 1); n.splice(i + d, 0, f.key); c.update({ visibleProps: n }) }
  const setWidth = (n?: number): void => { const next = { ...c.cfg.columnWidths }; if (n) next[f.key] = Math.max(MIN, Math.round(n)); else delete next[f.key]; c.update({ columnWidths: next }) }
  const resize = (e: PointerEvent<HTMLSpanElement>): void => {
    e.preventDefault()
    e.stopPropagation()
    const el = e.currentTarget
    const from = e.clientX
    const start = widthOf(c, f)
    let next = start
    el.setPointerCapture(e.pointerId)
    setSizing(true)
    // 끄는 동안에는 CSS 변수만 바꿔 다시 그리지 않는다
    const onMove = (x: globalThis.PointerEvent): void => { next = Math.max(MIN, start + x.clientX - from); root.current?.style.setProperty(cssVar(f.key), `${next}px`) }
    const end = (): void => { el.removeEventListener('pointermove', onMove); setSizing(false); if (next !== start) setWidth(next) }
    el.addEventListener('pointermove', onMove)
    el.addEventListener('lostpointercapture', end, { once: true })
  }
  const [asc, desc] = dirLabels(f)
  const cur = widthOf(c, f)
  const items: MenuItem[] = [
    ...(f.prop ? [{ label: tr('속성 편집'), icon: Pencil, onSelect: () => onEdit(f) }, { separator: true } as const] : []),
    { label: asc, icon: ArrowUp, checked: rule?.dir === 'asc', onSelect: () => setSort('asc') },
    { label: desc, icon: ArrowDown, checked: rule?.dir === 'desc', onSelect: () => setSort('desc') },
    { label: tr('이 속성으로 필터'), icon: ListFilter, onSelect: () => c.update({ conditions: [...(c.cfg.conditions ?? []), { field: f.key, op: OPS[f.kind][0]!.op, value: f.kind === 'bool' ? true : f.kind === 'date' ? 'thisWeek' : undefined }] }) },
    ...(f.kind === 'select' || f.kind === 'multi' || f.kind === 'date' ? [{ label: tr('이 속성으로 묶기'), icon: GroupIcon, onSelect: () => c.update({ groupBy: f.key === 'tags' ? 'tag' : f.key, collapsed: undefined }) }] : []),
    { separator: true },
    ...(f.key === 'title' ? [] : [
      { label: tr('왼쪽으로 이동'), icon: ArrowLeft, disabled: index <= 1, onSelect: () => move(-1) },
      { label: tr('오른쪽으로 이동'), icon: ArrowRight, disabled: index === count - 1, onSelect: () => move(1) }
    ]),
    { label: tr('너비'), icon: MoveHorizontal, children: [{ label: tr('넓게'), onSelect: () => setWidth(cur + 48) }, { label: tr('좁게'), onSelect: () => setWidth(cur - 48) }, { label: tr('기본 너비'), onSelect: () => setWidth() }] },
    ...(f.key === 'title' ? [] : [{ label: tr('숨기기'), icon: EyeOff, onSelect: () => c.update({ visibleProps: keys.filter((k) => k !== f.key) }) }])
  ]
  const Icon = KIND_ICON[f.kind]
  return (
    // biome-ignore lint/a11y/useSemanticElements: 가상화한 표라 th를 쓸 수 없다
    <div className={s.th} ref={sort.setNodeRef} data-sticky={f.key === 'title' || undefined} role="columnheader" tabIndex={-1} aria-sort={rule ? (rule.dir === 'asc' ? 'ascending' : 'descending') : undefined} style={{ ...w(f.key), transform: sort.transform ? `translateX(${sort.transform.x}px)` : undefined, transition: sort.transition, opacity: sort.isDragging ? 0.6 : undefined }}>
      <Menu items={items} trigger={<button type="button" className={s.thBtn} {...(f.key === 'title' ? {} : { onPointerDownCapture: sort.listeners?.['onPointerDown'] as PointerEventHandler })}><Icon size={13} /><span className="truncate">{f.label}</span>{rule && (rule.dir === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}</button>} />
      {/* biome-ignore lint/a11y/noStaticElementInteractions: 같은 일을 속성 메뉴의 너비 항목으로 할 수 있다 */}
      <span className={s.grip} data-on={sizing} title={tr('끌어서 너비 조절, 두 번 눌러 기본 너비')} onPointerDown={resize} onDoubleClick={() => setWidth()} />
    </div>
  )
}

interface RowProps {
  entry: EntrySummary
  props?: PropertyValues
  /** 프로젝트 색. 제목 앞의 아이콘에 쓴다 */
  tint?: string
  fields: Field[]
  on: boolean
  /** 이 줄에 있는 커서 열. 없으면 -1 */
  cursor: number
  edit: boolean
  rowIndex: number
  cb: React.RefObject<{ cell: (row: number, col: number, edit?: boolean) => void; key: (row: number, col: number, e: KeyboardEvent) => void; toggle: (id: string, range?: boolean) => void; open: (id: string, e: { metaKey: boolean; ctrlKey: boolean }) => void; done: () => void; coll: Coll }>
}
const TRow = memo(function TRow({ entry: e, props, tint, fields, on, cursor, edit, rowIndex, cb }: RowProps): ReactElement {
  useLang()
  return (
    // biome-ignore lint/a11y/useSemanticElements: 가상화한 표라 tr을 쓸 수 없다
    <div className={s.trow} style={{ '--tint': tint } as CSSProperties} role="row" tabIndex={-1} data-row={rowIndex} data-entry-id={e.id} data-on={on} aria-selected={on}>
      <span className={s.gutter}><Checkbox className={s.box} tabIndex={-1} checked={on} aria-label={tr('{title} 선택', { title: showTitle(e.title) })} onChange={() => {}} onClick={(x) => cb.current.toggle(e.id, x.shiftKey)} /></span>
      {fields.map((f, i) => {
        const here = cursor === i
        const editing = here && edit
        const pop = f.kind === 'select' || f.kind === 'multi' || f.kind === 'date'
        return (
          // biome-ignore lint/a11y/useSemanticElements: 가상화한 표라 td를 쓸 수 없다
          <div
            key={f.key} className={s.td} role="gridcell" style={w(f.key)} data-col={i} data-field={f.key} data-kind={f.kind} data-sticky={f.key === 'title' || undefined} data-cursor={here} data-edit={editing} data-pop={pop || undefined} tabIndex={here ? 0 : -1}
            aria-readonly={!f.editable || undefined} aria-label={f.label}
            onClick={(x) => { if (!editing) cb.current.cell(rowIndex, i, f.editable && !(x.target as Element).closest('button')) }}
            onKeyDown={(x) => { if (x.target === x.currentTarget) cb.current.key(rowIndex, i, x) }}
          >
            {editing && !pop && f.kind !== 'bool' ? <CellEditor field={f} entry={e} values={cb.current.coll.values} onDone={() => cb.current.done()} /> : f.kind === 'bool' && f.editable ? (
              <Checkbox checked={f.prop ? props?.[f.prop.id] === true : f.key === 'favorite' ? e.isFavorite : e.isPinned} tabIndex={-1} aria-label={f.label} onChange={(x) => saveValue(e, f, x.target.checked, cb.current.coll.values)} />
            ) : f.key === 'title' ? (
              <>
                <EntryTitle entry={e} />
                {e.isPinned && <Pin size={12} className={s.pin} style={{ marginLeft: 6 }} aria-label={tr('고정@@상태')} />}
                <Button size="sm" className={s.openBtn} tabIndex={-1} onClick={(x) => { x.stopPropagation(); cb.current.open(e.id, x) }}>{tr('열기')}</Button>
              </>
            ) : <ValueView field={f} entry={e} props={props} />}
            {editing && pop && <CellEditor field={f} entry={e} values={cb.current.coll.values} onDone={() => cb.current.done()} />}
          </div>
        )
      })}
    </div>
  )
})

/** 계산 한 줄. 표 전체와 묶음마다 하나씩 있고, 어느 칸에서 골라도 같은 열에 함께 적용된다 */
const SummaryRow = memo(function SummaryRow({ rows, fields, values, saved, name, cb }: { rows: readonly EntrySummary[]; fields: Field[]; values: ValueMap; saved: Record<string, SummaryKind> | undefined; name: string; cb: RowProps['cb'] }): ReactElement {
  useLang()
  const cells = useMemo(() => fields.map((f) => {
    const kind = summaryOf(f, saved)
    return { f, kind, text: kind && summaryText(kind, f, summarize(kind, f, rows, values)) }
  }), [rows, fields, values, saved])
  const pick = (f: Field, kind?: SummaryKind): void => {
    const c = cb.current.coll
    const { [f.key]: _old, ...rest } = c.cfg.summaries ?? {}
    c.update({ summaries: kind ? { ...rest, [f.key]: kind } : rest })
  }
  return (
    // biome-ignore lint/a11y/useSemanticElements: 가상화한 표라 tr을 쓸 수 없다
    <div className={s.sumRow} role="row" tabIndex={-1} aria-label={name} data-testid="table-summary">
      <span className={s.gutter} />
      {cells.map(({ f, kind, text }) => (
        // biome-ignore lint/a11y/useSemanticElements: 가상화한 표라 td를 쓸 수 없다
        <div key={f.key} className={s.sumCell} role="gridcell" tabIndex={-1} style={w(f.key)} data-field={f.key} data-kind={f.kind} data-sticky={f.key === 'title' || undefined}>
          <Menu
            side="top" align={f.kind === 'number' ? 'end' : 'start'}
            trigger={<button type="button" className={s.sumBtn} data-on={!!kind} aria-label={kind ? `${f.label} ${tr(SUMMARY_LABEL[kind])} ${text}` : tr('{label} 계산 고르기', { label: f.label })} title={kind ? `${tr(SUMMARY_LABEL[kind])} ${text}` : undefined}>{kind ? <><span>{tr(SUMMARY_SHORT[kind])}</span><b>{text}</b></> : <span>{tr('계산')}</span>}</button>}
            items={() => {
              const item = (k: SummaryKind): MenuItem => ({ label: tr(SUMMARY_LABEL[k]), checked: k === kind, onSelect: () => pick(f, k) })
              const [common, own] = summaryKinds(f)
              return [{ label: tr('없음'), checked: !kind, onSelect: () => pick(f) }, { separator: true }, ...common.map(item), ...(own.length ? [{ separator: true } as const, ...own.map(item)] : [])]
            }}
          />
        </div>
      ))}
    </div>
  )
})

/** 키보드: 화살표 = 칸 이동, Enter/F2 = 편집, ⌘/Ctrl+Enter = 열기, Space = 줄 선택(체크박스 칸은 값 전환), 붙여넣기 = 그 칸부터 오른쪽 아래로 채우기 */
export function TableView(): ReactElement {
  const c = useColl()
  const box = useRef<HTMLDivElement>(null)
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLDivElement>(null)
  // biome-ignore lint/correctness/useExhaustiveDependencies: c는 렌더마다 새 객체라 실제로 쓰는 값만 적는다
  const flat = useMemo(() => flatten(c, false), [c.groups, c.rows, c.cfg.collapsed])
  const order = useMemo(() => flat.flatMap((i) => (i.kind === 'entry' ? i.entry.id : [])), [flat])
  const act = useRowActions(c, order)
  const visible = visibleFields(c)
  // biome-ignore lint/correctness/useExhaustiveDependencies: visible은 렌더마다 새 배열이라 키로 비교한다
  const fields = useMemo(() => [c.map.get('title')!, ...visible], [visible.map((f) => f.key).join(), c.map])
  const summed = fields.some((f) => summaryOf(f, c.cfg.summaries))
  // 펼친 묶음 끝에 계산 줄을 넣는다
  const items = useMemo(() => (summed && c.groups ? flat.flatMap((x, i): TableItem[] => {
    const group = x.kind === 'group' && !x.open ? null : flat[i + 1]?.kind === 'entry' ? null : c.groups!.find((g) => g.key === (x.kind === 'entry' ? x.group : x.group.key))
    return group?.entries.length ? [x, { kind: 'summary', group }] : [x]
  }) : flat), [flat, summed, c.groups])
  const [cur, setCur] = useState<{ id: string; group: string; col: number } | null>(null)
  const [edit, setEdit] = useState(false)
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState<{ def?: Field } | null>(null)
  const refocus = useRef(false)
  const v = useVirtualizer({ count: items.length, getScrollElement: () => box.current, estimateSize: (i) => (items[i]!.kind === 'group' ? 40 : 36), overscan: 10, scrollMargin: 34, scrollPaddingStart: 34, scrollPaddingEnd: 36 })
  // biome-ignore lint/correctness/useExhaustiveDependencies: 줄 구성이 바뀌면 높이를 다시 잰다
  useEffect(() => v.measure(), [items, v])

  const curRow = useMemo(() => (cur ? items.findIndex((x) => x.kind === 'entry' && x.entry.id === cur.id && x.group === cur.group) : -1), [items, cur])
  useEffect(() => {
    if (!refocus.current || edit) return
    const el = box.current?.querySelector<HTMLElement>('[data-cursor="true"]')
    if (el) { refocus.current = false; el.focus({ preventScroll: true }) }
  })
  const go = (row: number, col: number, startEdit = false): void => {
    const it = items[row]
    if (it?.kind !== 'entry') return
    refocus.current = true
    setCur({ id: it.entry.id, group: it.group, col: Math.max(0, Math.min(fields.length - 1, col)) })
    setEdit(startEdit && fields[col]?.kind !== 'bool')
    v.scrollToIndex(row)
  }
  const step = (row: number, d: number): number => { let i = row + d; while (items[i] && items[i]!.kind !== 'entry') i += d; return items[i] ? i : row }
  const cb = useRef<RowProps['cb']['current']>(null!)
  cb.current = {
    coll: c,
    cell: go,
    toggle: act.toggle,
    open: c.open,
    done: () => { refocus.current = true; setEdit(false) },
    key: (row, col, e) => {
      const it = items[row] as Item & { kind: 'entry' }
      const f = fields[col]!
      const mod = e.metaKey || e.ctrlKey
      const stop = (): void => { e.preventDefault(); e.stopPropagation() }
      if ((e.key === 'Enter' && !mod) || e.key === 'F2') {
        stop()
        if (f.kind === 'bool' && f.editable) saveValue(it.entry, f, !(f.prop ? c.values[it.entry.id]?.[f.prop.id] === true : f.key === 'favorite' ? it.entry.isFavorite : it.entry.isPinned), c.values)
        else if (f.editable) go(row, col, true)
      } else if (e.key === 'Enter') { stop(); c.open(it.entry.id) }
      else if (e.key === 'ArrowDown') { stop(); go(step(row, 1), col) }
      else if (e.key === 'ArrowUp') { stop(); go(step(row, -1), col) }
      else if (e.key === 'ArrowRight' || (e.key === 'Tab' && !e.shiftKey && col < fields.length - 1)) { stop(); go(row, col + 1) }
      else if (e.key === 'ArrowLeft' || (e.key === 'Tab' && e.shiftKey && col > 0)) { stop(); go(row, col - 1) }
      else if (e.key === 'Home') { stop(); go(mod ? step(-1, 1) : row, 0) }
      else if (e.key === 'End') { stop(); go(mod ? step(items.length, -1) : row, fields.length - 1) }
      else if ((e.key === 'Backspace' || e.key === 'Delete') && !mod && f.nullable && f.editable) { stop(); saveValue(it.entry, f, null, c.values) }
      else act.onKey(it.entry.id, e)
    }
  }
  const live = useRef({ c, items, fields, edit, curRow, col: cur?.col ?? 0 })
  live.current = { c, items, fields, edit, curRow, col: cur?.col ?? 0 }
  useEffect(() => {
    // 입력란이 아닌 칸에 초점이 있으면 paste 이벤트는 그 칸이 아니라 body에서 생길 수 있어 창에서 받는다
    const onPaste = (e: ClipboardEvent): void => {
      const { c, items, fields, edit, curRow, col } = live.current
      const el = document.activeElement
      const td = box.current?.contains(el) ? el?.closest<HTMLElement>('[data-col]') : null
      // 선택지·날짜 고르기는 표 밖에 떠 있다
      const popped = !td && edit && curRow >= 0 && !!el?.closest('[data-radix-popper-content-wrapper]')
      const text = e.clipboardData?.getData('text/plain')
      if (e.defaultPrevented || !text || !(td || popped)) return
      if (el!.matches('input:not([type="checkbox"])') && !isGrid(text)) return
      e.preventDefault()
      if (edit) { refocus.current = true; setEdit(false) }
      void pasteCells(c, parseTsv(text), items, td ? Number(td.closest<HTMLElement>('[data-row]')!.dataset['row']) : curRow, fields, td ? Number(td.dataset['col']) : col)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [])
  const held = useHeld()
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))
  const onColEnd = ({ active, over }: DragEndEvent): void => {
    if (!over || over.id === active.id || over.id === 'title') return
    const keys = visible.map((f) => f.key)
    const from = keys.indexOf(String(active.id))
    const to = keys.indexOf(String(over.id))
    keys.splice(to, 0, keys.splice(from, 1)[0]!)
    c.update({ visibleProps: keys })
  }
  const vars = Object.fromEntries(fields.map((f) => [cssVar(f.key), `${widthOf(c, f)}px`])) as CSSProperties
  const allOn = order.length > 0 && c.selected.size >= order.length
  return (
    <div className={s.scroller} ref={box} data-picking={c.selected.size > 0} aria-busy={held} data-testid="table-scroller">
      {/* biome-ignore lint/a11y/useSemanticElements: 가상화한 표라 table 요소를 쓸 수 없다 */}
      <div className={s.table} ref={root} style={vars} role="grid" tabIndex={-1} aria-label={tr('{name} 표', { name: viewName(c.view.name) })} aria-rowcount={order.length}>
        {/* biome-ignore lint/a11y/useSemanticElements: 가상화한 표라 tr을 쓸 수 없다 */}
        <div className={s.thead} role="row" tabIndex={-1}>
          <span className={s.gutter}><Checkbox checked={allOn} indeterminate={!allOn && c.selected.size > 0} aria-label={tr('모두 선택')} onChange={() => c.setSelected(allOn ? new Set() : new Set(order))} /></span>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onColEnd}>
            <SortableContext items={fields.map((f) => f.key)} strategy={horizontalListSortingStrategy}>
              {fields.map((f, i) => <HeadCell key={f.key} f={f} index={i} count={fields.length} root={root} onEdit={(def) => setForm({ def })} />)}
            </SortableContext>
          </DndContext>
          <Popover open={!!form} onOpenChange={(o) => setForm(o ? {} : null)} width={296} align="end" trigger={<IconButton icon={Plus} label={tr('속성 추가')} style={{ margin: '3px 4px' }} />}>
            <PropertyForm key={form?.def?.key ?? 'new'} def={form?.def?.prop} projectId={c.projectId} onDone={(d) => { if (d && !form?.def && c.cfg.visibleProps) c.update({ visibleProps: [...c.cfg.visibleProps, `prop:${d.id}`] }); setForm(null) }} />
          </Popover>
        </div>
        <div ref={canvas} className={s.canvas} style={{ height: v.getTotalSize() }}>
          <Flip of={canvas} sig={items} />
          {v.getVirtualItems().map((r) => {
            const it = items[r.index]!
            const key = it.kind === 'entry' ? `${it.group}:${it.entry.id}` : `${it.kind[0]}:${it.group.key}`
            return (
              <div key={key} data-flip={key} className={s.abs} style={{ height: r.size, transform: `translateY(${r.start - 34}px)` }}>
                {it.kind === 'group' ? <div className={s.tgroup}><div className={s.group}><GroupHead item={it} /></div></div> : it.kind === 'summary' ? <SummaryRow rows={it.group.entries} fields={fields} values={c.values} saved={c.cfg.summaries} name={tr('{label} 계산', { label: it.group.label })} cb={cb} /> : <TRow entry={it.entry} props={c.values[it.entry.id]} tint={c.projects.get(it.entry.projectId ?? '')?.color} fields={fields} on={c.selected.has(it.entry.id)} cursor={r.index === curRow ? cur!.col : curRow < 0 && r.index === (items[0]?.kind === 'group' ? 1 : 0) ? 0 : -1} edit={edit && r.index === curRow} rowIndex={r.index} cb={cb} />}
              </div>
            )
          })}
        </div>
        <div className={s.addRow}>
          {adding ? <QuickAdd onAdd={(t) => void c.create([], t, false)} onClose={() => setAdding(false)} /> : <Button size="sm" variant="ghost" icon={Plus} className={s.addBtn} onClick={() => setAdding(true)}>{tr('새 기록')}</Button>}
        </div>
        <div className={s.sumFoot}><SummaryRow rows={c.rows} fields={fields} values={c.values} saved={c.cfg.summaries} name={tr('전체 계산')} cb={cb} /></div>
      </div>
    </div>
  )
}
