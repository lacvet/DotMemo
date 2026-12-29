/** '새 기록' 단추와 옆의 작은 메뉴. 회의와 템플릿으로 시작하는 기록도 여기서 고른다 */
import { CalendarPlus, ChevronDown, LayoutTemplate, Plus } from 'lucide-react'
import type { ReactElement } from 'react'
import { runCommand } from '../../lib/shortcuts'
import { Button, Menu, type MenuItem } from '../../ui'
import { createEntry } from './actions'
import s from './parts.module.css'
import { tr } from '../../../../shared/i18n'

/** date: 보고 있는 날짜. 없으면 오늘. more: 그 화면에서만 넣는 것 */
export function NewButton({ date, more = [] }: { date?: string; more?: MenuItem[] }): ReactElement {
  return (
    <span className={s.split}>
      <Button variant="primary" icon={Plus} onClick={() => void createEntry({ entryDate: date })}>{tr('새 기록')}</Button>
      <Menu
        align="end"
        trigger={<Button variant="primary" icon={ChevronDown} aria-label={tr('다른 새 기록')} />}
        items={[
          { label: tr('새 회의'), icon: CalendarPlus, onSelect: () => runCommand('new_meeting', date) },
          ...more,
          { label: tr('템플릿으로 새 기록…'), icon: LayoutTemplate, onSelect: () => runCommand('new_from_template') }
        ]}
      />
    </span>
  )
}
