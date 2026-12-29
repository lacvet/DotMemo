/** 공통 UI 부품. 기능 모듈은 네이티브 alert/confirm/select 대신 이 부품만 사용한다. */
import { tr } from '../../../shared/i18n'
import { X, Check, ChevronDown, ChevronRight, type LucideIcon } from 'lucide-react'
import { ContextMenu as RCtx, Dialog as RDialog, DropdownMenu as RMenu, Popover as RPop, Switch as RSwitch, Tooltip as RTip } from 'radix-ui'
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type InputHTMLAttributes, type ReactElement, type ReactNode, type Ref, type RefObject, type TextareaHTMLAttributes, type FocusEvent } from 'react'
import { create } from 'zustand'
import { PRIORITY_LABEL, STATUS_LABEL, type EntryPriority, type EntryStatus, type Tag } from '../../../shared/types'
import { cx } from '../lib/format'
import { byHand, instant, overlay } from '../lib/motion'
import { formatShortcut } from '../lib/shortcuts'
import { useToasts } from '../lib/toast'
import { Gem } from './Gem'
import { Flip, Glide } from './motion'
import s from './ui.module.css'

export { Checkbox } from './Checkbox'
export { Gem } from './Gem'
export { Ring } from './Ring'
export { Flip, Glide, Rolling, useDropped, useEnter, useTurn } from './motion'

// ── 버튼 ──
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'primary' | 'ghost' | 'danger'
  size?: 'sm' | 'md'
  icon?: LucideIcon
  ref?: Ref<HTMLButtonElement>
}
export function Button({ variant = 'default', size = 'md', icon: Icon, className, children, type = 'button', ...p }: ButtonProps): ReactElement {
  return (
    <button type={type} className={cx(s.btn, s[variant], size === 'sm' && s.sm, className)} {...p}>
      {Icon && <Icon size={size === 'sm' ? 14 : 16} />}
      {children}
    </button>
  )
}
export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icon: LucideIcon
  /** 툴팁이자 접근성 이름 */
  label: string
  shortcut?: string
  active?: boolean
  size?: 'sm' | 'md'
  ref?: Ref<HTMLButtonElement>
}
export function IconButton({ icon: Icon, label, shortcut, active, size = 'md', className, ...p }: IconButtonProps): ReactElement {
  return (
    <Tooltip label={label} shortcut={shortcut}>
      <button type="button" aria-label={label} aria-pressed={active} data-active={active} className={cx(s.icon, size === 'sm' && s.sm, className)} {...p}>
        <Icon size={size === 'sm' ? 14 : 16} />
      </button>
    </Tooltip>
  )
}

// ── 입력 ──
export function Input({ className, ...p }: InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> }): ReactElement {
  return <input className={cx(s.input, className)} spellCheck={false} {...p} />
}
export function Textarea({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement> & { ref?: Ref<HTMLTextAreaElement> }): ReactElement {
  return <textarea className={cx(s.input, className)} spellCheck={false} {...p} />
}
export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }): ReactElement {
  return (
    <label className={s.field}>
      <span className={s.label}>{label}</span>
      {children}
      {hint && <span className={s.hint}>{hint}</span>}
    </label>
  )
}
export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }): ReactElement {
  return (
    <RSwitch.Root className={s.switch} checked={checked} onCheckedChange={onChange} aria-label={label} disabled={disabled}>
      <RSwitch.Thumb className={s.thumb} />
    </RSwitch.Root>
  )
}
export interface Option<V extends string = string> {
  value: V
  label: string
  icon?: LucideIcon
  emoji?: string
  color?: string
  branch?: Branch
}
export function Select<V extends string>({ value, options, onChange, label, className }: { value: V; options: readonly Option<V>[]; onChange: (v: V) => void; label: string; className?: string }): ReactElement {
  const cur = options.find((o) => o.value === value)
  return (
    <Menu
      trigger={
        <button type="button" className={cx(s.select, className)} aria-label={label}>
          <span className="truncate">{cur?.label ?? value}</span>
          <ChevronDown size={14} />
        </button>
      }
      items={options.map(({ value: v, ...look }) => ({ ...look, checked: v === value, onSelect: () => onChange(v) }))}
    />
  )
}

