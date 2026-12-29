/** 하루치 시간 칸. 오늘 화면의 시간표와 달력의 주·일 보기가 함께 쓴다 */
import { listed, tr } from '../../../../shared/i18n'
import { Bell, CalendarPlus, Repeat, Sparkles } from 'lucide-react'
import { useLayoutEffect, useRef, useState, type CSSProperties, type DragEvent, type KeyboardEvent, type ReactElement, type RefObject } from 'react'
import { showTitle } from '../../../../shared/day-title'
import { parseQuickTask } from '../../../../shared/quick-task'
import { repeatLabel } from '../../../../shared/task-repeat'
import { layoutBlocks, personLabel, spanLabel, taskParts, toClock, withTime } from '../../../../shared/task-time'
import { cx, friendlyDate, localDate } from '../../lib/format'
import { useLeave } from '../../lib/leave'
import { useProjectMap } from '../../lib/queries'
import { formatShortcut } from '../../lib/shortcuts'
import { useUi } from '../../lib/store'
import { toastError } from '../../lib/toast'
import { workDaysNow } from '../../lib/workdays'
import { ContextMenu, type MenuItem } from '../../ui'
import { openPlan as openAiPlan, type AiMade, useAiReady } from '../ai'
import { addTask } from './AddTask'
import { createEntry, toggleTask } from './actions'
import { googleItems } from './google'
import { entryMenu, isMenuKey, openContextMenu, type FieldMap } from './menu'
import { endOf, type PlanItem } from './model/plan'
import { Checkbox, enter } from './parts'
import { dragged, dragPlan, droppedPlan, isPlan, placePlan, shiftPlan } from './planner'
import { taskMenu, taskSpot } from './TaskRow'
import s from './timegrid.module.css'

const STEP = 15
/** 옮긴 것이 다시 놓이면서 초점을 잃으면 되찾아, 이어서 옮길 수 있게 한다 */
export function useKeepFocus(box: RefObject<HTMLElement | null>): (key: string | null) => void {
  const key = useRef<string | null>(null)
  useLayoutEffect(() => {
    if (!key.current || document.activeElement !== document.body) return
    ;[...box.current!.querySelectorAll<HTMLElement>('[data-ev]')].find((x) => x.dataset['ev'] === key.current)?.querySelector('button')?.focus()
  })
  return (k) => { key.current = k }
}
export const planName = (x: PlanItem): string => (x.kind === 'task' ? x.parts.name : showTitle(x.kind === 'entry' ? x.entry.title : x.kind === 'google' ? x.event.title : x.reminder.title))
const isDone = (x: PlanItem): boolean => (x.kind === 'task' ? x.task.isDone : x.kind === 'reminder' && x.reminder.isDone)
function openPlan(x: PlanItem, e: { metaKey: boolean; ctrlKey: boolean; currentTarget: HTMLElement }): void {
  // 앱의 기록이 아니라 열 것이 없다. 할 수 있는 일을 보인다
  if (x.kind === 'google') {
    openContextMenu(e.currentTarget)
    return
  }
  const ui = useUi.getState()
  const id = x.kind === 'task' ? x.task.entryId : x.kind === 'entry' ? x.entry.id : x.reminder.entryId
  const tab = e.metaKey || e.ctrlKey
  if (id) ui.openEntry(id, { newTab: tab, background: tab, spot: x.kind === 'task' ? taskSpot(x.task) : undefined })
  else ui.showDialog('reminders')
}

