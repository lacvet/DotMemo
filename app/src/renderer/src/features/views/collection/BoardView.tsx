import { DndContext, DragOverlay, MeasuringStrategy, PointerSensor, pointerWithin, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent, type DragStartEvent } from '@dnd-kit/core'
import { useVirtualizer } from '@tanstack/react-virtual'
import { josa } from 'es-hangul'
import { Plus } from 'lucide-react'
import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactElement } from 'react'
import { showTitle } from '../../../../../shared/day-title'
import type { EntrySummary, PropertyValues } from '../../../lib/api'
import { Button, Dot, Flip, IconButton, useDropped } from '../../../ui'
import { change, countLabel } from '../actions'
import { MoreButton } from '../menu'
import { changeFor, type Field } from '../model/fields'
import { groupValue, moveChange, type Group } from '../model/query'
import { previewOf, QuickAdd } from '../parts'
import { CardFields } from './CardFields'
import { useRowActions, visibleFields } from './shared'
import { useColl } from './state'
import s from './views.module.css'
import { tr } from '../../../../../shared/i18n'

type Project = { name: string; color: string }
function CardBody({ entry: e, props, fields, project }: { entry: EntrySummary; props?: PropertyValues; fields: Field[]; project?: Project }): ReactElement {
  const shown = fields.filter((f) => f.key !== 'preview')
  return (
    <>
      <span className={s.cardTitle}>{e.icon && `${e.icon} `}{e.title ? showTitle(e.title) : <span className={s.count}>{tr('제목 없음')}</span>}</span>
      {fields.length > shown.length && e.preview && <span className={s.cardText}>{previewOf(e)}</span>}
      <CardFields entry={e} props={props} fields={shown} project={project} wrap />
    </>
  )
}
interface CardProps {
  entry: EntrySummary
  props?: PropertyValues
  fields: Field[]
  project?: Project
  column: string
  on: boolean
  tab: boolean
  onClick: (id: string, e: MouseEvent) => void
  onKey: (id: string, column: string, e: KeyboardEvent) => void
}
const Card = memo(function Card({ entry: e, props, fields, project, column, on, tab, onClick, onKey }: CardProps): ReactElement {
  const d = useDraggable({ id: `${column}\n${e.id}`, data: { id: e.id, column } })
  return (
    // biome-ignore lint/a11y/useSemanticElements: 안에 메뉴 버튼이 있어 button으로 만들 수 없다
    <div ref={d.setNodeRef} className={s.card} role="button" tabIndex={tab ? 0 : -1} data-entry-id={e.id} data-column={column} data-on={on} data-ghost={d.isDragging} aria-label={showTitle(e.title)} onPointerDown={d.listeners?.['onPointerDown'] as never} onClick={(x) => onClick(e.id, x)} onKeyDown={(x) => x.target === x.currentTarget && onKey(e.id, column, x)}>
      <CardBody entry={e} props={props} fields={fields} project={project} />
      <MoreButton className={`${s.more} ${s.cardMore}`} />
    </div>
  )
})

