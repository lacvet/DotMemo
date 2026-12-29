/** 보기 탭, 필터·정렬·보기 설정, 일괄 작업 막대 */
import { type Msg, named, tr, trLater } from '../../../../../shared/i18n'
import { num } from '../../../../../shared/i18n/dates'
import { closestCenter, DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { horizontalListSortingStrategy, SortableContext, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Archive, ArchiveRestore, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpDown, CalendarDays, ChartGantt, CircleDot, Columns3, Combine, Copy, Eye, EyeOff, FileDown, Folder, LayoutGrid, List, ListFilter, Pencil, Plus, Settings2, Sheet, Table2, Tag, Trash2, X, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState, type ReactElement } from 'react'
import { api, type PropertyDef, type ViewType } from '../../../lib/api'
import { cx, friendlyDate } from '../../../lib/format'
import { trRich } from '../../../lib/rich'
import { slide } from '../../../lib/motion'
import { useSmartFolders } from '../../../lib/queries'
import { runCommand } from '../../../lib/shortcuts'
import { toast, toastError } from '../../../lib/toast'
import { Button, Chip, Glide, IconButton, Input, Menu, Popover, prompt, Select, Switch, type MenuItem } from '../../../ui'
import { checkTable } from '../../privacy'
import { maskSheet } from '../../../../../shared/office/sheet'
import { saveSheet } from '../../../lib/save-sheet'
import { change, countLabel, trash } from '../actions'
import { valueMenu } from '../menu'
import { csvOf, viewCells, viewRows } from '../model/csv'
import type { Field } from '../model/fields'
import { isComplete, OPS, RANGES, withSorts, type Condition, type DateUnit, type Op, type SortRule } from '../model/query'
import { scopeTitle } from '../model/scope'
import { DatePicker, OptionPicker, SearchBox } from '../parts'
import { PropertyForm } from './cells'
import { useColl, VIEW_LABEL, VIEW_TYPES, viewName, type Coll, type View } from './state'
import { visibleFields, visibleKeys } from './shared'
import s from './toolbar.module.css'

export const VIEW_ICON: Record<ViewType, LucideIcon> = { list: List, table: Table2, board: Columns3, calendar: CalendarDays, gallery: LayoutGrid, timeline: ChartGantt }

/** 지금 보기의 열과 순서 그대로 저장한다. 접은 묶음도 넣고, 여러 묶음에 있는 기록은 한 번만 넣는다 */
async function saveView(c: Coll, title: string, as: 'csv' | 'xlsx'): Promise<void> {
  const rows = c.groups ? [...new Set(c.groups.flatMap((g) => g.entries))] : c.rows
  const fields = [c.map.get('title')!, ...visibleFields(c)]
  const fileName = `${title} ${viewName(c.view.name)}`
  const n = num(rows.length)
  try {
    const text = viewRows(rows, fields, c.values)
    const table = await checkTable(null, text, '내보내기')
    if (!table) return
    if (as === 'xlsx') {
      await saveSheet(maskSheet(viewCells(rows, fields, c.values, title), text, table), fileName, tr('기록 {n}개를 Excel로 내보냈습니다.', { n }))
      return
    }
    const path = await api.exporter.saveCsv(csvOf(table), fileName)
    if (path) toast(tr('기록 {n}개를 CSV로 내보냈습니다.', { n }), { label: tr('폴더 열기'), run: () => void api.app.showInFolder(path).catch(toastError) })
  } catch (e) {
    toastError(e)
  }
}

// ── 탭 ──
function ViewTab({ v, active, index, count }: { v: View; active: boolean; index: number; count: number }): ReactElement {
  const c = useColl()
  const [open, setOpen] = useState(false)
  const sort = useSortable({ id: v.id })
  const smart = useSmartFolders().data ?? []
  const Icon = VIEW_ICON[v.type]
  const name = viewName(v.name)
  // 스스로 붙은 이름을 그대로 두면 언어를 바꾸었을 때 이름도 따라 바뀐다
  const rename = (): void => void prompt({ title: tr('보기 이름'), initial: name, confirmLabel: tr('저장') }).then((n) => { if (n?.trim()) c.save({ ...v, name: n.trim() === name ? v.name : n.trim() }) })
  const items: MenuItem[] = [
    { label: tr('이름 바꾸기'), icon: Pencil, onSelect: rename },
    { label: tr('복제'), icon: Copy, onSelect: () => c.duplicate(v) },
    ...(active && v.type === 'table' ? ([['xlsx', tr('Excel로 내보내기'), Sheet], ['csv', tr('CSV로 내보내기'), FileDown]] as const).map(([as, label, icon]) => ({ label, icon, onSelect: () => void saveView(c, scopeTitle(c.scope, c.projects, smart), as) })) : []),
    { separator: true },
    { label: tr('왼쪽으로 이동'), icon: ArrowLeft, disabled: index === 0, onSelect: () => c.move(v.id, index - 1) },
    { label: tr('오른쪽으로 이동'), icon: ArrowRight, disabled: index === count - 1, onSelect: () => c.move(v.id, index + 1) },
    { separator: true },
    { label: tr('삭제'), icon: Trash2, danger: true, disabled: count === 1, onSelect: () => c.remove(v) }
  ]
  // 켜져 있는 탭을 다시 누르거나 우클릭하면 메뉴가 열린다 (Notion과 같다)
  return (
    <span className={cx(s.tabWrap, sort.isDragging && s.dragging)} ref={sort.setNodeRef} style={{ transform: CSS.Translate.toString(sort.transform), transition: sort.transition }}>
      <Menu
        open={open} onOpenChange={(o) => { if (!o) setOpen(false) }} items={items}
        trigger={
          <button
            type="button" role="tab" aria-selected={active} aria-haspopup={active ? 'menu' : undefined} className={s.tab} tabIndex={active ? 0 : -1}
            {...sort.listeners}
            onPointerDown={(e) => { sort.listeners?.['onPointerDown']?.(e); e.preventDefault() }}
            onClick={() => (active ? setOpen(true) : c.select(v.id))}
            onContextMenu={(e) => { e.preventDefault(); setOpen(true) }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                const next = c.views[(index + (e.key === 'ArrowRight' ? 1 : -1) + count) % count]!
                e.preventDefault()
                c.select(next.id)
                const tabs = e.currentTarget.closest('[role="tablist"]')
                requestAnimationFrame(() => tabs?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus())
              } else if (e.key === 'F2') rename()
              else if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true) }
            }}
          >
            <Icon size={14} />{name}
          </button>
        }
      />
    </span>
  )
}
export function ViewTabs(): ReactElement {
  const c = useColl()
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))
  const box = useRef<HTMLDivElement>(null)
  const onEnd = ({ active, over }: DragEndEvent): void => { if (over && over.id !== active.id) c.move(String(active.id), c.views.findIndex((v) => v.id === over.id)) }
  return (
    <div className={s.tabs} role="tablist" aria-label={tr('보기@@목록')} ref={box}>
      <Glide of={box} sig={c.view.id} to='[aria-selected="true"]' pseudo="::after" />
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onEnd}>
        <SortableContext items={c.views.map((v) => v.id)} strategy={horizontalListSortingStrategy}>
          {c.views.map((v, i) => <ViewTab key={v.id} v={v} index={i} count={c.views.length} active={v.id === c.view.id} />)}
        </SortableContext>
      </DndContext>
      <Menu trigger={<button type="button" className={s.tab} aria-label={tr('보기 추가')}><Plus size={14} /></button>} items={[{ heading: tr('보기 추가') }, ...VIEW_TYPES.map((t) => ({ label: tr(VIEW_LABEL[t]), icon: VIEW_ICON[t], onSelect: () => c.add(t) }))]} />
    </div>
  )
}

