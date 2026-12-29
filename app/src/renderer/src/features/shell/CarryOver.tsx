/** 지난 기록에서 못 끝낸 할 일을 골라 오늘 일지로 옮긴다. 자동으로 옮기지 않는다 */
import { ListTodo, X } from 'lucide-react'
import { useState, type ReactElement } from 'react'
import { api, type Entry, type OpenTask } from '../../lib/api'
import { friendlyDate, localDate } from '../../lib/format'
import { useCarryList, useSettings } from '../../lib/queries'
import { useUi } from '../../lib/store'
import { toast, toastError } from '../../lib/toast'
import { Button, Dialog, IconButton } from '../../ui'
import { flushWindows, titleOf } from './actions'
import s from './carry.module.css'
import { listed, tr } from '../../../../shared/i18n'

/** 이 컴퓨터에서 안내를 닫은 날짜 */
const DISMISSED = 'snotion:carry-dismissed'

export function CarryOver({ entry, readOnly }: { entry: Entry; readOnly: boolean }): ReactElement | null {
  const today = localDate()
  const reading = useUi((x) => x.readingMode)
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(DISMISSED))
  const show = entry.entryDate === today && !readOnly && !reading && dismissed !== today
  const { data } = useCarryList(today, show)
  const count = show && data?.todayId === entry.id ? data.tasks.length : 0
  if (!count) return null
  return (
    <div className={s.notice} role="status">
      <ListTodo size={16} />
      <span>{tr('지난 기록에 못 끝낸 할 일이 {count}개 있습니다.', { count })}</span>
      <Button size="sm" variant="ghost" onClick={() => useUi.getState().showDialog('carry')}>{tr('골라서 가져오기')}</Button>
      <IconButton icon={X} size="sm" label={tr('오늘은 그만 보기')} onClick={() => { localStorage.setItem(DISMISSED, today); setDismissed(today) }} />
    </div>
  )
}
/** 어느 화면에서나 부를 수 있는 명령 */
export async function openCarryOver(): Promise<void> {
  await flushWindows()
  if ((await api.tasks.carryList()).tasks.length) useUi.getState().showDialog('carry')
  else toast(tr('최근 2주 기록에 못 끝낸 할 일이 없습니다.'))
}

/** 지난 회의에서 새 회의(to)로 옮길 할 일 */
export interface MeetingCarry { to: string; tasks: OpenTask[] }
const keyOf = (t: OpenTask): string => `${t.entryId}:${t.line}:${t.text}`
export function CarryDialog({ arg, onClose }: { arg?: MeetingCarry; onClose: () => void }): ReactElement | null {
  const [today] = useState(localDate)
  const { data } = useCarryList(today, !arg)
  const tasks = arg?.tasks ?? data?.tasks
  const remove = useSettings()['v5_carry_over'] === 'remove'
  const [off, setOff] = useState<ReadonlySet<string>>(new Set())
  const [busy, setBusy] = useState(false)
  if (!tasks) return null
  const picked = tasks.filter((t) => !off.has(keyOf(t)))
  const all = picked.length === tasks.length
  const toggle = (t: OpenTask): void => setOff((x) => { const next = new Set(x); if (!next.delete(keyOf(t))) next.add(keyOf(t)); return next })
  const submit = async (): Promise<void> => {
    if (!picked.length || busy) return
    setBusy(true)
    try {
      await carry(picked, arg?.to)
      onClose()
    } catch (e) {
      setBusy(false)
      toastError(e)
    }
  }
  return (
    <Dialog
      title={arg ? tr('지난 회의에서 못 끝낸 할 일') : tr('못 끝낸 할 일 가져오기')}
      width={520}
      onClose={onClose}
      footer={
        <>
          <span className={s.hint}>{remove ? arg ? tr('지난 회의에서는 지웁니다.') : tr('지난 기록에서는 지웁니다.') : arg ? tr('지난 회의에는 새 회의 링크를 남깁니다.') : tr('지난 기록에는 오늘 일지 링크를 남깁니다.')}</span>
          <Button onClick={onClose}>{arg ? tr('가져오지 않기') : tr('취소')}</Button>
          <Button type="submit" form="carry-form" variant="primary" disabled={!picked.length || busy}>{tr('{n}개 가져오기', { n: picked.length })}</Button>
        </>
      }
    >
      <form id="carry-form" onSubmit={(e) => { e.preventDefault(); void submit() }}>
        <label className={s.item} data-all>
          <input autoFocus ref={(el) => { if (el) el.indeterminate = !all && picked.length > 0 }} type="checkbox" className={s.check} checked={all} onChange={() => setOff(all ? new Set(tasks.map(keyOf)) : new Set())} />
          <span>{tr('모두 선택')}</span>
        </label>
        {[...Map.groupBy(tasks, (t) => t.entryId)].map(([id, list]) => (
          <fieldset key={id} className={s.group}>
            <legend><span className="truncate">{titleOf(list[0]!.entryTitle)}</span><time>{friendlyDate(list[0]!.entryDate)}</time></legend>
            {list.map((t) => (
              <label key={keyOf(t)} className={s.item}>
                <input type="checkbox" className={s.check} checked={!off.has(keyOf(t))} onChange={() => toggle(t)} />
                <span>{t.text}</span>
                {t.dueDate && <time data-late={t.dueDate < today || undefined}>{tr('{friendlyDate}까지', { friendlyDate: friendlyDate(t.dueDate) })}</time>}
              </label>
            ))}
          </fieldset>
        ))}
      </form>
    </Dialog>
  )
}

/** 편집 중인 본문을 먼저 저장한 뒤 옮긴다 */
async function carry(tasks: OpenTask[], to?: string): Promise<void> {
  await flushWindows()
  const { moved, undo } = await api.tasks.carryOver(tasks, to)
  const back = async (): Promise<void> => {
    await flushWindows()
    const kept = await api.tasks.undoCarry(undo)
    if (kept.length) toast(tr('그 뒤에 고친 기록은 그대로 두었습니다: {map}', { map: listed(kept.map(titleOf)) }))
  }
  const missed = tasks.length - moved
  toast(`${to ? tr('할 일 {n}개를 새 회의로 옮겼습니다.', { n: moved }) : tr('할 일 {n}개를 오늘 일지로 옮겼습니다.', { n: moved })}${missed ? ` ${tr('{n}개는 본문이 바뀌어 옮기지 못했습니다.', { n: missed })}` : ''}`, { label: tr('실행 취소'), run: () => void back().catch(toastError) })
}
