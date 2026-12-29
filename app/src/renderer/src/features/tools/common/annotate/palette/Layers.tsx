/** 레이어 목록. 위에 보이는 것이 목록에서도 위에 있다. 맨 아래는 늘 바탕 그림이다 */
import { closestCenter, DndContext, type DragEndEvent, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ArrowDown, ArrowUp, Copy, Eye, EyeOff, Group, Image, Lock, LockOpen, Trash2, Ungroup } from 'lucide-react'
import { type KeyboardEvent, memo, type ReactElement, useEffect, useRef, useState } from 'react'
import { IconButton, Input } from '../../../../../ui'
import { type Env, KINDS, titleOf } from '../kinds'
import { blocks, isBound } from '../list'
import { type Layer, sharing } from '../model'
import { thumb } from '../paint'
import type { Editor } from '../useEditor'
import s from './palette.module.css'
import { tr } from '../../../../../../../shared/i18n'

const [WIDE, TALL] = [40, 28]

export function Layers({ ed, source }: { ed: Editor; source: HTMLCanvasElement }): ReactElement {
  const { doc, picked, chosen } = ed
  const list = useRef<HTMLUListElement>(null)
  const [naming, setNaming] = useState<number | null>(null)
  const units = blocks(doc.layers).reverse()
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))
  const end = ({ active, over }: DragEndEvent): void => { if (over && over.id !== active.id) ed.reorder(Number(active.id), Number(over.id)) }
  const stop = picked.find((id) => doc.layers.some((l) => l.id === id)) ?? units[0]?.at(-1)?.id
  const onKey = (e: KeyboardEvent): void => {
    if ((e.target as Element).matches('input')) return
    const rows = [...list.current!.querySelectorAll<HTMLButtonElement>('button[data-row]')]
    const at = rows.indexOf((e.target as Element).closest('li')?.querySelector('button[data-row]') as HTMLButtonElement)
    if (e.key === 'F2' && picked.length === 1) setNaming(picked[0]!)
    else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !e.altKey) {
      const next = rows[at + (e.key === 'ArrowDown' ? 1 : -1)]
      next?.focus()
      if (next) ed.pick([Number(next.dataset['row'])], e.shiftKey)
    } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && picked.length) ed.move(e.key === 'ArrowUp' ? 1 : -1)
    else return
    e.preventDefault()
    e.stopPropagation()
  }
  const rename = (id: number, name: string | null): void => {
    setNaming(null)
    if (name !== null) ed.patch([id], { name: name.trim() || undefined })
  }
  const opaque = chosen.length > 0 && chosen.every((l) => KINDS[l.kind].hides)
  const nothing = !chosen.length
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: 목록 안의 단추에서 올라온 키를 한곳에서 받는다
    <section className={s.layers} aria-label={tr('레이어')} onKeyDown={onKey}>
      <h3>{tr('레이어')}</h3>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={end}>
        <SortableContext items={units.map((u) => u[0]!.id)} strategy={verticalListSortingStrategy}>
          <ul ref={list} aria-label={tr('레이어 목록')}>
            {units.map((u) => (
              <Unit key={u[0]!.id} id={u[0]!.id} bound={u.length > 1}>
                {u.toReversed().map((l) => (
                  <Row
                    key={l.id} l={l} env={ed.env} on={picked.includes(l.id)} stop={stop === l.id} naming={naming === l.id}
                    onPick={(more) => ed.pick([l.id], more)} onRename={() => setNaming(l.id)} onName={(name) => rename(l.id, name)}
                    onHide={() => ed.toggle(l.id, 'hidden')} onLock={() => ed.toggle(l.id, 'locked')}
                  />
                ))}
              </Unit>
            ))}
            <li className={s.base}><BaseThumb source={source} /><span className="truncate">{tr('바탕 그림')}</span></li>
          </ul>
        </SortableContext>
      </DndContext>
      <div className={s.layerFoot}>
        <label className={s.opacity}>
          <span>{tr('투명도')}</span>
          <input
            type="range" min={10} max={100} step={5} disabled={nothing || opaque} value={Math.round((chosen[0]?.opacity ?? 1) * 100)}
            title={opaque ? tr('가리기와 모자이크는 비치게 할 수 없습니다.') : undefined}
            onChange={(e) => ed.patch(sharing(doc, picked), fade(Number(e.target.value)))}
          />
          <output>{Math.round((chosen[0]?.opacity ?? 1) * 100)}%</output>
        </label>
        <div className={s.row}>
          <IconButton size="sm" icon={ArrowUp} label={tr('위로')} shortcut="]" disabled={nothing} onClick={() => ed.move(1)} />
          <IconButton size="sm" icon={ArrowDown} label={tr('아래로')} shortcut="[" disabled={nothing} onClick={() => ed.move(-1)} />
          <IconButton size="sm" icon={Copy} label={tr('복제')} shortcut="Ctrl+D" disabled={nothing} onClick={ed.copy} />
          {isBound(doc, picked)
            ? <IconButton size="sm" icon={Ungroup} label={tr('묶음 풀기')} shortcut="Ctrl+Shift+G" onClick={() => ed.group(false)} />
            : <IconButton size="sm" icon={Group} label={tr('묶기')} shortcut="Ctrl+G" disabled={chosen.length < 2} onClick={() => ed.group(true)} />}
          <IconButton size="sm" icon={Trash2} label={tr('레이어 지우기')} shortcut="Delete" disabled={nothing} onClick={() => ed.drop(picked)} />
        </div>
      </div>
    </section>
  )
}
const fade = (percent: number) => (l: Layer): Partial<Layer> => (KINDS[l.kind].hides ? {} : { opacity: percent === 100 ? undefined : percent / 100 })