// ── 필터 ──
const defaultOp = (f: Field): Op => OPS[f.kind][0]!.op
/** 입력 중에는 화면만 바꾸고 잠시 뒤 저장한다 */
function DebouncedInput({ value, onCommit, label, number }: { value: string; onCommit: (v: string) => void; label: string; number?: boolean }): ReactElement {
  const [v, setV] = useState(value)
  useEffect(() => {
    if (v === value) return
    const t = setTimeout(() => onCommit(v), 250)
    return () => clearTimeout(t)
  }, [v, value, onCommit])
  return <Input value={v} aria-label={label} placeholder={tr('값')} inputMode={number ? 'decimal' : undefined} onChange={(e) => setV(e.target.value)} onBlur={() => v !== value && onCommit(v)} />
}
function ConditionValue({ f, c, set }: { f: Field; c: Condition; set: (v: Condition['value']) => void }): ReactElement | null {
  if (c.op === 'empty' || c.op === 'notEmpty') return <span />
  if (f.kind === 'bool') return <Select className={s.sel} label={tr('값')} value={String(c.value === true || c.value === 'true')} options={[{ value: 'true', label: tr('예') }, { value: 'false', label: tr('아니요') }]} onChange={(v) => set(v === 'true')} />
  if (f.kind === 'date') {
    if (c.op === 'within') return <Select className={s.sel} label={tr('기간')} value={String(c.value ?? '')} options={named(RANGES)} onChange={set} />
    const v = typeof c.value === 'string' ? c.value : ''
    return (
      <Popover className={s.panel} trigger={<button type="button" className={s.valueBtn}><span className="truncate">{v === 'today' ? tr('오늘') : v ? friendlyDate(v) : tr('날짜 선택')}</span></button>}>
        <DatePicker value={v && v !== 'today' ? v : null} onPick={(d) => d && set(d)} />
      </Popover>
    )
  }
  if (f.kind === 'select' || f.kind === 'multi') {
    const cur = Array.isArray(c.value) ? c.value : c.value ? [String(c.value)] : []
    const picked = cur.flatMap((id) => f.options.find((o) => o.id === id) ?? [])
    return (
      <Popover className={s.panel} width={248} trigger={<button type="button" className={s.valueBtn} aria-label={tr('{label} 값', { label: f.label })}>{picked.length ? picked.slice(0, 3).map((o) => <Chip key={o.id} color={o.color}>{o.label}</Chip>) : <span className={s.hint}>{tr('선택')}</span>}</button>}>
        <OptionPicker label={tr('{label} 값', { label: f.label })} options={f.options} value={cur} multi plain={f.key === 'project'} onChange={(v) => set(v)} />
      </Popover>
    )
  }
  return <DebouncedInput label={tr('{label} 값', { label: f.label })} number={f.kind === 'number'} value={String(c.value ?? '')} onCommit={(v) => set(f.kind === 'number' && v !== '' ? Number(v) : v)} />
}
function FilterPanel(): ReactElement {
  const c = useColl()
  const list = c.cfg.conditions ?? []
  const set = (next: Condition[]): void => c.update({ conditions: next.length ? next : undefined })
  const at = (i: number, p: Partial<Condition>): void => set(list.map((x, n) => (n === i ? { ...x, ...p } : x)))
  const add = (f: Field): void => set([...list, { field: f.key, op: defaultOp(f), value: f.kind === 'bool' ? true : f.kind === 'date' ? 'thisWeek' : undefined }])
  const fieldItems: MenuItem[] = c.fields.map((f) => ({ label: f.label, onSelect: () => add(f) }))
  return (
    <div className={s.panel}>
      <div className={s.panelHead}>
        {tr('필터')}
        {list.length > 1 && <Select className={s.optSel} label={tr('조건 연결')} value={c.cfg.match ?? 'and'} options={[{ value: 'and', label: tr('모두 만족') }, { value: 'or', label: tr('하나라도 만족') }]} onChange={(match) => c.update({ match })} />}
      </div>
      {list.map((x, i) => {
        const f = c.map.get(x.field)
        if (!f) return <div key={i} className={s.cond}><span className={s.hint} style={{ gridColumn: '1 / 4' }}>{tr('삭제된 속성의 조건입니다.')}</span><IconButton icon={X} size="sm" label={tr('조건 삭제')} onClick={() => set(list.filter((_, n) => n !== i))} /></div>
        return (
          <div key={i} className={s.cond}>
            <Select className={s.sel} label={tr('속성@@하나')} value={x.field} options={c.fields.map((y) => ({ value: y.key, label: y.label }))} onChange={(k) => { const g = c.map.get(k)!; at(i, { field: k, op: g.kind === f.kind ? x.op : defaultOp(g), value: g.kind === 'bool' ? true : g.kind === 'date' ? 'thisWeek' : undefined }) }} />
            <Select className={s.sel} label={tr('조건')} value={x.op} options={OPS[f.kind].map((o) => ({ value: o.op, label: o.label }))} onChange={(op) => at(i, { op, value: f.kind === 'date' ? (op === 'within' ? 'thisWeek' : x.op === 'within' ? 'today' : x.value) : x.value })} />
            <ConditionValue f={f} c={x} set={(value) => at(i, { value })} />
            <IconButton icon={X} size="sm" label={tr('조건 삭제')} onClick={() => set(list.filter((_, n) => n !== i))} />
          </div>
        )
      })}
      {!list.length && <p className={s.hint}>{tr('조건을 추가하면 맞는 기록만 보입니다.')}</p>}
      <div className={s.foot}>
        <Menu trigger={<Button size="sm" variant="ghost" icon={Plus}>{tr('조건 추가')}</Button>} items={fieldItems} />
        {!!list.length && <Button size="sm" variant="ghost" onClick={() => c.update({ conditions: undefined, match: undefined })}>{tr('모두 지우기')}</Button>}
      </div>
    </div>
  )
}

