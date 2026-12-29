/** 여러 날 일정: 우클릭 메뉴, 주 보기의 띠, 고른 날의 줄, 고치는 창의 자리 */
import { CalendarRange, FilePlus2, Pencil, Trash2 } from 'lucide-react'
import type { CSSProperties, ReactElement } from 'react'
import { listed, tr } from '../../../../shared/i18n'
import type { Span } from '../../../../shared/span'
import { dropSpan, editSpan, spanWhen, useSpanEdit } from '../../lib/day-spans'
import { localDate } from '../../lib/format'
import { Later } from '../../lib/later'
import type { MenuItem } from '../../ui'
import { createEntry } from './actions'
import { itemMenu } from './item-menu'
import type { Placed } from './model/lanes'
import s from './span.module.css'

/** date: 우클릭한 날 */
export const spanItems = (span: Span, date: string): MenuItem[] => [
  { label: tr('일정 고치기…'), icon: Pencil, onSelect: () => editSpan(span) },
  { label: tr('이 이름으로 새 기록'), icon: FilePlus2, onSelect: () => void createEntry({ title: span.title, entryDate: date }) },
  { separator: true },
  { label: tr('일정 지우기'), icon: Trash2, danger: true, onSelect: () => void dropSpan(span) }
]
const said = (x: Span): string => listed([tr('일정: {title}', { title: x.title }), spanWhen(x), ...(x.memo ? [x.memo] : [])])
/** 주 보기의 '종일' 칸 하나에 놓는 띠. 이름은 이어진 칸 위로 길게 적는다 */
export function SpanBars({ date, list, names, top }: {
  date: string; list: readonly Placed[]; /** 이름을 적을 띠와 이어진 칸의 수 */ names: (span: Span) => number | undefined; /** 연차가 쓴 줄의 수 */ top: number
}): ReactElement | null {
  if (!list.length) return null
  let row = top
  return (
    <div className={s.bars}>
      {list.map(({ span: x, lane }) => {
        const skip = lane - row
        const run = names(x)
        row = lane + 1
        return (
          <button
            key={x.id} type="button" className={s.bar} data-prev={x.from < date} data-next={date < x.to} data-past={x.to < localDate()} aria-label={said(x)} title={said(x)}
            style={{ '--c': x.color, '--skip': skip, '--run': run } as CSSProperties} onClick={() => editSpan(x)} {...itemMenu(() => spanItems(x, date))}
          >
            {run && <><CalendarRange size={12} /><span className="truncate">{x.title}</span></>}
          </button>
        )
      })}
    </div>
  )
}
/** 고른 날의 자세한 내용에 보이는 줄 */
export function SpanRow({ span: x, date }: { span: Span; date: string }): ReactElement {
  return (
    <button type="button" className={s.row} style={{ '--c': x.color } as CSSProperties} aria-label={said(x)} onClick={() => editSpan(x)} {...itemMenu(() => spanItems(x, date))}>
      <i aria-hidden /><span><strong className="truncate">{x.title}</strong><small>{spanWhen(x)}</small>{x.memo && <small>{x.memo}</small>}</span>
    </button>
  )
}
const dialog = { read: () => import('./SpanEdit').then((m) => m.SpanEdit) }
export function SpanHost(): ReactElement | null {
  const { edit } = useSpanEdit()
  return edit && <Later of={dialog} props={{ ...edit, onClose: () => useSpanEdit.setState({ edit: null }) }} />
}
