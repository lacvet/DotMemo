/** 편집기의 옆 판과, 판 안에서 접히는 묶음 */
import { ChevronRight, type LucideIcon } from 'lucide-react'
import { Collapsible } from 'radix-ui'
import { useId, type ReactElement, type ReactNode } from 'react'
import { cx } from '../../lib/format'
import { byHand } from '../../lib/motion'
import s from './panel.module.css'

interface Opening {
  /** 주면 열린 것을 바깥에서 정한다 */
  open?: boolean
  defaultOpen?: boolean
  onOpen?: (open: boolean) => void
}
export interface PanelProps extends Opening {
  title: string
  icon?: LucideIcon
  /** 제목 줄 오른쪽의 단추들 */
  actions?: ReactNode
  /** 제목을 눌러 접을 수 있다 */
  foldable?: boolean
  /** 아래에 붙어 있는 줄. 내용이 길어도 밀려나지 않는다 */
  foot?: ReactNode
  /** 내용의 여백을 없앤다(목록) */
  flush?: boolean
  className?: string
  children: ReactNode
}
/** 떠 있는 판. 내용이 길면 안에서 구른다 */
export function Panel({ foot, className, ...p }: PanelProps): ReactElement {
  return <Shell {...p} className={cx(s.panel, className)} foot={foot && <div className={s.foot}>{foot}</div>} />
}
/** 판 안의 묶음: ‘자리와 크기’, ‘색’. 사이에 줄이 그어진다 */
export function Fold({ className, foldable = true, ...p }: Omit<PanelProps, 'icon' | 'foot'>): ReactElement {
  return <Shell {...p} foldable={foldable} className={cx(s.fold, className)} />
}
function Shell({ title, icon: Icon, actions, foldable, open, defaultOpen = true, onOpen, foot, flush, className, children }: PanelProps): ReactElement {
  const id = useId()
  const name = <>{Icon && <Icon size={15} />}<span className="truncate">{title}</span></>
  const body = <div className={s.body} data-flush={flush}>{children}</div>
  if (!foldable) {
    return (
      <section className={className} aria-labelledby={id}>
        <header className={s.head}><h3 id={id}>{name}</h3>{actions}</header>
        {body}
        {foot}
      </section>
    )
  }
  return (
    <Collapsible.Root asChild open={open} defaultOpen={defaultOpen} onOpenChange={onOpen}>
      <section className={className} aria-labelledby={id}>
        <header className={s.head}>
          <h3 id={id}><Collapsible.Trigger className={s.toggle}><ChevronRight size={14} />{name}</Collapsible.Trigger></h3>
          {actions}
        </header>
        <Collapsible.Content ref={(el) => { if (el) el.dataset['hand'] = String(byHand()) }} className={s.content}>{body}{foot}</Collapsible.Content>
      </section>
    </Collapsible.Root>
  )
}
