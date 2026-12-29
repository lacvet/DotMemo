import { useMemo, useState, type ReactElement } from 'react'
import { friendlyDate, localDate } from '../../../lib/format'
import { change, countLabel } from '../actions'
import { changeFor, readValue } from '../model/fields'
import { DayGrid, groupByDate, MonthNav, ScheduleWrap, type Ev } from '../schedule'
import { useColl } from './state'
import { tr } from '../../../../../shared/i18n'

export function CalendarView(): ReactElement {
  const c = useColl()
  const f = c.map.get(c.cfg.dateField ?? 'entryDate') ?? c.map.get('entryDate')!
  const [date, setDate] = useState(localDate())
  const events = useMemo(() => {
    const list: Ev[] = []
    for (const e of c.rows) {
      const d = readValue(e, f, c.values)
      if (d === null) continue
      list.push({ key: e.id, kind: 'entry', date: d as string, title: e.title, icon: e.icon, color: e.projectId ? c.projects.get(e.projectId)?.color : undefined, entryId: e.id, done: e.status === 'Done' && c.cfg.visibleProps?.includes('status') !== false, on: c.selected.has(e.id) })
    }
    return groupByDate(list)
  }, [c.rows, f, c.values, c.projects, c.selected, c.cfg.visibleProps])
  const undated = c.rows.length - [...events.values()].reduce((n, l) => n + l.length, 0)
  return (
    <ScheduleWrap>
      <MonthNav date={date} onDate={setDate}>
        {undated > 0 && <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{tr('{label} 없는 기록 {undated}개', { label: f.label, undated })}</span>}
      </MonthNav>
      <DayGrid
        date={date} onDate={setDate} events={events}
        onOpen={(ev, e) => c.open(ev.entryId!, e)}
        onAdd={(d, title) => void c.create([changeFor(f, d)], title, false)}
        onMove={(ev, d) => { const targets = c.targetsOf(ev.entryId!) ?? []; void change(targets, () => changeFor(f, d), { message: tr('{countLabel}을 {friendlyDate}로 옮겼습니다.', { countLabel: countLabel(targets), friendlyDate: friendlyDate(d) }), values: c.values }) }}
      />
    </ScheduleWrap>
  )
}