interface ItemProps {
  item: PlanItem
  map: FieldMap
  /** 옮긴 뒤에도 초점을 지킬 것. null이면 그만둔다 */
  keep: (key: string | null) => void
  /** 좌우로 날짜를 옮길 수 있을 때. 옮긴 날짜를 받는다 */
  onDay?: (days: number, from: string) => void
}
/** 시간표의 덩어리와 '종일' 칸의 줄. style이 있으면 덩어리다 */
export function PlanChip({ item: x, map, keep, onDay, style, grabAt, brief }: ItemProps & { style?: CSSProperties; grabAt?: (clientY: number) => number; brief?: boolean }): ReactElement {
  const project = useProjectMap().get((x.kind === 'task' ? x.task.projectId : x.kind === 'entry' ? x.entry.projectId : null) ?? '')
  const name = planName(x)
  const done = isDone(x)
  const fixed = done || x.kind === 'google'
  const minutes = x.start === null ? 0 : endOf(x) - x.start
  const when = x.start === null ? '' : x.kind === 'reminder' || brief ? toClock(x.start) : listed([toClock(x.start), spanLabel(minutes)])
  const onKeyDown = (e: KeyboardEvent<HTMLElement>): void => {
    const by = { ArrowUp: [-30, 0], ArrowDown: [30, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key]
    if (by && e.altKey && !fixed && (by[0] ? x.start !== null : onDay)) {
      e.preventDefault()
      e.stopPropagation()
      keep(x.key)
      shiftPlan(x, by[0]!, by[1])
      if (by[1]) onDay!(by[1], x.date)
    } else if (isMenuKey(e)) { e.preventDefault(); openContextMenu(e.currentTarget) }
  }
  const items = (): MenuItem[] => (x.kind === 'task' ? taskMenu(x.task) : x.kind === 'entry' ? entryMenu([x.entry], map) : x.kind === 'google' ? googleItems(x.event, x.date) : [{ label: tr('알림 관리'), onSelect: () => useUi.getState().showDialog('reminders') }])
  const kind = { task: tr('할 일'), entry: tr('기록@@하나'), reminder: tr('알림'), google: tr('구글 일정') }[x.kind]
  const person = x.kind === 'task' && x.parts.person && `@${personLabel(x.parts.person)}`
  return (
    <ContextMenu items={items}>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: 끌기용. 키보드로는 안쪽 단추에서 Alt+화살표로 옮긴다 */}
      <div
        className={style ? s.block : s.chip} data-kind={x.kind} data-done={done} data-short={!!style && minutes < 45} data-past={x.date < localDate()} data-ev={x.key} data-task={x.kind === 'task' ? x.task.id : undefined} data-late={x.kind === 'task' && !done && x.date < localDate()} draggable={!fixed}
        style={{ ...style, '--c': (x.kind === 'google' ? x.event.color : project?.color) ?? 'var(--text-2)' } as CSSProperties} onDragStart={(e) => dragPlan(e, x, grabAt?.(e.clientY))}
      >
        {x.kind === 'task' && <Checkbox checked={done} aria-label={done ? tr('{name} 완료 취소', { name }) : tr('{name} 완료', { name })} onChange={(e) => void toggleTask(x.task, e.target.checked)} />}
        {x.kind === 'reminder' && <Bell size={13} />}
        <button
          type="button" title={`${listed([name, person, when].filter((v) => !!v).map(String))}${fixed ? '' : `\n${tr('끌거나 Alt+화살표로 옮깁니다')}`}`} aria-label={listed([x.kind === 'task' ? name : `${kind}: ${name}`, ...(x.start === null ? [] : [toClock(x.start), spanLabel(minutes)])])}
          onClick={(e) => openPlan(x, e)} onKeyDown={onKeyDown} onBlur={(e) => { if (e.relatedTarget) keep(null) }}
        >
          <strong className="truncate">{name}</strong>
          {x.kind === 'task' && x.parts.rule && <Repeat size={12} aria-label={tr('반복: {rule}', { rule: repeatLabel(x.parts) })} />}
          {x.kind === 'task' && person && <span className={s.person}>{person}</span>}
          {when && <span>{when}</span>}
        </button>
      </div>
    </ContextMenu>
  )
}

