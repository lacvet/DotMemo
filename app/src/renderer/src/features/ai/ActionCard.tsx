/** 답이 만들자고 한 할 일이나 일정. 제목과 날짜를 고칠 수 있고, 누를 때만 만든다. 고친 값과 상태는 대화가 들고 다음 물음에 함께 보낸다 */
import { CalendarPlus2, Check, ListTodo } from 'lucide-react'
import { type ReactElement, useState } from 'react'
import { type AiCard, type CardProblem, canMake, cardProblem } from '../../../../shared/ai-talk'
import { lang, type Msg, tr, trLater } from '../../../../shared/i18n'
import { toastError } from '../../lib/toast'
import { Button, Field, Input } from '../../ui'
import { makeAction } from './make'
import s from './talk.module.css'

/** 빈 제목은 칸이 비어 보이므로 따로 적지 않는다 */
const PROBLEMS: Record<Exclude<CardProblem, 'title'>, Msg> = {
  date: trLater('날짜를 고르세요.'), until: trLater('마지막 날이 첫날보다 앞섭니다.'),
  noStart: trLater('시작 시각을 적거나 끝 시각을 비우세요.'), endEarly: trLater('끝 시각은 시작보다 늦어야 합니다.')
}

export function ActionCard({ card: a, onChange }: { card: AiCard; onChange(patch: Partial<AiCard>): void }): ReactElement | null {
  // 처음에 온 값으로 보일 칸을 정한다. 고치다 비워도 칸은 남는다
  const [first] = useState(a)
  // 만드는 동안은 카드의 상태다. 다시 그려도 두 번 만들지 않는다
  const busy = a.state === 'making'
  const event = a.kind === 'event'
  // 처음에 여러 날로 온 것은 마지막 날을, 하루짜리는 시각을 고친다
  const days = event && !!first.until
  const problem = cardProblem(a)
  const kind = event ? tr('일정 만들기') : tr('할 일 만들기')
  const Icon = event ? CalendarPlus2 : ListTodo
  if (a.state === 'dropped') return null
  if (a.state === 'made') return <p className={s.made} role="status"><Check size={16} />{tr('만들었습니다.')}<span className="truncate">{a.title}</span></p>
  const make = async (): Promise<void> => {
    if (!canMake(a) || busy) return
    onChange({ state: 'making' })
    let done = false
    try {
      done = await makeAction(a, () => onChange({ state: 'open' }))
    } finally {
      onChange({ state: done ? 'made' : 'open' })
    }
  }
  const when = (label: string, key: 'date' | 'until' | 'start' | 'end', type: 'date' | 'time'): ReactElement => (
    <Field label={label}>
      <Input type={type} lang={lang()} value={a[key] ?? ''} disabled={busy} aria-label={label} onChange={(e) => onChange({ [key]: e.target.value || null })} />
    </Field>
  )
  return (
    <form className={s.card} aria-label={kind} onSubmit={(e) => { e.preventDefault(); void make().catch(toastError) }}>
      <strong><Icon size={16} />{kind}</strong>
      <Input value={a.title} disabled={busy} maxLength={200} aria-label={tr('제목')} onChange={(e) => onChange({ title: e.target.value })} />
      <div className={s.when}>
        {when(tr('날짜'), 'date', 'date')}
        {days && when(tr('마지막 날'), 'until', 'date')}
        {!days && (event || first.start !== null) && when(tr('시작'), 'start', 'time')}
        {!days && (event || first.end !== null) && when(tr('끝'), 'end', 'time')}
      </div>
      {problem && problem !== 'title' && <span className={s.hint} role="status">{tr(PROBLEMS[problem])}</span>}
      <div className={s.answer}>
        <Button variant="ghost" disabled={busy} onClick={() => onChange({ state: 'dropped' })}>{tr('만들지 않기')}</Button>
        <Button type="submit" variant="primary" disabled={!canMake(a) || busy}>{tr('만들기')}</Button>
      </div>
    </form>
  )
}
