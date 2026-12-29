/** 기록과 알림의 한 줄 표시. 오늘 화면과 달력이 함께 쓴다 */
import { Bell, Check, RotateCcw } from 'lucide-react'
import type { CSSProperties, KeyboardEvent, ReactElement } from 'react'
import { showTitle } from '../../../../shared/day-title'
import { api, type EntrySummary, type Project, type Reminder } from '../../lib/api'
import { cx, friendlyDate, friendlyTime, localDate } from '../../lib/format'
import { runCommand } from '../../lib/shortcuts'
import { useUi } from '../../lib/store'
import { toast, toastError } from '../../lib/toast'
import { Dot, type MenuItem, PriorityChip, StatusChip } from '../../ui'
import { itemMenu, openItems } from './item-menu'
import { isMenuKey, openContextMenu } from './menu'
import { moveReminder } from './model/dates'
import { Checkbox, EntryTitle } from './parts'
import { dateMenu } from './TaskRow'
import s from './rows.module.css'
import { tr } from '../../../../shared/i18n'

export const onRowKey = (e: KeyboardEvent<HTMLElement>): void => {
  if (isMenuKey(e)) { e.preventDefault(); openContextMenu(e.currentTarget) }
}
export function EntryRow({ entry: e, project, meta }: { entry: EntrySummary; project?: Project; meta?: string }): ReactElement {
  const open = useUi((x) => x.openEntry)
  return (
    <button type="button" className={s.row} style={{ '--tint': project?.color } as CSSProperties} data-entry-id={e.id} onKeyDown={onRowKey} onClick={(x) => open(e.id, x.metaKey || x.ctrlKey ? { newTab: true, background: true } : undefined)}>
      <span className={s.grow}><EntryTitle entry={e} /></span>
      <span className={s.end}>
        {e.taskTotal > 0 && <span>{e.taskDone}/{e.taskTotal}</span>}
        {e.status !== 'Active' && <StatusChip status={e.status} />}
        {(e.priority === 'High' || e.priority === 'Critical') && <PriorityChip priority={e.priority} />}
        {project && <span className={s.proj}><Dot color={project.color} /><span className="truncate">{project.name}</span></span>}
        {meta && <span>{meta}</span>}
      </span>
    </button>
  )
}
export async function finishReminder(r: Reminder): Promise<void> {
  try {
    await api.reminders.update(r.id, { isDone: true })
    toast(tr('알림을 완료했습니다.'), { label: tr('실행 취소'), run: () => void api.reminders.update(r.id, { isDone: false }).catch(toastError) })
  } catch (e) {
    toastError(e)
  }
}
export const manageReminders = (): void => { if (!runCommand('reminders')) useUi.getState().showDialog('reminders') }
export async function moveReminderTo(r: Reminder, date: string): Promise<void> {
  try {
    await api.reminders.update(r.id, { remindAt: moveReminder(r.remindAt, date) })
    toast(tr('알림을 {date}로 옮겼습니다.', { date: friendlyDate(date) }), { label: tr('실행 취소'), run: () => void api.reminders.update(r.id, { remindAt: r.remindAt }).catch(toastError) })
  } catch (e) {
    toastError(e)
  }
}
const reopen = (r: Reminder): void => void api.reminders.update(r.id, { isDone: false }).catch(toastError)
export const reminderItems = (r: Reminder): MenuItem[] => [
  { label: r.isDone ? tr('완료 취소') : tr('완료'), icon: r.isDone ? RotateCcw : Check, onSelect: () => (r.isDone ? reopen(r) : void finishReminder(r)) },
  { separator: true },
  ...dateMenu((d) => moveReminderTo(r, d), localDate(new Date(r.remindAt))),
  { separator: true },
  ...(r.entryId ? openItems(r.entryId) : []),
  { label: tr('알림 관리'), icon: Bell, onSelect: manageReminders }
]
export function ReminderRow({ reminder: r }: { reminder: Reminder }): ReactElement {
  const open = useUi((x) => x.openEntry)
  const late = !r.isDone && r.remindAt < new Date().toISOString()
  const body = <><span className={cx('truncate', r.isDone && s.done)}>{r.title}</span></>
  return (
    <div className={s.row} {...itemMenu(() => reminderItems(r))}>
      <Checkbox checked={r.isDone} aria-label={tr('알림 {title} 완료', { title: r.title })} onChange={() => (r.isDone ? void api.reminders.update(r.id, { isDone: false }).catch(toastError) : void finishReminder(r))} />
      {r.entryId ? <button type="button" className={s.link} title={tr('‘{entryTitle}’ 열기', { entryTitle: showTitle(r.entryTitle) })} onClick={() => open(r.entryId!)}>{body}</button> : <span className={s.link}>{body}</span>}
      <span className={s.end}><span className={cx(late && s.late)}>{friendlyTime(r.remindAt)}</span></span>
    </div>
  )
}
