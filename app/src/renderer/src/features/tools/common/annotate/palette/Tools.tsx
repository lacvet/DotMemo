/** 그림 옆의 세로 도구 막대. 좁으면 묶음마다 하나만 보이고, 길게 누르거나 화살표로 펼친다 */
import { type KeyboardEvent, type PointerEvent, type ReactElement, useRef, useState } from 'react'
import { Menu, Tooltip } from '../../../../../ui'
import type { Size, Tool } from '../model'
import { type Editor, isKind } from '../useEditor'
import { KINDS } from '../kinds'
import { GROUPS, ITEMS, type Press, type ToolItem } from './table'
import s from './palette.module.css'
import { named, tr } from '../../../../../../../shared/i18n'

export interface ToolsProps {
  ed: Editor
  compact: boolean
  onPress(id: Press): void
}
const HOLD = 400
const DOT: Record<Size, number> = { 0: 5, 1: 7, 2: 10 }

export function Tools({ ed, compact, onPress }: ToolsProps): ReactElement {
  const bar = useRef<HTMLDivElement>(null)
  /** 좁을 때 묶음마다 보일 것. 마지막에 쓴 것이 남는다 */
  const [front, setFront] = useState<Record<string, Press>>({})
  const isOn = (x: ToolItem): boolean => (x.id === 'ruler' ? !!ed.ruler : x.id === ed.tool)
  const press = (group: string, id: Press): void => {
    setFront({ ...front, [group]: id })
    onPress(id)
  }
  const frontOf = (group: string, items: readonly ToolItem[]): ToolItem =>
    items.find((x) => x.id === ed.tool) ?? items.find((x) => x.id === front[group]) ?? items[0]!
  // 막대에는 Tab으로 한 번만 서고, 안에서는 화살표로 다닌다
  const stop = ITEMS.find((x) => x.id === ed.tool)!.id
  const onKey = (e: KeyboardEvent): void => {
    const by = { ArrowDown: 1, ArrowUp: -1, ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!by || (compact && (e.key === 'ArrowRight' || e.key === 'ArrowLeft'))) return
    const all = [...bar.current!.querySelectorAll<HTMLButtonElement>('button[data-tool]')]
    e.preventDefault()
    e.stopPropagation()
    all[(all.indexOf(document.activeElement as HTMLButtonElement) + by + all.length) % all.length]?.focus()
  }
  return (
    <div ref={bar} className={s.tools} data-compact={compact} role="toolbar" aria-label={tr('주석 도구')} aria-orientation="vertical" onKeyDown={onKey}>
      {GROUPS.map(({ label, items }) => {
        const shown = compact ? [frontOf(tr(label), items)] : items
        return (
          <fieldset key={tr(label)} className={s.group} aria-label={tr(label)}>
            {shown.map((x) => {
              const button = <ToolButton key={x.id} item={x} on={isOn(x)} brush={brushOf(ed, x.id)} stop={stop === x.id} onPress={() => press(tr(label), x.id)} />
              return compact && items.length > 1
                ? <Fold key={tr(label)} label={tr(label)} items={items} isOn={isOn} onPick={(id) => press(tr(label), id)}>{button}</Fold>
                : button
            })}
          </fieldset>
        )
      })}
    </div>
  )
}
const brushOf = (ed: Editor, id: Press): { ink: string; size: Size } | null =>
  id !== 'ruler' && id !== 'picture' && isKind(id as Tool) && KINDS[id as 'pen'].inked ? ed.brushes[id as 'pen'] : null

interface ToolButtonProps {
  item: ToolItem
  on: boolean
  brush: { ink: string; size: Size } | null
  stop: boolean
  onPress(): void
}
function ToolButton({ item: { id, label, key, icon: Icon }, on, brush, stop, onPress }: ToolButtonProps): ReactElement {
  return (
    <Tooltip label={tr(label)} shortcut={key} side="right">
      <button
        type="button" className={s.tool} data-tool={id} aria-label={tr(label)} aria-pressed={on} aria-keyshortcuts={key} tabIndex={stop ? 0 : -1}
        onClick={onPress}
      >
        <Icon size={18} aria-hidden />
        {brush && <i className={s.dot} style={{ background: brush.ink, width: DOT[brush.size], height: DOT[brush.size] }} />}
      </button>
    </Tooltip>
  )
}

interface FoldProps {
  label: string
  items: readonly ToolItem[]
  isOn(x: ToolItem): boolean
  onPick(id: Press): void
  children: ReactElement
}
/** 묶음의 나머지를 펼친다. 단추를 길게 누르거나, 옆의 화살표를 누르거나, 오른쪽 화살표 키를 누른다 */
function Fold({ label, items, isOn, onPick, children }: FoldProps): ReactElement {
  const [open, setOpen] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const held = useRef(false)
  const wait = (e: PointerEvent): void => {
    if (e.button !== 0) return
    held.current = false
    timer.current = setTimeout(() => {
      held.current = true
      setOpen(true)
    }, HOLD)
  }
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: 안의 단추를 길게 누르는 것과 오른쪽 화살표를 듣는다
    <span
      className={s.fold} onPointerDown={wait} onPointerUp={() => clearTimeout(timer.current)} onPointerLeave={() => clearTimeout(timer.current)}
      // 길게 눌러 펼쳤으면 손을 뗄 때의 누름은 버린다
      onClickCapture={(e) => { if (held.current) { e.stopPropagation(); e.preventDefault(); held.current = false } }}
      onKeyDown={(e) => { if (e.key === 'ArrowRight' && !open) { e.preventDefault(); setOpen(true) } }}
    >
      {children}
      <Menu
        side="right" open={open} onOpenChange={setOpen}
        trigger={<button type="button" className={s.more} tabIndex={-1} aria-label={tr('{label} 더 보기', { label })} />}
        items={named(items.map((x) => ({ label: x.label, icon: x.icon, shortcut: x.key, checked: isOn(x), onSelect: () => onPick(x.id) })))}
      />
    </span>
  )
}
