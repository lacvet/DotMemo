/** 날짜 선택: 직접 입력, 빠른 선택, 작은 달력 */
import { useState, type ReactElement } from 'react'
import { addDays, localDate } from '../../lib/format'
import { Button, Input, Popover } from '../../ui'
import { MiniCalendar } from '../views'
import { parseDateInput } from './input'
import s from './page.module.css'
import { tr } from '../../../../shared/i18n'

export function DateField({ value, onChange, trigger, clearable }: { value: string | null; onChange: (v: string | null) => void; trigger: ReactElement; clearable?: boolean }): ReactElement {
  const [open, setOpen] = useState(false)
  const pick = (v: string | null): void => { onChange(v); setOpen(false) }
  return (
    <Popover trigger={trigger} open={open} onOpenChange={setOpen} width={264} className={s.datePop}>
      {open && <DatePanel value={value} onPick={pick} clearable={clearable} />}
    </Popover>
  )
}
function DatePanel({ value, onPick, clearable }: { value: string | null; onPick: (v: string | null) => void; clearable?: boolean }): ReactElement {
  const [text, setText] = useState(value ?? '')
  const parsed = parseDateInput(text)
  const bad = !!text.trim() && !parsed
  const today = localDate()
  return (
    <>
      <Input
        autoFocus
        value={text}
        placeholder={tr('2026-04-08, 내일, 금요일')}
        aria-label={tr('날짜 입력')}
        aria-invalid={bad}
        onFocus={(e) => e.target.select()}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing && parsed) onPick(parsed) }}
      />
      {bad && <p className={s.error}>{tr('2026-04-08이나 ‘내일’처럼 입력하세요.')}</p>}
      <div className={s.dateCal}><MiniCalendar value={parsed ?? value} onSelect={onPick} /></div>
      <div className={s.dateFoot}>
        <Button size="sm" variant="ghost" onClick={() => onPick(addDays(today, -1))}>{tr('어제')}</Button>
        <Button size="sm" variant="ghost" onClick={() => onPick(today)}>{tr('오늘')}</Button>
        <Button size="sm" variant="ghost" onClick={() => onPick(addDays(today, 1))}>{tr('내일')}</Button>
        {clearable && value && <Button size="sm" variant="ghost" onClick={() => onPick(null)}>{tr('지우기')}</Button>}
      </div>
    </>
  )
}