// ── 정렬 ──
export function dirLabels(f: Field): [string, string] {
  if (f.kind === 'date') return [tr('오래된 순'), tr('최신 순')]
  if (f.kind === 'number') return [tr('작은 순'), tr('큰 순')]
  if (f.key === 'priority') return [tr('낮은 순'), tr('높은 순')]
  if (f.kind === 'select' && f.key !== 'project') return [tr('앞 선택지부터'), tr('뒤 선택지부터')]
  if (f.kind === 'bool') return [tr('아니요 먼저'), tr('예 먼저')]
  return [tr('가나다 순'), tr('가나다 역순')]
}
function SortPanel(): ReactElement {
  const c = useColl()
  const list = c.sorts
  const set = (next: SortRule[]): void => { const { sorts, sort, ascending } = withSorts(c.cfg, next); c.update({ sorts, sort, ascending }) }
  const rest = c.fields.filter((f) => f.key !== 'preview' && !list.some((r) => r.field === f.key))
  const shift = (i: number, d: number): void => { const n = [...list]; const [x] = n.splice(i, 1); n.splice(i + d, 0, x!); set(n) }
  return (
    <div className={s.panel}>
      <div className={s.panelHead}>{tr('정렬')}</div>
      {list.map((r, i) => {
        const f = c.map.get(r.field)
        if (!f) return null
        const [asc, desc] = dirLabels(f)
        return (
          <div key={r.field} className={s.sort}>
            <Select className={s.sel} label={tr('정렬 속성')} value={r.field} options={[f, ...rest].map((x) => ({ value: x.key, label: x.label }))} onChange={(field) => set(list.map((x, n) => (n === i ? { ...x, field } : x)))} />
            <Select className={s.sel} label={tr('방향')} value={r.dir} options={[{ value: 'asc', label: asc }, { value: 'desc', label: desc }]} onChange={(dir) => set(list.map((x, n) => (n === i ? { ...x, dir } : x)))} />
            <IconButton icon={ArrowUp} size="sm" label={tr('먼저 적용')} disabled={i === 0} onClick={() => shift(i, -1)} />
            <IconButton icon={ArrowDown} size="sm" label={tr('나중에 적용')} disabled={i === list.length - 1} onClick={() => shift(i, 1)} />
            <IconButton icon={X} size="sm" label={tr('정렬 삭제')} disabled={!c.sortSaved} onClick={() => set(list.filter((_, n) => n !== i))} />
          </div>
        )
      })}
      <div className={s.foot}>
        <Menu trigger={<Button size="sm" variant="ghost" icon={Plus}>{tr('정렬 추가')}</Button>} items={rest.map((f) => ({ label: f.label, onSelect: () => set([...list, { field: f.key, dir: f.kind === 'date' || f.kind === 'number' || f.kind === 'bool' ? 'desc' : 'asc' }]) }))} />
        {c.sortSaved && <Button size="sm" variant="ghost" onClick={() => set([])}>{tr('기본 정렬로')}</Button>}
      </div>
      {!c.sortSaved && <p className={s.hint}>{tr('지금은 설정의 기본 정렬을 따릅니다.')}</p>}
    </div>
  )
}