// ── 메뉴 ──
/** 상위와 하위가 있는 줄의 자리 */
export interface Branch {
  /** 칸마다 세로선이 아래 줄로 이어지는지. 길이가 깊이다 */
  lines: readonly boolean[]
  /** 하위가 있는 줄 */
  parent: boolean
}
export type MenuItem =
  | { separator: true }
  | { heading: string }
  | {
      label: string
      icon?: LucideIcon
      /** 아이콘 대신 앞에 둘 그림 */
      picture?: ReactNode
      emoji?: string
      color?: string
      /** 상위와 하위가 있는 목록. 깊이만큼 들여 쓰고 가지 선을 긋는다 */
      branch?: Branch
      shortcut?: string
      /** 줄 끝에 옅게 적는 말 */
      note?: string
      /** 마우스를 올리면 보이는 말. 고를 수 없는 까닭 */
      title?: string
      danger?: boolean
      disabled?: boolean
      checked?: boolean
      /** 켜고 끄거나 하나를 고르는 줄. 화면 낭독기에 켜졌는지도 알린다 */
      toggle?: 'checkbox' | 'radio'
      onSelect?: () => void
      children?: MenuItem[]
    }
type MenuKit = typeof RMenu | typeof RCtx
function renderItems(K: MenuKit, items: MenuItem[]): ReactNode {
  // RMenu와 RCtx는 같은 모양의 하위 부품을 갖는다
  const M = K as typeof RMenu
  return items.map((it, i) => {
    if ('separator' in it) return <M.Separator key={i} className={s.sep} />
    if ('heading' in it) return <M.Label key={i} className={s.menuLabel}>{it.heading}</M.Label>
    const Icon = it.icon
    const body = (
      <>
        {!!it.branch?.lines.length && <span className={s.branch} aria-hidden>{it.branch.lines.map((on, k) => <i key={k} data-on={on} />)}</span>}
        {it.picture}{Icon ? <Icon size={15} /> : it.emoji ? <span className={s.emoji} aria-hidden>{it.emoji}</span> : it.color ? <Dot color={it.color} /> : null}
        <span className={cx(s.itemLabel, 'truncate')}>{it.label}</span>
        {it.shortcut && <span className={s.kbd}>{formatShortcut(it.shortcut)}</span>}
        {it.note && <small className={s.itemNote}>{it.note}</small>}
        {it.checked && <Check size={14} />}
      </>
    )
    if (it.children)
      return (
        <M.Sub key={i}>
          <M.SubTrigger className={s.item} disabled={it.disabled}>{body}<ChevronRight size={14} /></M.SubTrigger>
          <M.Portal><M.SubContent className={s.pop} sideOffset={4} collisionPadding={8}>{renderItems(K, it.children)}</M.SubContent></M.Portal>
        </M.Sub>
      )
    const mark = it.toggle && { role: `menuitem${it.toggle}`, 'aria-checked': !!it.checked }
    const tree = it.branch && { 'data-depth': it.branch.lines.length, 'data-parent': it.branch.parent, 'data-on': !!it.checked }
    return (
      <M.Item key={i} className={s.item} title={it.title} data-danger={it.danger} disabled={it.disabled} onSelect={() => it.onSelect?.()} {...mark} {...tree}>{body}</M.Item>
    )
  })
}
/** 메뉴가 열려 있을 때만 그려지므로 items 함수도 그때만 계산된다 */
const Items = ({ kit, items }: { kit: MenuKit; items: MenuItem[] | (() => MenuItem[]) }): ReactNode => renderItems(kit, typeof items === 'function' ? items() : items)
interface MenuProps {
  trigger: ReactElement
  items: MenuItem[] | (() => MenuItem[])
  align?: 'start' | 'center' | 'end'
  side?: 'top' | 'bottom' | 'left' | 'right'
  open?: boolean
  onOpenChange?: (o: boolean) => void
  /** 닫은 뒤 초점을 둘 곳. 없으면 여는 단추 */
  backTo?: () => HTMLElement | null
}
/**
 * 메뉴 항목이 창을 열어 그 입력란에 초점이 갔으면 닫히는 메뉴가 초점을 가져가지 않는다.
 * 가져가면 창이 되찾으면서 입력란의 글을 모두 골라, 그사이 친 글이 다음 글자에 지워진다
 */
