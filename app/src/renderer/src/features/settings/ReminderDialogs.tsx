/** 알림 관리와 반복 기록 창. 열 때 읽는다 */
import { AlarmClock, Check, MoreHorizontal, Repeat, X } from 'lucide-react'
import { useState, type FormEvent, type ReactElement } from 'react'
import { showTitle } from '../../../../shared/day-title'
import { api, type RecurringTemplate, type RecurType, type Reminder } from '../../lib/api'
import { addDays, friendlyTime, localDate } from '../../lib/format'
import { useEntry, useProjects, useRecurring, useReminders, useTemplates } from '../../lib/queries'
import { toast, toastError } from '../../lib/toast'
import { Button, EmptyState, IconButton, Input, Menu, Select, Switch } from '../../ui'
import { Frame, localTime, Segmented, type Close } from './parts'
import { openEntry } from './Reminders'
import s from './settings.module.css'
import { lang, tr } from '../../../../shared/i18n'
import { weekdays } from '../../../../shared/i18n/dates'

const inHours = (h: number): Date => new Date(Date.now() + h * 3_600_000)
const at = (date: string, time: string): Date => new Date(`${date}T${time}`)
const nextMonday = (): string => addDays(localDate(), ((8 - new Date().getDay()) % 7) || 7)

function ReminderForm({ entryId, edit, onDone }: { entryId?: string; edit?: Reminder; onDone?: () => void }): ReactElement {
  const linked = useEntry(edit ? edit.entryId : entryId).data
  const first = edit ? new Date(edit.remindAt) : inHours(1)
  const [title, setTitle] = useState(edit?.title ?? '')
  const [date, setDate] = useState(localDate(first))
  const [time, setTime] = useState(localTime(first))
  const [error, setError] = useState<string | null>(null)
  const set = (d: Date): void => { setDate(localDate(d)); setTime(localTime(d)); setError(null) }
  const submit = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    const when = at(date, time)
    const text = title.trim() || linked?.title.trim()
    if (!text) return setError(tr('알림 내용을 입력하세요.'))
    if (Number.isNaN(when.getTime())) return setError(tr('날짜와 시각을 입력하세요.'))
    if (when.getTime() <= Date.now()) return setError(tr('이미 지난 시각입니다.'))
    try {
      if (edit) await api.reminders.update(edit.id, { title: text, remindAt: when.toISOString(), isDone: false })
      else await api.reminders.create({ entryId: linked?.id ?? null, title: text, remindAt: when.toISOString() })
      setTitle('')
      if (!edit) toast(tr('{friendlyTime}에 알립니다.', { friendlyTime: friendlyTime(when.toISOString()) }))
      onDone?.()
    } catch (x) {
      toastError(x)
    }
  }
  const quick: [string, () => Date][] = [[tr('1시간 뒤'), () => inHours(1)], [tr('3시간 뒤'), () => inHours(3)], [tr('내일 오전 9시'), () => at(addDays(localDate(), 1), '09:00')], [tr('다음 주 월요일'), () => at(nextMonday(), '09:00')]]
  return (
    <form className={s.form} onSubmit={(e) => void submit(e)}>
      <Input autoFocus value={title} placeholder={linked?.title || tr('무엇을 알릴까요?')} aria-label={tr('알림 내용')} onChange={(e) => { setTitle(e.target.value); setError(null) }} />
      <div className={s.formRow}>
        {/* 문서에 붙기 전에 모양이 정해지므로 여기에 적어야 이 언어의 차례로 보인다 (main/platform/lang.ts의 speakChromium) */}
        <Input type="date" lang={lang()} value={date} min={localDate()} aria-label={tr('날짜')} onChange={(e) => { setDate(e.target.value); setError(null) }} />
        <Input type="time" lang={lang()} value={time} aria-label={tr('시각')} onChange={(e) => { setTime(e.target.value); setError(null) }} />
        <div className={s.chips}>{quick.map(([l, f]) => <button key={l} type="button" className={s.chipBtn} onClick={() => set(f())}>{l}</button>)}</div>
      </div>
      {error && <p className={s.error} role="alert">{error}</p>}
      <div className={s.inline}>
        {linked && <span className={`${s.muted} ${s.grow} truncate`}>{tr('‘{title}’ 기록에 연결', { title: showTitle(linked.title) })}</span>}
        <span className={s.grow} />
        {edit && <Button onClick={onDone}>{tr('취소')}</Button>}
        <Button type="submit" variant="primary">{edit ? tr('저장') : tr('알림 추가')}</Button>
      </div>
    </form>
  )
}

