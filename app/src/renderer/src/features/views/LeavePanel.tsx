/** 달력의 연차: 날짜의 메뉴, 주 보기의 띠, 머리글의 단추 */
import { StickyNote, Trash2, TreePalm } from 'lucide-react'
import { useState, type ReactElement } from 'react'
import { tr } from '../../../../shared/i18n'
import { type Joined, type Leave, LEAVE_DAYS, LEAVE_KINDS, leaveYear, yearOf } from '../../../../shared/leave'
import { friendlyDate, localDate } from '../../lib/format'
import { dropLeave, LEAVE_LABEL, leaveLabel, setLeave, useDayLeave } from '../../lib/day-leave'
import { Later } from '../../lib/later'
import { Button, Popover, prompt, type MenuItem } from '../../ui'
import { itemMenu } from './item-menu'
import s from './leave.module.css'

/** 날짜 하나의 연차 메뉴. 지금 넣은 것에 표시한다 */
export function leaveItems(date: string, cur: Leave | undefined): MenuItem[] {
  const when = friendlyDate(date)
  const memo = async (d: Leave): Promise<void> => {
    const text = await prompt({ title: tr('연차 메모'), initial: d.memo, placeholder: tr('예: 가족 여행'), confirmLabel: tr('저장') })
    if (text !== null) await setLeave({ ...d, memo: text.trim() }, when)
  }
  return [
    ...LEAVE_KINDS.map((kind): MenuItem => ({
      label: tr(LEAVE_LABEL[kind]), note: tr('{n}일', { n: LEAVE_DAYS[kind] }), toggle: 'radio', checked: cur?.kind === kind,
      onSelect: () => { if (cur?.kind !== kind) void setLeave({ date, kind, memo: cur?.memo ?? '' }, when) }
    })),
    ...(cur ? [
      { label: tr('연차 메모…'), icon: StickyNote, onSelect: () => void memo(cur) },
      { label: tr('연차 지우기'), icon: Trash2, danger: true, onSelect: () => void dropLeave(cur, when) }
    ] : [])
  ]
}

/** 주 보기의 '종일' 칸에 놓는 띠 */
export function LeaveBar({ leave: d, join, first }: { leave: Leave; join?: Joined; first: boolean }): ReactElement {
  return (
    <div className={s.bar} title={leaveLabel(d)} data-part={d.kind} data-prev={join?.prev} data-next={join?.next} data-quiet={join?.same && !first} data-past={d.date < localDate()} {...itemMenu(() => leaveItems(d.date, d))}>
      <TreePalm size={12} /><span className="truncate">{tr(LEAVE_LABEL[d.kind])}{d.memo && <small> {d.memo}</small>}</span>
    </div>
  )
}
const leavePanel = { read: () => import('./LeaveYear').then((m) => m.LeaveYear) }
/** 머리글의 단추. 보고 있는 날이 드는 해에 쓴 개수를 보인다 */
export function LeaveButton({ date, onDate }: { date: string; onDate: (d: string) => void }): ReactElement {
  const book = useDayLeave()
  const [open, setOpen] = useState(false)
  const { used, left } = leaveYear(book, yearOf(date, book.start), localDate())
  const said = left === null ? (used ? tr('연차 {n}일 씀', { n: used }) : tr('연차')) : tr('연차 {n}일 남음', { n: left })
  return (
    <Popover
      align="end" width={320} open={open} onOpenChange={setOpen}
      trigger={<Button variant="ghost" icon={TreePalm} className={s.open} title={tr('쓴 연차와 남은 연차')} aria-label={said}><span>{said}</span></Button>}
    >
      <Later of={leavePanel} props={{ first: yearOf(date, book.start), onDate: (d) => { onDate(d); setOpen(false) } }} />
    </Popover>
  )
}
