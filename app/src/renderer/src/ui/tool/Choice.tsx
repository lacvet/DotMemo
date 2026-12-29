/** 여럿 가운데 하나 고르기. 묶음을 나눌 수 있고, 훑는 동안 미리 보여 줄 수 있다. 키보드는 radix-ui가 맡는다 */
import { Check, ChevronDown, ChevronUp, type LucideIcon } from 'lucide-react'
import { Select as RSelect } from 'radix-ui'
import type { ReactElement } from 'react'
import { cx } from '../../lib/format'
import { overlay } from '../../lib/motion'
import ui from '../ui.module.css'
import s from './choice.module.css'

export interface ChoiceOption<V extends string = string> {
  value: V
  label: string
  icon?: LucideIcon
  /** 오른쪽에 옅게 적는 말 */
  hint?: string
  disabled?: boolean
}
export interface ChoiceGroup<V extends string = string> { group: string; options: readonly ChoiceOption<V>[] }
export interface ChoiceProps<V extends string> {
  /** 화면 낭독기가 읽는 이름 */
  label: string
  value: V
  options: readonly (ChoiceOption<V> | ChoiceGroup<V>)[]
  onChange: (v: V) => void
  /** 훑고 있는 것. 닫히면 null이 온다. 섞기나 글꼴을 고르기 전에 그림에 비춰 볼 때 쓴다 */
  onPeek?: (v: V | null) => void
  size?: 'sm' | 'md'
  disabled?: boolean
  className?: string
}
const isGroup = <V extends string>(o: ChoiceOption<V> | ChoiceGroup<V>): o is ChoiceGroup<V> => 'group' in o

export function Choice<V extends string>({ label, value, options, onChange, onPeek, size = 'md', disabled, className }: ChoiceProps<V>): ReactElement {
  const now = options.flatMap((o) => (isGroup(o) ? o.options : [o])).find((o) => o.value === value)
  const row = (o: ChoiceOption<V>): ReactElement => (
    <RSelect.Item key={o.value} value={o.value} disabled={o.disabled} className={cx(ui.item, s.item)} onFocus={() => onPeek?.(o.value)}>
      {o.icon && <o.icon size={15} />}
      <span className={ui.itemLabel}><RSelect.ItemText>{o.label}</RSelect.ItemText></span>
      {o.hint && <span className={s.hint}>{o.hint}</span>}
      <RSelect.ItemIndicator className={s.check}><Check size={14} /></RSelect.ItemIndicator>
    </RSelect.Item>
  )
  return (
    <RSelect.Root value={value} disabled={disabled} onValueChange={(v) => onChange(v as V)} onOpenChange={(open) => { if (!open) onPeek?.(null) }}>
      <RSelect.Trigger className={cx(s.trigger, className)} data-size={size} aria-label={label}>
        {now?.icon && <now.icon size={15} />}
        <span className="truncate"><RSelect.Value>{now?.label ?? value}</RSelect.Value></span>
        <ChevronDown size={14} />
      </RSelect.Trigger>
      <RSelect.Portal>
        <RSelect.Content ref={overlay} position="popper" sideOffset={4} collisionPadding={8} className={cx(ui.pop, s.pop)}>
          <RSelect.ScrollUpButton className={s.more}><ChevronUp size={14} /></RSelect.ScrollUpButton>
          <RSelect.Viewport>
            {options.map((o) => (isGroup(o)
              ? <RSelect.Group key={o.group}><RSelect.Label className={ui.menuLabel}>{o.group}</RSelect.Label>{o.options.map(row)}</RSelect.Group>
              : row(o)))}
          </RSelect.Viewport>
          <RSelect.ScrollDownButton className={s.more}><ChevronDown size={14} /></RSelect.ScrollDownButton>
        </RSelect.Content>
      </RSelect.Portal>
    </RSelect.Root>
  )
}