export function RemindersDialog({ onClose, entryId }: Close & { entryId?: string }): ReactElement {
  const { data } = useReminders({ includeDone: true })
  const [edit, setEdit] = useState<string | null>(null)
  const [showDone, setShowDone] = useState(false)
  const now = new Date().toISOString()
  const today = localDate()
  const list = data ?? []
  const done = list.filter((r) => r.isDone).reverse()
  const groups: [string, Reminder[]][] = [
    [tr('지난 알림'), list.filter((r) => !r.isDone && r.remindAt <= now)],
    [tr('오늘'), list.filter((r) => !r.isDone && r.remindAt > now && localDate(new Date(r.remindAt)) === today)],
    [tr('예정'), list.filter((r) => !r.isDone && r.remindAt > now && localDate(new Date(r.remindAt)) !== today)],
    ...(showDone ? [[tr('완료'), done] as [string, Reminder[]]] : [])
  ]
  const remove = async (r: Reminder): Promise<void> => {
    await api.reminders.remove(r.id)
    toast(tr('알림을 지웠습니다.'), {
      label: tr('실행 취소'),
      run: () => void api.reminders.create({ entryId: r.entryId, title: r.title, remindAt: r.remindAt }).then((n) => (r.isDone ? api.reminders.update(n.id, { isDone: true }) : null)).catch(toastError)
    })
  }
  return (
    <Frame title={tr('알림')} onClose={onClose} width={620} height={640}>
      <ReminderForm entryId={entryId} />
      {data && !list.some((r) => !r.isDone) && <EmptyState icon={AlarmClock} title={tr('예정된 알림이 없습니다')} />}
      {groups.map(([title, items]) => items.length > 0 && (
        <section key={title}>
          <h3 className={s.group}>{title}</h3>
          {items.map((r) => edit === r.id ? <div key={r.id} style={{ padding: '8px 0' }}><ReminderForm edit={r} onDone={() => setEdit(null)} /></div> : (
            <div key={r.id} className={s.line}>
              {/* biome-ignore lint/a11y/useSemanticElements: 둥근 완료 단추 */}
              <button type="button" role="checkbox" aria-checked={r.isDone} aria-label={tr('{title} 완료', { title: r.title })} className={s.check} onClick={() => void api.reminders.update(r.id, { isDone: !r.isDone }).catch(toastError)}><Check size={12} strokeWidth={3} /></button>
              <div className={s.lineText} data-done={r.isDone}>
                <span>{r.title}</span>
                <small className="truncate">{friendlyTime(r.remindAt)}{r.entryId && r.entryTitle !== null && <> · <button type="button" className={s.link} onClick={() => { onClose(); openEntry(r.entryId!) }}>{showTitle(r.entryTitle)}</button></>}</small>
              </div>
              <Menu align="end" trigger={<IconButton icon={MoreHorizontal} size="sm" label={tr('더 보기')} />} items={[{ label: tr('고치기'), onSelect: () => setEdit(r.id) }, { label: tr('지우기'), danger: true, onSelect: () => void remove(r).catch(toastError) }]} />
            </div>
          ))}
        </section>
      ))}
      {done.length > 0 && <div style={{ paddingTop: 12 }}><Button size="sm" variant="ghost" onClick={() => setShowDone(!showDone)}>{showDone ? tr('완료한 알림 숨기기') : tr('완료한 알림 {n}개 보기', { n: done.length })}</Button></div>}
    </Frame>
  )
}

/** 구버전 형식: 매주 '1,3,5'(0=일), 매월 '1,15' */
function describe(r: Pick<RecurringTemplate, 'recurType' | 'recurDays'>): string {
  const days = (r.recurDays ?? '').split(',').map((x) => parseInt(x, 10)).filter((x) => !Number.isNaN(x))
  if (r.recurType === 'daily') return tr('매일')
  return r.recurType === 'weekly' ? tr('매주 {map}', { map: days.map((d) => weekdays()[d]).join('·') }) : tr('매월 {days}일', { days: days.join(', ') })
}

