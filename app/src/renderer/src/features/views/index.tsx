/** 모아보기 화면 공개 표면. 각 컴포넌트는 부모 높이를 꽉 채우고 스스로 스크롤한다. */
import { tr } from '../../../../shared/i18n'
import { currentEntryId, useUi } from '../../lib/store'
import { useCommand } from '../../lib/shortcuts'
import type { ReactElement } from 'react'
import { useToasts } from '../../lib/toast'
import { ItemMenuHost } from './item-menu'
import { AskHosts } from './TaskTime'

export { askEntryTime } from './TaskTime'

export { HomePage } from './HomePage'
export { showHomeDate } from './home-date'
export { MiniCalendar } from './MiniCalendar'
export { openWeek } from './calendar-date'
export { copyWords, itemMenu, openItems } from './item-menu'
export { DatePicker } from './parts'
/** 고른 날을 회사 쉬는 날로 정하는 칸 */
export { DayOffEdit } from './DayOffEdit'
export { fullDate, saveFirsts, WeekMatch } from './WeekNo'
export { TasksPage } from './TasksPage'
/** 가끔 여는 화면. 열 때 읽는다. 마인드맵은 현재 기록의 제목 구조다 */
export { CalendarPage, CollectionView, DecisionsPage, FilesPage, GraphPage, MindMap, readCollection, ReportPage, StatsPage, TrashPage } from './late'
export { showReport } from './page-view'
/** 화면의 틀. 도구가 주 창에 여는 화면도 같은 모양을 쓴다 */
export { Loaded, Page, PageHead } from './parts'

/** 화면과 무관하게 동작해야 하는 명령과 시간·사람을 고르는 창. 셸 최상위에 한 번 둔다 */
export function ViewsCommands(): ReactElement {
  useCommand('mind_map', (arg) => {
    const id = typeof arg === 'string' ? arg : currentEntryId()
    if (id) useUi.getState().showDialog('mindmap', id)
    else useToasts.getState().push({ kind: 'info', message: tr('기록을 연 뒤 마인드맵을 볼 수 있습니다.') })
  })
  return <><ItemMenuHost /><AskHosts /></>
}