function menuClosed(e: Event, backTo?: () => HTMLElement | null): void {
  const typing = document.activeElement?.matches('input, textarea') && document.activeElement.closest('[role="dialog"]')
  if (!typing && !backTo) return
  e.preventDefault()
  if (!typing) backTo?.()?.focus()
}
export function Menu({ trigger, items, align = 'start', side, open, onOpenChange, backTo }: MenuProps): ReactElement {
  return (
    <RMenu.Root open={open} onOpenChange={onOpenChange}>
      <RMenu.Trigger asChild>{trigger}</RMenu.Trigger>
      <RMenu.Portal>
        <RMenu.Content ref={overlay} className={s.pop} align={align} side={side} sideOffset={4} collisionPadding={8} onCloseAutoFocus={(e) => menuClosed(e, backTo)}><Items kit={RMenu} items={items} /></RMenu.Content>
      </RMenu.Portal>
    </RMenu.Root>
  )
}
/** 우클릭 메뉴. children은 ref를 받을 수 있는 단일 요소 */
export function ContextMenu({ children, items }: { children: ReactElement; items: MenuItem[] | (() => MenuItem[]) }): ReactElement {
  return (
    <RCtx.Root>
      <RCtx.Trigger asChild>{children}</RCtx.Trigger>
      <RCtx.Portal>
        <RCtx.Content ref={overlay} className={s.pop} collisionPadding={8} onCloseAutoFocus={menuClosed}><Items kit={RCtx} items={items} /></RCtx.Content>
      </RCtx.Portal>
    </RCtx.Root>
  )
}
export function Popover({ trigger, children, align = 'start', side, open, onOpenChange, className, width }: { trigger: ReactElement; children: ReactNode; align?: 'start' | 'center' | 'end'; side?: 'top' | 'bottom' | 'left' | 'right'; open?: boolean; onOpenChange?: (o: boolean) => void; className?: string; width?: number }): ReactElement {
  return (
    <RPop.Root open={open} onOpenChange={onOpenChange}>
      <RPop.Trigger asChild>{trigger}</RPop.Trigger>
      <RPop.Portal>
        <RPop.Content ref={overlay} className={cx(s.pop, className)} align={align} side={side} sideOffset={4} collisionPadding={8} style={width ? { width, maxWidth: width } : undefined}>{children}</RPop.Content>
      </RPop.Portal>
    </RPop.Root>
  )
}
export function Tooltip({ label, shortcut, children, side = 'bottom' }: { label: string; shortcut?: string; children: ReactElement; side?: 'top' | 'bottom' | 'left' | 'right' }): ReactElement {
  return (
    <RTip.Root>
      <RTip.Trigger asChild>{children}</RTip.Trigger>
      <RTip.Portal>
        <RTip.Content ref={instant} className={s.tooltip} side={side} sideOffset={6} collisionPadding={8}>
          {label}
          {shortcut && <span className={s.kbd}>{formatShortcut(shortcut)}</span>}
        </RTip.Content>
      </RTip.Portal>
    </RTip.Root>
  )
}
export const TooltipProvider = RTip.Provider

// ── 대화상자 ──
/**
 * 대화상자 위에 뜬 토스트('실행 취소' 등)를 눌러도 대화상자를 닫지 않는다.
 * Radix는 클릭이 끝난 뒤 이 처리기를 부르므로 토스트가 이미 DOM에서 빠져 있을 수 있다. 그래서 표시는 컨테이너가 아니라 각 토스트에 둔다.
 */
