/** 고른 것으로 할 일. 자리는 바뀌지 않고, 못 하는 것은 흐리게 둔다 */
import { Copy, Ellipsis, ListTodo, type LucideIcon, NotebookPen, Pencil, Pin, PinOff, RemoveFormatting, TextQuote, Trash2 } from 'lucide-react'
import type { ComponentProps, KeyboardEvent, ReactElement } from 'react'
import { tr } from '../../../../../../shared/i18n'
import type { ClipRow } from '../../../../../../shared/tools/clips'
import { cx } from '../../../../lib/format'
import { formatShortcut } from '../../../../lib/shortcuts'
import { Menu } from '../../../../ui'
import s from './list.module.css'
import { can } from './model'

interface ItemProps extends ComponentProps<'button'> { icon: LucideIcon; label: string; shortcut?: string; off: boolean; main?: boolean; hint?: boolean }
function Item({ icon: Icon, label, shortcut, off, main, hint, onClick, ...p }: ItemProps): ReactElement {
  return (
    <button
      {...p} type="button" className={cx(s.item, main && s.main)} aria-disabled={off || undefined} onClick={off ? undefined : onClick}
      title={shortcut ? `${label} (${formatShortcut(shortcut)})` : label}
    >
      <Icon size={19} strokeWidth={1.75} aria-hidden />
      <span>{label}</span>
      {main && !hint && <kbd aria-hidden>↵</kbd>}
      {hint && shortcut && !main && <kbd aria-hidden className={s.key}>{shortcut === 'Ctrl+Enter' ? '↵' : shortcut.slice(-1)}</kbd>}
    </button>
  )
}

const arrows = (e: KeyboardEvent<HTMLDivElement>): void => {
  const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
  if (!by) return
  e.preventDefault()
  const all = [...e.currentTarget.querySelectorAll<HTMLElement>('button')]
  all[(all.indexOf(e.target as HTMLElement) + by + all.length) % all.length]?.focus()
}

interface Props {
  row: ClipRow | undefined
  picked: number
  hints: boolean
  back: () => HTMLElement | null
  onCopy: (plain: boolean) => void
  onPin: () => void
  onName: () => void
  onDelete: () => void
  onSheet: (name: 'record' | 'task' | 'snip') => void
}
export function Bar({ row, picked, hints, back, onCopy, onPin, onName, onDelete, onSheet }: Props): ReactElement {
  const hidden = !picked && row?.kind === 'hidden'
  const none = !picked && !row
  const may = can(row, picked)
  const words = row?.kind === 'text' || row?.kind === 'link'
  const pinned = !picked && !!row?.pinned
  return (
    <div className={s.bar} role="toolbar" aria-label={tr('고른 것으로 할 일')} onKeyDown={arrows}>
      <Item icon={Copy} label={tr('복사')} shortcut="Enter" hint={hints} off={none || hidden} main onClick={() => onCopy(false)} />
      <Item
        icon={RemoveFormatting} label={tr('글만')} shortcut="Ctrl+Enter" hint={hints} off={none || hidden || (!picked && !!row?.picture)}
        onClick={() => onCopy(true)}
      />
      <i aria-hidden />
      <Item icon={NotebookPen} label={tr('기록으로@@붙이기')} shortcut="Ctrl+N" hint={hints} off={!may.record} onClick={() => onSheet('record')} />
      <Item icon={ListTodo} label={tr('할 일로@@클립보드')} shortcut="Ctrl+T" hint={hints} off={!may.task} onClick={() => onSheet('task')} />
      <i aria-hidden />
      <Item icon={pinned ? PinOff : Pin} label={pinned ? tr('고정 해제@@클립보드') : tr('고정@@하기')} shortcut="Ctrl+P" hint={hints} off={!may.pin} onClick={onPin} />
      <Menu
        side="top" align="end" backTo={back}
        trigger={<Item icon={Ellipsis} label={tr('더 보기')} off={!may.more} />}
        items={() => [
          ...(row?.pinned ? [{ label: tr('이름 붙이기…'), icon: Pencil, onSelect: onName }] : []),
          ...(words ? [{ label: tr('스니펫으로 저장…'), icon: TextQuote, onSelect: () => onSheet('snip') }] : []),
          { label: tr('지우기'), icon: Trash2, danger: true, onSelect: onDelete }
        ]}
      />
    </div>
  )
}