// ── 보기 설정 ──
const UNITS: readonly { value: DateUnit; label: Msg }[] = [{ value: 'relative', label: trLater('오늘·어제·지난주…') }, { value: 'day', label: trLater('하루씩') }, { value: 'month', label: trLater('달마다') }]
function ViewPanel({ onNewProp }: { onNewProp: (def?: PropertyDef) => void }): ReactElement {
  const c = useColl()
  const { view, cfg } = c
  const groupable = c.fields.filter((f) => ['status', 'priority', 'project', 'tags'].includes(f.key) || (f.prop && (f.kind === 'select' || f.kind === 'multi' || f.kind === 'bool')) || (view.type !== 'board' && f.kind === 'date'))
  const dates = c.fields.filter((f) => f.kind === 'date' && f.editable)
  const shown = visibleKeys(c)
  const setShown = (keys: string[]): void => c.update({ visibleProps: keys })
  const list = [...shown.flatMap((k) => c.map.get(k) ?? []), ...c.fields.filter((f) => f.key !== 'title' && !shown.includes(f.key))]
  const shift = (k: string, d: number): void => { const n = [...shown]; const i = n.indexOf(k); n.splice(i, 1); n.splice(i + d, 0, k); setShown(n) }
  const grouped = view.type === 'list' || view.type === 'table' || view.type === 'board'
  const row = (label: string, el: ReactElement): ReactElement => <div className={s.opt}>{label}{el}</div>
  return (
    <div className={s.panel}>
      {/* biome-ignore lint/a11y/useSemanticElements: 버튼 묶음이다 */}
      <div className={s.types} role="group" aria-label={tr('보기 종류')}>
        {VIEW_TYPES.map((t) => { const Icon = VIEW_ICON[t]; return <button key={t} type="button" className={s.type} aria-pressed={view.type === t} onClick={() => c.setType(t)}><Icon size={18} />{tr(VIEW_LABEL[t])}</button> })}
      </div>
      <div className={s.sep} />
      {grouped && row(tr('묶기@@보기'), <Select className={s.optSel} label={tr('묶기@@보기')} value={c.groupField?.key ?? 'none'} options={[...(view.type === 'board' ? [] : [{ value: 'none', label: tr('묶지 않음') }]), ...groupable.map((f) => ({ value: f.key, label: f.label }))]} onChange={(v) => c.update({ groupBy: v === 'tags' ? 'tag' : v, collapsed: undefined })} />)}
      {grouped && c.groupField?.kind === 'date' && row(tr('날짜 묶음'), <Select className={s.optSel} label={tr('날짜 묶음')} value={cfg.dateUnit ?? 'relative'} options={named(UNITS)} onChange={(dateUnit) => c.update({ dateUnit })} />)}
      {view.type === 'board' && row(tr('빈 열 표시'), <Switch label={tr('빈 열 표시')} checked={cfg.showEmpty ?? (c.groupField?.key === 'status' || c.groupField?.key === 'priority' || !!c.groupField?.prop)} onChange={(showEmpty) => c.update({ showEmpty })} />)}
      {view.type === 'calendar' && row(tr('날짜 기준'), <Select className={s.optSel} label={tr('날짜 기준')} value={cfg.dateField ?? 'entryDate'} options={dates.map((f) => ({ value: f.key, label: f.label }))} onChange={(dateField) => c.update({ dateField })} />)}
      {view.type === 'timeline' && (
        <>
          {row(tr('시작'), <Select className={s.optSel} label={tr('시작 날짜')} value={cfg.startField ?? 'entryDate'} options={dates.map((f) => ({ value: f.key, label: f.label }))} onChange={(startField) => c.update({ startField })} />)}
          {row(tr('끝'), <Select className={s.optSel} label={tr('끝 날짜')} value={cfg.endField ?? ''} options={[{ value: '', label: tr('하루만') }, ...dates.map((f) => ({ value: f.key, label: f.label }))]} onChange={(v) => c.update({ endField: v || undefined })} />)}
        </>
      )}
      {c.scope !== 'archived' && !c.scope.startsWith('smart:') && row(tr('보관한 기록 포함'), <Switch label={tr('보관한 기록 포함')} checked={cfg.filter?.archived === 'include'} onChange={(on) => c.update({ filter: on ? { archived: 'include' } : undefined })} />)}
      <div className={s.sep} />
      <div className={s.panelHead}>{tr('표시할 속성')}</div>
      <div className={s.props}>
        {list.map((f) => {
          const i = shown.indexOf(f.key)
          return (
            <div key={f.key} className={s.prop}>
              <span className="truncate">{f.label}</span>
              {f.prop && <IconButton icon={Pencil} size="sm" label={tr('{label} 편집', { label: f.label })} onClick={() => onNewProp(f.prop)} />}
              {i >= 0 && <IconButton icon={ArrowUp} size="sm" label={tr('위로: {label}', { label: f.label })} disabled={i === 0} onClick={() => shift(f.key, -1)} />}
              {i >= 0 && <IconButton icon={ArrowDown} size="sm" label={tr('아래로: {label}', { label: f.label })} disabled={i === shown.length - 1} onClick={() => shift(f.key, 1)} />}
              <IconButton icon={i >= 0 ? Eye : EyeOff} size="sm" label={i >= 0 ? tr('{label} 숨기기', { label: f.label }) : tr('{label} 표시', { label: f.label })} onClick={() => setShown(i >= 0 ? shown.filter((k) => k !== f.key) : [...shown, f.key])} />
            </div>
          )
        })}
      </div>
      <Button size="sm" variant="ghost" icon={Plus} onClick={() => onNewProp()} style={{ justifySelf: 'start' }}>{tr('속성 추가')}</Button>
    </div>
  )
}