/** 끌어 옮기는 단위. 묶은 것은 함께 움직인다 */
function Unit({ id, bound, children }: { id: number; bound: boolean; children: ReactElement[] }): ReactElement {
  const { setNodeRef, listeners, transform, transition, isDragging } = useSortable({ id })
  return (
    <li
      ref={setNodeRef} {...listeners} className={s.unit} data-bound={bound} data-dragging={isDragging}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      {bound ? <ul aria-label={tr('묶음')}>{children}</ul> : children}
    </li>
  )
}
interface RowProps {
  l: Layer
  env: Env
  on: boolean
  stop: boolean
  naming: boolean
  onPick(more: boolean): void
  onName(name: string | null): void
  onRename(): void
  onHide(): void
  onLock(): void
}
function Row({ l, env, on, stop, naming, onPick, onName, onRename, onHide, onLock }: RowProps): ReactElement {
  const title = titleOf(l)
  const fixed = !!KINDS[l.kind].hides
  const tab = stop ? 0 : -1
  return (
    <div className={s.layer} data-on={on} data-hidden={!!l.hidden}>
      {naming ? (
        <>
          <Thumb l={l} env={env} />
          <Input
            autoFocus className={s.name} aria-label={tr('레이어 이름')} defaultValue={title}
            onFocus={(e) => e.target.select()} onBlur={(e) => onName(e.target.value === title ? null : e.target.value)}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing || (e.key !== 'Enter' && e.key !== 'Escape')) return
              e.preventDefault()
              e.stopPropagation()
              onName(e.key === 'Enter' && e.currentTarget.value !== title ? e.currentTarget.value : null)
            }}
          />
        </>
      ) : (
        <button
          type="button" data-row={l.id} className={s.pick} aria-pressed={on} tabIndex={tab} title={tr('{title} (두 번 누르면 이름 바꾸기)', { title })}
          onClick={(e) => onPick(e.shiftKey || e.metaKey || e.ctrlKey)} onDoubleClick={onRename}
        >
          <Thumb l={l} env={env} />
          <span className="truncate">{title}</span>
        </button>
      )}
      <button
        type="button" className={s.mini} data-off={!l.locked} tabIndex={tab} aria-label={tr('{title} 잠그기', { title })} aria-pressed={!!l.locked}
        title={l.locked ? tr('잠금 풀기') : tr('잠그기')} onClick={onLock}
      >
        {l.locked ? <Lock size={13} /> : <LockOpen size={13} />}
      </button>
      <button
        type="button" className={s.mini} tabIndex={tab} disabled={fixed} aria-label={tr('{title} 숨기기', { title })} aria-pressed={!!l.hidden} onClick={onHide}
        title={fixed ? tr('숨기면 가린 내용이 드러납니다. 필요 없으면 지우세요.') : l.hidden ? tr('보이기') : tr('숨기기')}
      >
        {l.hidden ? <EyeOff size={14} /> : <Eye size={14} />}
      </button>
    </div>
  )
}
/** 자료가 바뀐 레이어만 다시 그린다 */
const Thumb = memo(({ l, env }: { l: Layer; env: Env }): ReactElement => {
  const el = useRef<HTMLCanvasElement>(null)
  useEffect(() => thumb(el.current!, l, env), [l, env])
  return <canvas ref={el} className={s.thumb} width={WIDE * 2} height={TALL * 2} aria-hidden />
})
function BaseThumb({ source }: { source: HTMLCanvasElement }): ReactElement {
  const el = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const [w, h] = [WIDE * 2, TALL * 2]
    const k = Math.max(w / source.width, h / source.height)
    const g = el.current!.getContext('2d')!
    g.clearRect(0, 0, w, h)
    g.imageSmoothingQuality = 'high'
    // 긴 그림은 위쪽만 보인다
    g.drawImage(source, 0, 0, w / k, h / k, 0, 0, w, h)
  }, [source])
  return source ? <canvas ref={el} className={s.thumb} width={WIDE * 2} height={TALL * 2} aria-hidden /> : <Image size={16} />
}