const keepOpenOnToast = (e: CustomEvent<{ originalEvent: Event }>): void => {
  if ((e.detail.originalEvent.target as Element | null)?.closest('[data-toast]')) e.preventDefault()
}
/** 메뉴 밖에서 마지막으로 초점이 있던 곳. 메뉴에서 연 창은 메뉴 항목이 곧 사라지므로 메뉴를 연 자리로 돌아간다 */
let outside: Element | null = null
if (typeof document !== 'undefined') {
  document.addEventListener('focusin', (e) => { if (e.target instanceof Element && !e.target.closest('[role="menu"]')) outside = e.target }, true)
}
function lineage(): Element[] {
  const at = document.activeElement
  const line: Element[] = []
  for (let e = !at || at === document.body || at.closest('[role="menu"]') ? outside : at; e && e !== document.body; e = e.parentElement) line.push(e)
  return line
}
function stillThere(line: readonly Element[]): HTMLElement | null {
  const near = line.find((e) => e.isConnected)
  if (!(near instanceof HTMLElement)) return null
  return near === line[0] ? near : (near.querySelector<HTMLElement>('[tabindex="0"], button:not(:disabled), input:not(:disabled)') ?? near)
}
export function Dialog({ title, onClose, children, footer, width = 480, top, bare, className, backTo, first }: {
   title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; width?: number; /** 팔레트처럼 위쪽에 배치 */ top?: boolean; /** 제목 줄과 여백 없이 내용만 */ bare?: boolean; className?: string
  /** 닫은 뒤 초점을 둘 곳. 없으면 열기 전에 있던 자리로 돌아간다 */
  backTo?: () => HTMLElement | null | undefined
  /** 열 때 초점을 둘 곳. 다른 대화상자 위에 열면 autoFocus는 바깥 대화상자가 도로 가져간다 */
  first?: RefObject<HTMLElement | null>
}): ReactElement {
  // 연 자리와 그 윗자리들. 그사이 연 단추가 사라지면 남아 있는 가장 가까운 곳 안으로 돌아간다
  const [from] = useState(lineage)
  const quit = useRef(false)
  // 여는 단추를 Radix에 등록하지 않으므로 Esc로 그만두면 직접 돌려준다. 고르거나 저장해서 닫힌 것은 그 일이 초점을 정한다.
  // 마우스로 닫았을 때도 돌려주지 않는다. 아이콘 단추가 초점을 받으면 누르지 않은 말풍선이 뜬다
  const giveBack = (e: Event): void => {
    e.preventDefault()
    if (!quit.current || byHand()) return
    const to = backTo?.() ?? stillThere(from)
    // 창 위의 창을 닫으면 아래 창이 먼저 초점을 제 틀로 가져간다
    const at = document.activeElement
    if (to?.isConnected && (at === document.body || at?.contains(to))) to.focus({ preventScroll: true })
  }
  const change = (open: boolean): void => {
    if (open) return
    quit.current = true
    onClose()
  }
  return (
    <RDialog.Root open onOpenChange={change}>
      <RDialog.Portal>
        <RDialog.Overlay ref={top ? undefined : overlay} className={s.overlay} data-top={top} />
        <RDialog.Content ref={top ? undefined : overlay} onCloseAutoFocus={giveBack} onOpenAutoFocus={first && ((e) => { e.preventDefault(); first.current?.focus() })} className={cx(s.dialog, className)} data-top={top} style={{ '--w': `${width}px` } as CSSProperties} aria-describedby={undefined} onInteractOutside={keepOpenOnToast}>
          {bare ? (
            <>
              <RDialog.Title hidden>{title}</RDialog.Title>
              {children}
            </>
          ) : (
            <>
              <header className={s.dialogHead}>
                <RDialog.Title>{title}</RDialog.Title>
                <RDialog.Close asChild><button type="button" className={s.icon} aria-label={tr('닫기')}><X size={16} /></button></RDialog.Close>
              </header>
              <div className={s.dialogBody}>{children}</div>
              {footer && <footer className={s.dialogFoot}>{footer}</footer>}
            </>
          )}
        </RDialog.Content>
      </RDialog.Portal>
    </RDialog.Root>
  )
}
interface AskRequest {
  id: number; kind: 'confirm' | 'prompt'; title: string; message?: string; confirmLabel?: string; cancelLabel?: string; danger?: boolean
  initial?: string; placeholder?: string; password?: boolean; resolve: (v: string | null) => void
}
/** 묻는 창은 쌓인다. 창이 떠 있는데 또 물으면 그 위에 새 창이 뜨고, 앞의 물음은 그대로 기다린다 */
const useAsk = create<{ asking: readonly AskRequest[] }>()(() => ({ asking: [] }))
let asked = 0
const ask = (req: Omit<AskRequest, 'id'>): void => useAsk.setState((x) => ({ asking: [...x.asking, { ...req, id: ++asked }] }))
/**
 * 확인 대화상자. 되돌릴 수 없는 작업에만 쓰고, 되돌릴 수 있으면 토스트의 '실행 취소'를 쓴다.
 * danger: 지우거나 버리는 일. 초점을 [취소]에 두어 Enter 한 번이나 누르고 있는 Enter로 지워지지 않는다
 */