function Column({ g, fields, dragging, focusId, ...h }: { g: Group; fields: Field[]; dragging: boolean; focusId: React.RefObject<string | null>; onClick: CardProps['onClick']; onKey: CardProps['onKey'] }): ReactElement {
  const c = useColl()
  const f = c.groupField!
  const value = groupValue(f, g.key)
  const drop = useDroppable({ id: g.key, disabled: value === undefined || !f.editable })
  const box = useRef<HTMLDivElement>(null)
  const [adding, setAdding] = useState(false)
  const v = useVirtualizer({ count: g.entries.length, getScrollElement: () => box.current, estimateSize: () => 92, overscan: 6, getItemKey: (i) => g.entries[i]!.id })
  useEffect(() => {
    const id = focusId.current
    const i = id ? g.entries.findIndex((e) => e.id === id) : -1
    if (i < 0) return
    const el = box.current?.querySelector<HTMLElement>(`[data-entry-id="${id}"]`)
    if (el) { el.focus(); focusId.current = null } else v.scrollToIndex(i)
  })
  const add = (title: string): void => void c.create([changeFor(f, value!)], title, false)
  return (
    <section className={s.col} style={{ '--c': g.color } as CSSProperties} ref={drop.setNodeRef} data-over={dragging && drop.isOver} data-group={g.key} aria-label={tr('{label} {n}개', { label: g.label, n: g.entries.length })}>
      <header className={s.colHead}>
        <span className={s.colName}>{g.color && <Dot color={g.color} />}<span className="truncate">{g.label}</span></span>
        <span className={s.count}>{g.entries.length}</span>
        <span style={{ flex: 1 }} />
        {value !== undefined && <IconButton icon={Plus} size="sm" label={tr('{label}에 새 기록', { label: g.label })} onClick={() => setAdding(true)} />}
      </header>
      {adding && <div className={s.colFoot}><QuickAdd onAdd={add} onClose={() => setAdding(false)} /></div>}
      <div className={s.colBody} ref={box}>
        <div className={s.canvas} style={{ height: v.getTotalSize() }}>
          {v.getVirtualItems().map((r) => {
            const e = g.entries[r.index]!
            return (
              <div key={r.key} data-index={r.index} data-flip={f.kind === 'multi' ? `${g.key}:${e.id}` : e.id} ref={v.measureElement} className={`${s.abs} ${s.cardGap}`} style={{ transform: `translateY(${r.start}px)` }}>
                <Card entry={e} props={c.values[e.id]} fields={fields} project={c.projects.get(e.projectId ?? '')} column={g.key} on={c.selected.has(e.id)} tab={r.index === 0} {...h} />
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

/** 끌어서 값 변경. 키보드: 화살표 = 카드 이동, Alt+←/→ = 옆 열로 옮기기. 우클릭 메뉴로도 바꿀 수 있다 */
export function BoardView(): ReactElement {
  const c = useColl()
  const f = c.groupField!
  const groups = c.groups ?? []
  const visible = visibleFields(c)
  // biome-ignore lint/correctness/useExhaustiveDependencies: visible은 렌더마다 새 배열이라 키로 비교한다
  const fields = useMemo(() => visible.filter((x) => x.key !== f.key), [visible.map((x) => x.key).join(), f.key, c.map])
  const order = useMemo(() => groups.flatMap((g) => g.entries.map((e) => e.id)), [groups])
  const act = useRowActions(c, order)
  const [drag, setDrag] = useState<string | null>(null)
  const focusId = useRef<string | null>(null)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))
  const move = (id: string, from: string, to: string): void => {
    const targets = c.targetsOf(id) ?? []
    const label = groups.find((g) => g.key === to)?.label ?? ''
    void change(targets, (e) => moveChange(e, f, c.values, from, to), { message: tr('{targets}을 ‘{label}’{으로} 옮겼습니다.', { targets: countLabel(targets), label, 으로: josa.pick(label, '으로/로') }), values: c.values })
  }
  const live = useRef({ groups, act, move })
  live.current = { groups, act, move }
  const onKey = useCallback((id: string, column: string, e: KeyboardEvent): void => {
    const { groups, act, move } = live.current
    const gi = groups.findIndex((g) => g.key === column)
    const i = groups[gi]?.entries.findIndex((x) => x.id === id) ?? -1
    const side = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (side && e.altKey) {
      e.preventDefault()
      e.stopPropagation()
      const to = groups[gi + side]
      if (to) { focusId.current = id; move(id, column, to.key) }
      return
    }
    let next: EntrySummary | undefined
    if (side) for (let n = gi + side; groups[n] && !next; n += side) next = groups[n]!.entries[Math.min(i, groups[n]!.entries.length - 1)]
    else if (e.key === 'ArrowDown') next = groups[gi]?.entries[i + 1]
    else if (e.key === 'ArrowUp') next = groups[gi]?.entries[i - 1]
    else { act.onKey(id, e); return }
    e.preventDefault()
    if (!next) return
    const el = document.querySelector<HTMLElement>(`[data-entry-id="${next.id}"][data-column]`)
    if (el) el.focus()
    else { focusId.current = next.id; setDrag((x) => x) }
  }, [])
  const onStart = ({ active }: DragStartEvent): void => setDrag(active.data.current?.['id'] as string)
  const board = useRef<HTMLDivElement>(null)
  const dropped = useDropped((id, column) => board.current?.querySelector(`[data-entry-id="${CSS.escape(id)}"][data-column="${CSS.escape(column)}"]`)?.closest('[data-flip]'))
  const onEnd = ({ active, over }: DragEndEvent): void => {
    setDrag(null)
    const d = active.data.current as { id: string; column: string }
    dropped(d.id, String(over?.id ?? d.column), active.rect.current.translated)
    if (over && over.id !== d.column) move(d.id, d.column, String(over.id))
  }
  const lifted = drag ? c.byId.get(drag) : undefined
  return (
    <DndContext sensors={sensors} collisionDetection={pointerWithin} autoScroll={{ threshold: { x: 0.08, y: 0.12 } }} measuring={{ droppable: { strategy: MeasuringStrategy.WhileDragging } }} onDragStart={onStart} onDragEnd={onEnd} onDragCancel={() => setDrag(null)}>
      <div ref={board} className={s.board} data-picking={c.selected.size > 0} data-testid="board-scroller">
        <Flip of={board} sig={groups} />
        {groups.map((g) => <Column key={g.key} g={g} fields={fields} dragging={!!drag} focusId={focusId} onClick={act.onClick} onKey={onKey} />)}
        {!groups.length && <Button variant="ghost" icon={Plus} onClick={() => void c.create()}>{tr('새 기록')}</Button>}
      </div>
      <DragOverlay dropAnimation={null}>{lifted && <div className={s.card} data-lift><CardBody entry={lifted} props={c.values[lifted.id]} fields={fields} project={c.projects.get(lifted.projectId ?? '')} />{c.selected.has(lifted.id) && c.selected.size > 1 && <span className={s.count}>{tr('{n}개 함께 옮기기', { n: c.selected.size })}</span>}</div>}</DragOverlay>
    </DndContext>
  )
}