interface ColumnProps extends Omit<ItemProps, 'item'> {
  date: string
  /** 시간을 정한 것만 */
  items: readonly PlanItem[]
  from: number
  to: number
  /** 한 시간의 높이(px) */
  hour: number
  now: number | null
  brief?: boolean
  /** 적는 칸을 오른쪽에 맞춘다 */
  end?: boolean
  onAdding?: (on: boolean) => void
}
export function TimeColumn({ date, items, from, to, hour, now, map, keep, onDay, brief, end, onAdding }: ColumnProps): ReactElement {
  const box = useRef<HTMLDivElement>(null)
  const [over, setOver] = useState<number | null>(null)
  const [adding, setAdding] = useState<number | null>(null)
  const add = (at: number | null): void => { setAdding(at); onAdding?.(at !== null) }
  const y = (m: number): number => ((m - from) / 60) * hour
  const at = (clientY: number, grab = 0): number => {
    const top = box.current!.getBoundingClientRect().top
    return Math.max(from, Math.min(to - STEP, from + Math.round(((clientY - top) / hour) * 60 / STEP) * STEP - grab))
  }
  const drop = (e: DragEvent): void => {
    setOver(null)
    const d = droppedPlan(e)
    if (!d) return
    e.preventDefault()
    void placePlan(d.item, date, at(e.clientY, d.grab))
  }
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: 빈 칸 누르기와 끌어 놓기용. 키보드로는 할 일 메뉴의 '시간 정하기'를 쓴다
    // biome-ignore lint/a11y/useKeyWithClickEvents: 위와 같다
    <div
      ref={box} className={s.slots} data-timetable={date} data-now={now !== null}
      onClick={(e) => { if (e.target === e.currentTarget) add(Math.floor(at(e.clientY - hour / 4) / 30) * 30) }}
      onDragOver={(e) => { if (isPlan(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setOver(at(e.clientY, dragged()?.grab)) } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null) }}
      onDrop={drop}
    >
      {layoutBlocks(items.map((item) => ({ item, start: item.start!, end: endOf(item) }))).map((b) => (
        <PlanChip
          key={b.item.key} item={b.item} map={map} keep={keep} onDay={onDay} brief={brief} grabAt={(clientY) => at(clientY) - b.start}
          style={{ top: y(b.start) + 1, height: Math.max(24, y(b.end) - y(b.start) - 2), left: `${(b.col / b.cols) * 100}%`, width: `calc(${100 / b.cols}% - 4px)` }}
        />
      ))}
      {adding !== null && <SlotAdd start={adding} top={y(adding)} end={end} date={date} onClose={() => add(null)} />}
      {over !== null && <div className={s.over} style={{ top: y(over) }}><span>{toClock(over)}</span></div>}
      {now !== null && now >= from && now <= to && <div className={s.now} style={{ top: y(now) }}>{!brief && <span>{tr('지금 {time}', { time: toClock(now) })}</span>}</div>}
    </div>
  )
}
/** 시간 이름과 줄. 칸 뒤에 깐다 */
export const Hours = ({ from, to, hour }: { from: number; to: number; hour: number }): ReactElement[] =>
  Array.from({ length: (to - from) / 60 + 1 }, (_, i) => <div key={i} className={s.hour} style={{ top: i * hour }}><span>{toClock(from + i * 60)}</span></div>)

/** 누른 시간에 할 일을 적거나 회의 기록을 만든다. start가 null이면 시간 없이 그날에 적는다 */
export function SlotAdd({ start, top, date, end, onClose }: { start: number | null; top?: number; date: string; end?: boolean; onClose: () => void }): ReactElement {
  const [text, setText] = useState('')
  const saved = useRef(false)
  // AI 확인 창에 가 있는 동안은 칸을 떠난 것이 아니다
  const away = useRef(false)
  const input = useRef<HTMLInputElement>(null)
  const ai = useAiReady()
  const at = start === null ? '' : toClock(start)
  const save = (): void => {
    if (saved.current || !text.trim()) return
    saved.current = true
    const read = parseQuickTask(text, localDate(), workDaysNow())
    void addTask(start === null || taskParts(read.text).start !== null ? read.text : withTime(read.text, start), read.due ?? date).catch(toastError)
  }
  useLeave(save)
  const meet = (): void => {
    saved.current = true
    void createEntry({ entryDate: date, title: text.trim(), startTime: at || null })
    onClose()
  }
  const made = useRef<AiMade[]>([])
  // 적은 글은 창에서 모두 처리했을 때만 버린다. 아니면 칸으로 돌아와 지금처럼 저장할 수 있다
  const plan = (): void => {
    away.current = true
    openAiPlan({
      text: text.trim(), date, start: at || undefined, made: made.current,
      onLeft: (done) => {
        away.current = false
        if (!done) return void setTimeout(() => input.current?.focus(), 0)
        saved.current = true
        onClose()
      }
    })
  }
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: 안쪽 칸과 단추를 모두 떠나면 저장한다
    <div className={cx(s.slotAdd, end && s.slotEnd)} style={{ top }} onBlur={(e) => { if (!away.current && !e.currentTarget.contains(e.relatedTarget)) { save(); onClose() } }}>
      <input
        ref={input} autoFocus value={text} aria-label={tr('{when}에 할 일 추가', { when: `${friendlyDate(date)}${at && ` ${at}`}` })} placeholder={at ? tr('{when}에 할 일', { when: at }) : tr('할 일')}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') { e.stopPropagation(); saved.current = true; onClose() }
          else if (!enter(e)) return
          else if (e.metaKey || e.ctrlKey) meet()
          else { save(); onClose() }
        }}
      />
      <button type="button" title={formatShortcut('Ctrl+Enter')} onMouseDown={(e) => e.preventDefault()} onClick={meet}><CalendarPlus size={14} />{tr('회의 기록 만들기')}</button>
      {ai && <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={plan}><Sparkles size={14} />{tr('AI로 일정 만들기')}</button>}
    </div>
  )
}