export const confirm = (o: { title: string; message?: string; confirmLabel?: string; cancelLabel?: string; danger?: boolean }): Promise<boolean> =>
  new Promise((r) => ask({ kind: 'confirm', ...o, resolve: (v) => r(v !== null) }))
export const prompt = (o: { title: string; message?: string; confirmLabel?: string; initial?: string; placeholder?: string; password?: boolean }): Promise<string | null> =>
  new Promise((r) => ask({ kind: 'prompt', ...o, resolve: r }))
/** 누른 채라 되풀이되는 Enter는 단추를 누르지 않는다. 창을 연 Enter가 그대로 대답하거나 여닫기를 되풀이한다 */
const once = (e: { key: string; repeat: boolean; preventDefault: () => void }): void => {
  if (e.repeat && e.key === 'Enter') e.preventDefault()
}
export function AskHost(): ReactElement {
  const asking = useAsk((x) => x.asking)
  return <>{asking.map((req) => <Ask key={req.id} req={req} />)}</>
}
function Ask({ req }: { req: AskRequest }): ReactElement {
  const [value, setValue] = useState(req.initial ?? '')
  const input = useRef<HTMLInputElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  const ok = useRef<HTMLButtonElement>(null)
  // 적힌 글은 처음 초점이 올 때 바로 고른다. 화면을 그릴 차례로 미루면 그사이 친 글까지 골라져 다음 글자에 지워진다
  const picked = useRef(false)
  const pick = (e: FocusEvent<HTMLInputElement>): void => {
    if (!picked.current) e.target.select()
    picked.current = true
  }
  const done = (v: string | null): void => {
    useAsk.setState((x) => ({ asking: x.asking.filter((other) => other !== req) }))
    req.resolve(v)
  }
  return (
    <Dialog
      title={req.title}
      width={400}
      first={req.kind === 'confirm' ? (req.danger ? cancel : ok) : input}
      onClose={() => done(null)}
      footer={
        <>
          <RDialog.Close asChild><Button ref={cancel} onKeyDown={once}>{req.cancelLabel ?? tr('취소')}</Button></RDialog.Close>
          <Button ref={ok} form={`ask-form-${req.id}`} onKeyDown={once} type="submit" variant={req.danger ? 'danger' : 'primary'} disabled={req.kind === 'prompt' && !value.trim()}>{req.confirmLabel ?? tr('확인')}</Button>
        </>
      }
    >
      <form id={`ask-form-${req.id}`} onSubmit={(e) => { e.preventDefault(); done(req.kind === 'prompt' ? value : 'ok') }}>
        {req.message && <p className={s.desc}>{req.message}</p>}
        {req.kind === 'prompt' && <Input ref={input} autoFocus onFocus={pick} type={req.password ? 'password' : 'text'} value={value} placeholder={req.placeholder} onChange={(e) => setValue(e.target.value)} aria-label={req.title} style={{ marginTop: req.message ? 12 : 0 }} />}
      </form>
    </Dialog>
  )
}

