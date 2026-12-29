/** 레이어 판. 위에 보이는 것이 목록에서도 위에 있다 */
import { closestCenter, DndContext, type DragEndEvent, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ArrowDown, ArrowUp, Copy, Eye, EyeOff, Lock, Merge, Plus, Trash2 } from 'lucide-react'
import { type KeyboardEvent, type ReactElement, useRef, useState } from 'react'
import { Flip, IconButton, Input } from '../../../../ui'
import { Choice, type ChoiceGroup, Panel, SliderRow, ToolBar, ToolButton } from '../../../../ui/tool'
import { KINDS } from '../../common/annotate/kinds'
import { KIND_ICON } from '../../common/annotate/palette/table'
import type { LayerState } from '../engine/state'
import { BLENDS, type Blend } from '../model'
import { layerNow, paint, usePaint } from '../store'
import s from './panels.module.css'
import { shownName } from '../marks-file'
import { Thumb } from './Thumb'
import { type Msg, tr, trLater } from '../../../../../../shared/i18n'

const labelOf = (b: Blend): string => tr(BLENDS.find((x) => x.value === b)!.label)
const group = (name: Msg, ...list: Blend[]): ChoiceGroup<Blend> => ({ group: tr(name), options: list.map((value) => ({ value, label: labelOf(value) })) })
/** 무엇이 달라지는지로 묶는다 */
const choices = (): ChoiceGroup<Blend>[] => [
  group(trLater('기본'), 'normal'), group(trLater('어두워짐'), 'multiply', 'darken'), group(trLater('밝아짐'), 'screen', 'lighten'), group(trLater('대비와 색'), 'overlay', 'difference', 'color')
]
const { layers } = paint.send

