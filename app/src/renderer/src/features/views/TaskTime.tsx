/** 할 일이나 기록의 시간을 고르는 창과 맡긴 사람을 고르는 창 */
import { useState, type ReactElement } from 'react'
import { create } from 'zustand'
import { parseTimeWords } from '../../../../shared/quick-task'
import { showTitle } from '../../../../shared/day-title'
import { DEFAULT_MINUTES, personKey, personLabel, personName, spanLabel, taskParts, toClock, toMinutes } from '../../../../shared/task-time'
import type { EntrySummary, ScheduledTask } from '../../lib/api'
import { afterOverlay } from '../../lib/overlay'
import { usePeople } from '../../lib/queries'
import { Button, Dialog, Input, Select } from '../../ui'
import { timeEntry, timeTask } from './actions'
import { enter, OptionPicker } from './parts'
import s from './home.module.css'
import { tr } from '../../../../shared/i18n'

interface TimeAsk {
  name: string
  start: number | null
  end: number | null
  /** 뺄 시간이 있는지. 주지 않으면 start가 있을 때다 */
  canClear?: boolean
  save: (start: number | null, end: number | null) => unknown
}
interface PersonAsk {
  name: string
  person: string | null
  save: (person: string | null) => unknown
}
const useAsk = create<{ time: TimeAsk | null; person: PersonAsk | null }>()(() => ({ time: null, person: null }))
/** 메뉴가 닫힌 뒤에 열어야 입력 칸의 초점을 빼앗기지 않는다 */
export const askTime = (time: TimeAsk): void => afterOverlay(() => useAsk.setState({ time }))
export const askPerson = (person: PersonAsk): void => afterOverlay(() => useAsk.setState({ person }))
export function askTaskTime(t: ScheduledTask): void {
  const { name, start, end } = taskParts(t.text)
  askTime({ name, start, end, save: (a, b) => timeTask(t, a, b) })
}
/** 회의처럼 시간이 있는 기록. 시간을 정하면 시간표에 보인다 */
export const askEntryTime = (e: EntrySummary): void =>
  askTime({ name: showTitle(e.title), start: e.startTime ? toMinutes(e.startTime) : null, end: e.endTime ? toMinutes(e.endTime) : null, save: (a, b) => timeEntry(e, a, b) })

const TIMES = [9, 10, 11, 13, 14, 15, 16, 17].map((h) => toClock(h * 60))
const SPANS = [30, 60, 90, 120, 180, 240]
export function AskHosts(): ReactElement | null {
  const { time, person } = useAsk()
  return time ? <TimeDialog ask={time} /> : person && <PersonDialog ask={person} />
}
function TimeDialog({ ask }: { ask: TimeAsk }): ReactElement {
  const [text, setText] = useState(ask.start === null ? '' : toClock(ask.start))
  const [span, setSpan] = useState(ask.end === null ? DEFAULT_MINUTES : ask.end - ask.start!)
  const [bad, setBad] = useState(false)
  const close = (): void => useAsk.setState({ time: null })
  const save = (value = text): void => {
    const t = parseTimeWords(value)
    if (!t) {
      setBad(true)
      return
    }
    const end = t.end ?? (span === DEFAULT_MINUTES ? null : Math.min(t.start + span, 1440))
    close()
    void ask.save(t.start, end)
  }
  const spans = SPANS.includes(span) ? SPANS : [...SPANS, span].sort((a, b) => a - b)
  return (
    <Dialog
      title={tr('시간 정하기')} width={360} onClose={close}
      footer={<>{(ask.canClear ?? ask.start !== null) && <Button variant="ghost" onClick={() => { close(); void ask.save(null, null) }}>{tr('시간 빼기')}</Button>}<span style={{ flex: 1 }} /><Button onClick={close}>{tr('취소')}</Button><Button variant="primary" onClick={() => save()}>{tr('정하기')}</Button></>}
    >
      <p className={s.timeName}>{ask.name}</p>
      <div className={s.timeRow}>
        <Input value={text} autoFocus aria-label={tr('시작 시간')} aria-invalid={bad} placeholder={tr('14:00, 오후 2시')} onChange={(e) => { setText(e.target.value); setBad(false) }} onKeyDown={(e) => { if (enter(e)) { e.preventDefault(); save() } }} />
        <Select label={tr('걸리는 시간')} value={String(span)} options={spans.map((m) => ({ value: String(m), label: spanLabel(m) }))} onChange={(v) => setSpan(Number(v))} />
      </div>
      {bad && <p className={s.timeBad} role="alert">{tr('시간을 ‘14:00’이나 ‘오후 2시’처럼 적으세요.')}</p>}
      <div className={s.times}>{TIMES.map((t) => <Button key={t} size="sm" onClick={() => save(t)}>{t}</Button>)}</div>
    </Dialog>
  )
}
function PersonDialog({ ask }: { ask: PersonAsk }): ReactElement {
  const { data: people = [] } = usePeople()
  const [bad, setBad] = useState(false)
  const close = (): void => useAsk.setState({ person: null })
  const names = ask.person && !people.includes(ask.person) ? [ask.person, ...people] : people
  const pick = ([name]: string[]): void => {
    // 쓸 수 없는 이름은 빈 글자로 온다
    setBad(name === '')
    if (name === '') return
    close()
    void ask.save(name ?? null)
  }
  return (
    <Dialog title={tr('맡긴 사람')} width={320} onClose={close}>
      <p className={s.timeName}>{ask.name}</p>
      <OptionPicker
        label={tr('맡긴 사람 이름')} plain fold={personKey} options={names.map((n) => ({ id: n, label: personLabel(n), color: 'var(--link)' }))} value={ask.person ? [ask.person] : []} clearLabel={tr('맡긴 사람 없음')}
        onCreate={(label) => personName(label) ?? ''} onChange={pick}
      />
      {bad && <p className={s.timeBad} role="alert">{tr('이름은 글자로 시작하고 쉼표 없이 적으세요.')}</p>}
      {!names.length && !bad && <p className={s.askHint}>{tr('이름을 적고 Enter를 누르세요. 할 일 끝에 ‘@이름’으로 적힙니다.')}</p>}
    </Dialog>
  )
}