// ── 표시 ──
export function Segmented<V extends string>({ value, options, onChange, label }: { value: V; options: readonly { value: V; label: string; icon?: LucideIcon }[]; onChange: (v: V) => void; label: string }): ReactElement {
  const box = useRef<HTMLDivElement>(null)
  return (
    <div
      ref={box}
      className={s.seg}
      role="radiogroup"
      aria-label={label}
      onKeyDown={(e) => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
        if (!d) return
        e.preventDefault()
        // 고른 값은 저장한 뒤에야 바뀌기도 한다. 초점은 기다리지 않고 옮기고, 이어 누르면 초점에서 센다
        const all = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')]
        const i = (all.indexOf(e.target as HTMLElement) + d + options.length) % options.length
        all[i]!.focus()
        onChange(options[i]!.value)
      }}
    >
      {options.map((o) => (
        // biome-ignore lint/a11y/useSemanticElements: 화살표 키로 옮기는 분할 단추
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} tabIndex={o.value === value ? 0 : -1} onClick={() => onChange(o.value)}>{o.icon && <o.icon size={14} aria-hidden />}{o.label}</button>
      ))}
      <Glide of={box} sig={value} to='[aria-checked="true"]' />
    </div>
  )
}
export function Kbd({ children }: { children: string }): ReactElement {
  return <kbd className={s.kbd}>{formatShortcut(children)}</kbd>
}
export function Chip({ color, children, className }: { color?: string; children: ReactNode; className?: string }): ReactElement {
  return <span className={cx(s.chip, className)} style={color ? ({ '--c': color } as CSSProperties) : undefined}>{children}</span>
}
export function Dot({ color }: { color: string }): ReactElement {
  return <span className={s.dot} style={{ '--c': color } as CSSProperties} />
}
export const STATUS_COLOR: Record<EntryStatus, string> = { Active: 'var(--info)', Waiting: 'var(--warning)', Done: 'var(--success)', Hold: 'var(--text-2)' }
export const PRIORITY_COLOR: Record<EntryPriority, string> = { Low: 'var(--text-2)', Normal: 'var(--info)', High: 'var(--warning)', Critical: 'var(--danger)' }
/** 상태를 색이 아니라 모양으로도 알아보게 하는 마름모. 대기는 빈 것, 진행은 반만, 완료는 가득, 보류는 가로줄. 기본값인 진행에는 색을 쓰지 않는다 */
export function StatusMark({ status }: { status: EntryStatus }): ReactElement {
  return (
    <svg width={12} height={12} viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" style={{ color: status === 'Active' ? 'var(--text-muted)' : `color-mix(in srgb, ${STATUS_COLOR[status]} 80%, var(--text))`, flex: 'none' }} aria-hidden>
      <path d="M6 1 11 6 6 11 1 6Z" fill={status === 'Done' ? 'currentColor' : 'none'} />
      {status === 'Active' && <path d="M6 1V11L1 6Z" fill="currentColor" stroke="none" />}
      {status === 'Hold' && <path d="M3.5 6h5" />}
    </svg>
  )
}
export const StatusChip = ({ status }: { status: EntryStatus }): ReactElement => <span className={s.status}><StatusMark status={status} />{tr(STATUS_LABEL[status])}</span>
export const PriorityChip = ({ priority }: { priority: EntryPriority }): ReactElement => <Chip color={PRIORITY_COLOR[priority]}>{tr(PRIORITY_LABEL[priority])}</Chip>
export const TagChip = ({ tag }: { tag: Pick<Tag, 'name' | 'color'> }): ReactElement => <Chip color={tag.color}>{tag.name}</Chip>
export function EmptyState({ icon, title, bad, children }: { icon?: LucideIcon; title: string; bad?: boolean; children?: ReactNode }): ReactElement {
  return (
    <div className={s.empty}>
      {icon && <Gem icon={icon} tone={bad ? 'bad' : undefined} />}
      <strong>{title}</strong>
      {children}
    </div>
  )
}
export function Toasts(): ReactElement {
  const { items, dismiss } = useToasts()
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // 대화상자가 포커스를 가두어도 키보드로 되돌릴 수 있게, 글을 쓰는 중이 아닐 때 ⌘/Ctrl+Z가 마지막 '실행 취소'를 누른다
    const onKey = (e: KeyboardEvent): void => {
      const last = items.findLast((t) => t.action?.label === tr('실행 취소'))
      if (!last || e.defaultPrevented || e.code !== 'KeyZ' || e.shiftKey || e.altKey || !(e.metaKey || e.ctrlKey)) return
      if ((e.target as Element | null)?.closest?.('input, textarea, [contenteditable="true"]')) return
      e.preventDefault()
      last.action!.run()
      dismiss(last.id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [items, dismiss])
  return (
    <div ref={box} className={s.toasts} role="status" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={s.toast} data-kind={t.kind} data-toast data-flip={t.id}>
          <span>{t.message}</span>
          {t.action && <Button size="sm" variant="ghost" onClick={() => { t.action!.run(); dismiss(t.id) }}>{t.action.label}</Button>}
          <button type="button" className={cx(s.icon, s.sm)} aria-label={tr('닫기')} onClick={() => dismiss(t.id)}><X size={14} /></button>
        </div>
      ))}
      <Flip always of={box} sig={items.map((t) => t.id).join()} />
    </div>
  )
}