export function Toolbar(): ReactElement {
  const c = useColl()
  const [viewOpen, setViewOpen] = useState(false)
  const [prop, setProp] = useState<{ def?: PropertyDef } | null>(null)
  const filters = (c.cfg.conditions ?? []).filter(isComplete).length
  return (
    <div className={s.bar}>
      <ViewTabs />
      <div className={s.tools}>
        <SearchBox value={c.query} onChange={c.setQuery} label={tr('이 보기에서 찾기')} />
        <Popover align="end" width={460} trigger={<Button size="sm" variant="ghost" icon={ListFilter} className={s.tool} data-on={filters > 0} aria-label={filters ? tr('필터 {n}개', { n: filters }) : tr('필터')}><span>{tr('필터')}</span>{filters || ''}</Button>}><FilterPanel /></Popover>
        <Popover align="end" width={400} trigger={<Button size="sm" variant="ghost" icon={ArrowUpDown} className={s.tool} data-on={c.sortSaved} aria-label={tr('정렬')}><span>{tr('정렬')}</span>{c.sortSaved && c.sorts.length > 1 ? c.sorts.length : ''}</Button>}><SortPanel /></Popover>
        <Popover align="end" width={296} open={viewOpen} onOpenChange={(o) => { setViewOpen(o); if (!o) setProp(null) }} trigger={<Button size="sm" variant="ghost" icon={Settings2} className={s.tool} aria-label={tr('보기 설정')}><span>{tr('보기@@목록')}</span></Button>}>
          {prop ? (
            <>
              <Button size="sm" variant="ghost" icon={ArrowLeft} onClick={() => setProp(null)}>{prop.def ? tr('속성 편집') : tr('새 속성')}</Button>
              <PropertyForm def={prop.def} projectId={c.projectId} onDone={(d) => { if (d && !prop.def && c.cfg.visibleProps) c.update({ visibleProps: [...c.cfg.visibleProps, `prop:${d.id}`] }); setProp(null) }} />
            </>
          ) : <ViewPanel onNewProp={(def) => setProp({ def })} />}
        </Popover>
      </div>
    </div>
  )
}