export function Layers(): ReactElement | null {
  const doc = usePaint((x) => x.doc)
  const list = useRef<HTMLUListElement>(null)
  const [naming, setNaming] = useState<number | null>(null)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))
  const active = layerNow(doc)
  if (!doc || !active) return null
  const rows = doc.layers.toReversed()
  const at = doc.layers.indexOf(active)
  // 비쳐 보이면 가린 것이 아니다
  const hiding = !!active.mark && KINDS[active.mark.kind].hides
  const end = ({ active: a, over }: DragEndEvent): void => {
    if (over && over.id !== a.id) void layers.shift(Number(a.id), doc.layers.findIndex((l) => l.id === over.id))
  }
  const onKey = (e: KeyboardEvent): void => {
    if ((e.target as Element).matches('input')) return
    const step = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0
    if (e.key === 'F2') setNaming(active.id)
    else if (step && e.altKey) void layers.shift(active.id, at + step)
    else if (step) {
      const next = doc.layers[at + step]
      if (next) void layers.pick(next.id)
      if (next) list.current!.querySelector<HTMLElement>(`[data-row="${next.id}"]`)?.focus()
    } else return
    e.preventDefault()
    e.stopPropagation()
  }
  const foot = (
    <div className={s.foot}>
      {hiding ? <p className={s.note}>{tr(KINDS[active.mark!.kind].help)}</p> : <Look key={active.id} l={active} />}
      <ToolBar label={tr('레이어 다루기')} className={s.acts}>
        <ToolButton size="sm" icon={ArrowUp} label={tr('위로')} shortcut="Alt+↑" disabled={at === doc.layers.length - 1} onClick={() => void layers.shift(active.id, at + 1)} />
        <ToolButton size="sm" icon={ArrowDown} label={tr('아래로')} shortcut="Alt+↓" disabled={at === 0} onClick={() => void layers.shift(active.id, at - 1)} />
        <ToolButton size="sm" icon={Copy} label={tr('복제')} shortcut="Ctrl+Shift+D" onClick={() => void layers.copy(active.id)} />
        <ToolButton size="sm" icon={Merge} label={tr('아래와 합치기')} shortcut="Ctrl+Shift+E" disabled={at === 0} onClick={() => void layers.mergeDown(active.id)} />
        <ToolButton size="sm" icon={Trash2} label={tr('레이어 지우기')} disabled={rows.length < 2} onClick={() => void layers.drop(active.id)} />
      </ToolBar>
    </div>
  )
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: 목록 안의 단추에서 올라온 키를 한곳에서 받는다
    <div className={s.layers} data-tour="layers" onKeyDown={onKey}>
      <Panel
        title={tr('레이어')} flush foot={foot} className={s.fill}
        actions={<IconButton size="sm" icon={Plus} label={tr('새 레이어')} shortcut="Ctrl+Shift+N" onClick={() => void layers.add()} />}
      >
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={end}>
          <SortableContext items={rows.map((l) => l.id)} strategy={verticalListSortingStrategy}>
            <ul ref={list} className={s.list} aria-label={tr('레이어 목록')}>
              <Flip of={list} sig={rows.map((l) => l.id).join()} />
              {rows.map((l) => <Row key={l.id} file={doc.file} l={l} on={l === active} naming={naming === l.id} onName={setNaming} />)}
            </ul>
          </SortableContext>
        </DndContext>
      </Panel>
    </div>
  )
}
/** 섞기와 투명도. 훑거나 끄는 동안에는 그림에 비춰 보이기만 하고, 정할 때 한 번만 적는다 */
function Look({ l }: { l: LayerState }): ReactElement {
  const now = Math.round(l.opacity * 100)
  const peek = (blend: Blend | null): void => {
    // 다른 일이 그림에 미리 보이고 있으면 건드리지 않는다
    if (!usePaint.getState().task) void layers.peek(l.id, blend && { blend })
  }
  return (
    <>
      <div className={s.blend}>
        <span>{tr('섞기')}</span>
        <Choice
          label={tr('섞기')} size="sm" value={l.blend} options={choices()} onPeek={peek}
          onChange={(blend) => void layers.patch(l.id, { blend }, tr('섞기: {labelOf}', { labelOf: labelOf(blend) }), 'blend')}
        />
      </div>
      <SliderRow
        label={tr('투명도')} min={0} max={100} unit="%" reset={100} value={now} onChange={(v) => void layers.peek(l.id, v === now ? null : { opacity: v / 100 })}
        onDone={(v) => void layers.patch(l.id, { opacity: v / 100 }, tr('투명도'), 'blend')}
      />
    </>
  )
}
interface RowProps {
  file: number
  l: LayerState
  on: boolean
  naming: boolean
  onName: (id: number | null) => void
}
function Row({ file, l, on, naming, onName }: RowProps): ReactElement {
  const { setNodeRef, listeners, transform, transition, isDragging } = useSortable({ id: l.id })
  const detail = [l.blend !== 'normal' && labelOf(l.blend), l.opacity < 1 && `${Math.round(l.opacity * 100)}%`].filter(Boolean).join(' · ')
  const Kind = l.mark && KIND_ICON[l.mark.kind]
  const rename = (name: string): void => {
    onName(null)
    if (name.trim() && name !== shownName(l.name)) void layers.patch(l.id, { name: name.trim() }, tr('이름 바꾸기'), 'layers')
  }
  return (
    <li
      ref={setNodeRef} {...listeners} data-flip={l.id} className={s.layer} data-on={on} data-hidden={l.hidden} data-dragging={isDragging}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      {naming ? (
        <Input
          autoFocus aria-label={tr('레이어 이름')} defaultValue={shownName(l.name)} onFocus={(e) => e.target.select()} onBlur={(e) => rename(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation()
            if (e.nativeEvent.isComposing) return
            if (e.key === 'Enter') e.currentTarget.blur()
            if (e.key === 'Escape') onName(null)
          }}
        />
      ) : (
        <button
          type="button" data-row={l.id} className={s.pick} aria-pressed={on} tabIndex={on ? 0 : -1} title={tr('두 번 누르면 이름을 바꿉니다')}
          onClick={() => void layers.pick(l.id)} onDoubleClick={() => onName(l.id)}
        >
          <span className={s.face}><Thumb name={`${file}/${l.id}`} />{Kind && <i><Kind size={11} /></i>}</span>
          <span><span className="truncate">{shownName(l.name)}</span>{detail && <small>{detail}</small>}</span>
        </button>
      )}
      <button
        type="button" className={s.mini} data-off={!l.locked} tabIndex={on ? 0 : -1}
        aria-label={tr('{name} 잠그기', { name: shownName(l.name) })} aria-pressed={l.locked} title={l.locked ? tr('잠금 풀기') : tr('잠그기')}
        onClick={() => void layers.patch(l.id, { locked: !l.locked }, l.locked ? tr('잠금 풀기') : tr('레이어 잠그기'), 'lock')}
      ><Lock size={13} /></button>
      <button
        type="button" className={s.mini} tabIndex={on ? 0 : -1} aria-label={tr('{name} 숨기기', { name: shownName(l.name) })} aria-pressed={l.hidden} title={l.hidden ? tr('보이기') : tr('숨기기')}
        onClick={() => void layers.patch(l.id, { hidden: !l.hidden }, l.hidden ? tr('레이어 보이기') : tr('레이어 숨기기'), l.hidden ? 'eye' : 'eye-off')}
      >{l.hidden ? <EyeOff size={15} /> : <Eye size={15} />}</button>
    </li>
  )
}