export function RecurringDialog({ onClose, templateId }: Close & { templateId?: string }): ReactElement {
  const { data: list } = useRecurring()
  const { data: templates } = useTemplates()
  const { data: projects } = useProjects()
  const [picked, setPicked] = useState(templateId ?? '')
  const [type, setType] = useState<RecurType>('daily')
  const [days, setDays] = useState<number[]>([1])
  const [project, setProject] = useState('')
  const template = picked || templates?.[0]?.id || ''
  const add = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    if (type !== 'daily' && !days.length) return
    await api.recurring.create({ templateId: template, projectId: project || null, recurType: type, recurDays: type === 'daily' ? null : days.join(',') })
    toast(tr('반복 기록을 추가했습니다.'))
  }
  const remove = async (r: RecurringTemplate): Promise<void> => {
    await api.recurring.remove(r.id)
    toast(tr('반복 기록을 지웠습니다.'), { label: tr('실행 취소'), run: () => void api.recurring.create(r).then((n) => (r.isEnabled ? null : api.recurring.setEnabled(n.id, false))).catch(toastError) })
  }
  const toggle = (d: number): void => setDays((x) => (x.includes(d) ? x.filter((v) => v !== d) : [...x, d].sort((a, b) => a - b)))
  const chips = type === 'weekly' ? [1, 2, 3, 4, 5, 6, 0] : Array.from({ length: 31 }, (_, i) => i + 1)
  return (
    <Frame title={tr('반복 기록')} onClose={onClose} width={620} height={600}>
      <form className={s.form} onSubmit={(e) => void add(e).catch(toastError)}>
        <div className={s.formRow}>
          <Select label={tr('템플릿')} value={template} options={(templates ?? []).map((t) => ({ value: t.id, label: t.name }))} onChange={setPicked} />
          <Select label={tr('프로젝트')} value={project} options={[{ value: '', label: tr('미분류') }, ...(projects ?? []).map((p) => ({ value: p.id, label: p.name, color: p.color }))]} onChange={setProject} />
          <Segmented label={tr('주기')} value={type} options={[{ value: 'daily', label: tr('매일') }, { value: 'weekly', label: tr('매주') }, { value: 'monthly', label: tr('매월') }]} onChange={(t) => { setType(t); setDays([1]) }} />
        </div>
        {type !== 'daily' && <fieldset className={s.chips} aria-label={type === 'weekly' ? tr('요일') : tr('날짜')}>{chips.map((d) => <button key={d} type="button" className={s.chipBtn} aria-pressed={days.includes(d)} onClick={() => toggle(d)}>{type === 'weekly' ? weekdays()[d] : d}</button>)}</fieldset>}
        {type === 'monthly' && days.some((d) => d > 28) && <p className={s.muted}>{tr('그 날짜가 없는 달에는 만들지 않습니다.')}</p>}
        <div className={s.inline}><span className={`${s.muted} ${s.grow}`}>{tr('앱이 실행 중일 때 그날 한 번 만듭니다.')}</span><Button type="submit" variant="primary" disabled={!template || (type !== 'daily' && !days.length)}>{tr('추가')}</Button></div>
      </form>
      {list && !list.length && <EmptyState icon={Repeat} title={tr('반복 기록이 없습니다')} />}
      <div style={{ paddingTop: 8 }}>
        {list?.map((r) => (
          <div key={r.id} className={s.line}>
            <div className={s.lineText}>
              <span>{r.templateName || tr('지워진 템플릿')}</span>
              <small>{describe(r)}{r.projectId ? ` · ${projects?.find((p) => p.id === r.projectId)?.name ?? ''}` : ''}{r.lastRunAt ? tr(' · 마지막 생성 {friendlyTime}', { friendlyTime: friendlyTime(r.lastRunAt) }) : ''}</small>
            </div>
            <Switch label={tr('{templateName} 반복 사용', { templateName: r.templateName })} checked={r.isEnabled} onChange={(on) => void api.recurring.setEnabled(r.id, on).catch(toastError)} />
            <IconButton icon={X} size="sm" label={tr('지우기')} onClick={() => void remove(r).catch(toastError)} />
          </div>
        ))}
      </div>
    </Frame>
  )
}
