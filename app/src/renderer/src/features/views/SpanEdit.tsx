/** 여러 날 일정을 넣고 고치는 창. 처음 열 때 읽는다 */
import { Check } from 'lucide-react'
import { type ReactElement, useState } from 'react'
import { lang, tr } from '../../../../shared/i18n'
import { isDay, shiftSpan, type Span, SPAN_COLORS, spanDays } from '../../../../shared/span'
import { dropSpan, saveSpan } from '../../lib/day-spans'
import { Button, Dialog, Field, Input } from '../../ui'
import s from './span.module.css'

const DAY = 86_400_000
export function SpanEdit({ span: first, was, onClose }: { span: Span; was: Span | null; onClose: () => void }): ReactElement {
  const [span, setSpan] = useState(first)
  const [busy, setBusy] = useState(false)
  const set = (patch: Partial<Span>): void => setSpan((x) => ({ ...x, ...patch }))
  // 첫날을 바꾸면 길이를 지켜 마지막 날도 따라간다
  const setFrom = (from: string): void =>
    setSpan((x) => (isDay(from) && isDay(x.from) && isDay(x.to) ? shiftSpan(x, Math.round((Date.parse(from) - Date.parse(x.from)) / DAY)) : { ...x, from }))
  const dated = isDay(span.from) && isDay(span.to)
  const turned = dated && span.to < span.from
  const ready = !!span.title.trim() && dated && !turned && !busy
  const run = async (f: () => Promise<boolean>): Promise<void> => {
    setBusy(true)
    if (await f()) onClose()
    else setBusy(false)
  }
  const save = (): void => { if (ready) void run(() => saveSpan({ ...span, title: span.title.trim(), memo: span.memo.trim() }, was)) }
  return (
    <Dialog
      title={was ? tr('여러 날 일정 고치기') : tr('여러 날 일정 넣기')} width={400} onClose={onClose}
      footer={
        <>
          {was && <Button variant="ghost" disabled={busy} onClick={() => void run(() => dropSpan(was))}>{tr('지우기')}</Button>}
          <span style={{ flex: 1 }} />
          <Button onClick={onClose}>{tr('취소')}</Button>
          <Button type="submit" form="span-form" variant="primary" disabled={!ready}>{was ? tr('저장') : tr('넣기@@날짜')}</Button>
        </>
      }
    >
      <form id="span-form" className={s.form} onSubmit={(e) => { e.preventDefault(); save() }}>
        <Input autoFocus value={span.title} maxLength={200} aria-label={tr('제목')} placeholder={tr('예: 부산 출장')} onChange={(e) => set({ title: e.target.value })} />
        <div className={s.days}>
          <Field label={tr('첫날')}><Input type="date" lang={lang()} value={span.from} aria-label={tr('첫날')} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label={tr('마지막 날')}><Input type="date" lang={lang()} value={span.to} min={span.from} aria-label={tr('마지막 날')} aria-invalid={turned} onChange={(e) => set({ to: e.target.value })} /></Field>
          <span role={turned ? 'alert' : undefined} data-bad={turned}>{turned ? tr('마지막 날이 첫날보다 앞섭니다.') : dated ? tr('{n}일 동안', { n: spanDays(span) }) : tr('날짜를 고르세요.')}</span>
        </div>
        <div className={s.colors} role="radiogroup" aria-label={tr('색')}>
          {SPAN_COLORS.map((c) => (
            // biome-ignore lint/a11y/useSemanticElements: 색 견본 모양의 선택 단추
            <button key={c.value} type="button" role="radio" aria-checked={c.value === span.color} aria-label={tr(c.label)} title={tr(c.label)} style={{ '--c': c.value } as React.CSSProperties} onClick={() => set({ color: c.value })}>
              {c.value === span.color && <Check size={14} />}
            </button>
          ))}
        </div>
        <Input value={span.memo} maxLength={500} aria-label={tr('메모')} placeholder={tr('메모. 예: 숙소, 만날 사람')} onChange={(e) => set({ memo: e.target.value })} />
      </form>
    </Dialog>
  )
}