// ── 일괄 작업 ──
const lift = slide('0 8px')
export function BulkBar(): ReactElement | null {
  const c = useColl()
  if (!c.selected.size) return null
  const targets = [...c.selected].flatMap((id) => c.byId.get(id) ?? [])
  const arch = targets.every((e) => e.isArchived)
  const menu = (key: string, icon: LucideIcon): ReactElement => {
    const f = c.map.get(key)!
    return <Menu side="top" align="center" trigger={<Button size="sm" variant="ghost" icon={icon} aria-label={f.label}><span>{f.label}</span></Button>} items={() => valueMenu(targets, f, c.values)} />
  }
  return (
    <div ref={lift} className={s.bulk} data-lift={c.view.type === 'table'} role="toolbar" aria-label={tr('선택한 기록 작업')}>
      <strong>{trRich('{n}개<s> 선택</s>', { n: targets.length, s: (x) => <span>{x}</span> })}</strong>
      {menu('status', CircleDot)}
      {menu('project', Folder)}
      {menu('tags', Tag)}
      {targets.length > 1 && <Button size="sm" variant="ghost" icon={Combine} aria-label={tr('하나로 합치기')} onClick={() => runCommand('merge_entries', targets.map((e) => e.id).join(','))}><span>{tr('합치기')}</span></Button>}
      <Button size="sm" variant="ghost" icon={arch ? ArchiveRestore : Archive} aria-label={arch ? tr('보관 해제') : tr('보관')} onClick={() => void change(targets, () => ({ patch: { isArchived: !arch } }), { message: arch ? tr('{countLabel}을 보관함에서 꺼냈습니다.', { countLabel: countLabel(targets) }) : tr('{countLabel}을 보관했습니다.', { countLabel: countLabel(targets) }) })}><span>{arch ? tr('보관 해제') : tr('보관')}</span></Button>
      <Button size="sm" variant="ghost" icon={Trash2} aria-label={tr('휴지통으로 이동')} onClick={() => void trash(targets)}><span>{tr('휴지통')}</span></Button>
      <IconButton size="sm" icon={X} label={tr('선택 해제')} onClick={() => c.setSelected(new Set())} />
    </div>
  )
}
