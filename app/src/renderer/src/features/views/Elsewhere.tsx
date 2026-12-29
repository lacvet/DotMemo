/** 프로젝트 화면의 ‘다른 기록에 적은 것’. 줄이 없으면 칸을 만들지 않는다 */
import { ChevronDown, ChevronUp } from 'lucide-react'
import { useState, useSyncExternalStore, type ReactElement } from 'react'
import { titleDate } from '../../../../shared/day-title'
import { tr } from '../../../../shared/i18n'
import { personLabel, taskParts, toClock } from '../../../../shared/task-time'
import type { ProjectLine } from '../../lib/api'
import { num } from '../../../../shared/i18n/dates'
import { cx, localDate, shortDate } from '../../lib/format'
import { useProjectLines } from '../../lib/queries'
import { useUi } from '../../lib/store'
import { finishTasks } from './actions'
import { Checkbox } from './parts'
import s from './elsewhere.module.css'

/** 낮은 창(회사 노트북)에서 8줄을 보이면 아래의 표가 화면 밖으로 밀린다 */
const LOW = '(max-height: 899px)'
const watch = (changed: () => void): (() => void) => {
  const q = window.matchMedia(LOW)
  q.addEventListener('change', changed)
  return () => q.removeEventListener('change', changed)
}
const isJournal = (r: ProjectLine): boolean => !r.entryTitle.trim() || titleDate(r.entryTitle) === r.entryDate

function Line({ row: r, first, today }: { row: ProjectLine; first: boolean; today: string }): ReactElement {
  const t = r.task
  const open = (): void => useUi.getState().openEntry(r.entryId, { spot: t ? { kind: 'task', text: t.text, dueDate: t.dueDate } : { kind: 'line', line: r.line, text: r.spot } })
  const start = t ? taskParts(t.text).start : null
  return (
    <div className={s.row} data-first={first}>
      <time className={s.date}>{first && (r.entryDate === today ? tr('오늘') : shortDate(r.entryDate))}</time>
      <span className={s.mark}>{t ? <Checkbox checked={t.done} aria-label={`${r.text} ${t.done ? tr('완료 취소') : tr('완료')}`} onChange={(e) => void finishTasks([t], e.target.checked)} /> : <i />}</span>
      <button type="button" className={cx('truncate', s.text)} data-head={r.kind === 'head'} title={[r.text, ...r.rest].join(' · ')} onClick={open}>
        {r.text}{t?.person && <small> @{personLabel(t.person)}</small>}{r.rest.length > 0 && <span> · {r.rest.join(' · ')}</span>}
      </button>
      {!isJournal(r) && <span className={cx('truncate', s.from)}>{r.entryTitle}</span>}
      {t?.dueDate && <time className={s.due} data-late={!t.done && t.dueDate < today}>{[shortDate(t.dueDate), start !== null && toClock(start)].filter(Boolean).join(' ')}</time>}
    </div>
  )
}
export function Elsewhere({ id }: { id: string }): ReactElement | null {
  const { data } = useProjectLines(id)
  const low = useSyncExternalStore(watch, () => window.matchMedia(LOW).matches)
  const [all, setAll] = useState(false)
  if (!data?.rows.length) return null
  const max = low ? 5 : 8
  const today = localDate()
  const rows = all ? data.rows : data.rows.slice(0, max)
  return (
    <section className={s.box} aria-label={tr('다른 기록에 적은 것')}>
      <header>
        <h2>{tr('다른 기록에 적은 것')}</h2><span>{num(data.rows.length)}</span>
        {data.rows.length > max && (
          <button type="button" aria-expanded={all} aria-label={all ? undefined : tr('다른 기록에 적은 것 모두 보기')} onClick={() => setAll(!all)}>
            {all ? tr('최근 것만 보기') : tr('모두 보기')}{all ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        )}
      </header>
      <div className={s.rows} data-all={all}>
        {rows.map((r, i) => <Line key={`${r.entryId}:${r.line}`} row={r} first={r.entryDate !== rows[i - 1]?.entryDate} today={today} />)}
      </div>
    </section>
  )
}
