/** 경로에 맞는 본문 화면과 오류 경계 */
import { CalendarPlus, CircleAlert, FolderPlus, Users } from 'lucide-react'
import { Component, memo, useEffect, useRef, type ErrorInfo, type ReactElement, type ReactNode } from 'react'
import { shortcutOf } from '../../../../shared/commands'
import { useLang } from '../../lib/lang'
import { useCounts, useProjects, useSettings } from '../../lib/queries'
import { formatShortcut, runCommand } from '../../lib/shortcuts'
import { useUi, type Route } from '../../lib/store'
import { toastError } from '../../lib/toast'
import { Button, EmptyState, useEnter } from '../../ui'
import { ToolPage, ToolsPage } from '../tools'
import { CalendarPage, CollectionView, DecisionsPage, FilesPage, GraphPage, HomePage, ReportPage, StatsPage, TasksPage, TrashPage } from '../views'
import { openToday, openTodayEntry } from './actions'
import { EntryPage, type PaneKind } from './EntryPage'
import icon from '../../../../../build/icon-win.svg'
import s from './shell.module.css'
import { tr } from '../../../../shared/i18n'

const MENU: readonly Route['type'][] = ['home', 'tasks', 'calendar', 'collection', 'report', 'tools']
/** 사이드바에서 위에서 몇째인지. 프로젝트와 태그는 보고서 아래에, 나머지는 맨 아래에 있다 */
export function placeOf(r: Route): number {
  if (r.type === 'collection' && r.scope !== 'all') return MENU.length
  const at = MENU.indexOf(r.type)
  return at < 0 ? MENU.length + 1 : at
}
export const MainView = memo(function MainView({ route, tabId, pane }: { route: Route; tabId: string; pane: PaneKind }): ReactElement {
  useLang()
  // 탭을 오갈 때는 바로 보이고, 한 탭에서 다른 화면을 열 때만 들어온다
  const seen = useRef(tabId)
  const still = seen.current !== tabId
  // 메뉴에서 아래쪽 화면을 열면 아래에서, 위쪽 화면을 열면 위에서 들어온다
  const place = placeOf(route)
  const last = useRef(place)
  const from = place < last.current ? '0 -10px' : '0 10px'
  useEffect(() => { seen.current = tabId; last.current = place })
  if (route.type === 'entry') return <EntryPage key={`${tabId}:${route.id}`} id={route.id} pane={pane} scrollKey={tabId} still={still} />
  return <Fill key={route.type === 'tool' ? route.id : route.type} from={from} still={still}><Page route={route} /></Fill>
})
function Fill({ from, still, children }: { from: string; still: boolean; children: ReactNode }): ReactElement {
  const box = useRef<HTMLDivElement>(null)
  useEnter(box, from, still)
  return <div className={s.fill} ref={box}>{children}</div>
}
function Page({ route }: { route: Exclude<Route, { type: 'entry' }> }): ReactElement {
  switch (route.type) {
    case 'home': return <Home />
    case 'collection': return <CollectionView key={route.scope} scope={route.scope} />
    case 'calendar': return <CalendarPage />
    case 'tasks': return <TasksPage />
    case 'decisions': return <DecisionsPage />
    case 'report': return <ReportPage />
    case 'graph': return <GraphPage />
    case 'stats': return <StatsPage />
    case 'files': return <FilesPage />
    case 'trash': return <TrashPage />
    case 'tools': return <ToolsPage />
    case 'tool': return <ToolPage id={route.id} />
  }
}
function Home(): ReactElement {
  const { data: counts } = useCounts()
  const { data: projects } = useProjects()
  const first = counts && projects && !counts.all && !counts.archived && !counts.trash && !projects.length
  return first ? <Welcome /> : <HomePage />
}
function Welcome(): ReactElement {
  const settings = useSettings()
  // 계획표형의 오늘 화면은 일지를 만들지 않으므로 일지를 크게 연다
  const start = settings['v5_home_layout'] === 'plan' ? openTodayEntry : openToday
  return (
    <div className={s.welcome}>
      <div>
        <img src={icon} alt="" draggable={false} />
        <h1>{tr('첫 기록을 시작하세요')}</h1>
        <p>{tr('모든 기록은 이 컴퓨터에만 저장됩니다.')}</p>
        <button type="button" className={s.choice} onClick={() => void start().catch(toastError)}>
          <CalendarPlus size={18} /><strong>{tr('오늘 일지 쓰기')}</strong><span>{tr('날짜별로 업무 일지를 남깁니다. {formatShortcut}', { formatShortcut: formatShortcut(shortcutOf('today', settings)) })}</span>
        </button>
        <button type="button" className={s.choice} onClick={() => runCommand('new_meeting')}>
          <Users size={18} /><strong>{tr('회의 기록 쓰기')}</strong><span>{tr('논의, 정한 것, 할 일을 적으면 화면마다 모입니다.')}</span>
        </button>
        <button type="button" className={s.choice} onClick={() => runCommand('new_project')}>
          <FolderPlus size={18} /><strong>{tr('프로젝트 만들기')}</strong><span>{tr('업무별로 기록을 묶습니다. 3단계까지 나눌 수 있습니다.')}</span>
        </button>
        <button type="button" className={s.importLink} onClick={() => useUi.getState().showDialog('import')}>{tr('쓰던 데이터가 있으면 가져오기')}</button>
      </div>
    </div>
  )
}

/** 한 화면의 오류가 앱 전체를 멈추지 않게 한다. resetKey가 바뀌면 다시 그린다 */
export class ErrorBoundary extends Component<{ resetKey: string; children: ReactNode }, { error: Error | null }> {
  override state: { error: Error | null } = { error: null }
  static getDerivedStateFromError(error: Error): { error: Error } {
    return { error }
  }
  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(error, info.componentStack)
  }
  override componentDidUpdate(prev: { resetKey: string }): void {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null })
  }
  override render(): ReactNode {
    if (!this.state.error) return this.props.children
    return (
      <div className={s.center}>
        <EmptyState bad icon={CircleAlert} title={tr('화면을 표시하지 못했습니다')}>
          <p>{tr('기록은 그대로 있습니다. 다시 시도하거나 다른 화면으로 이동하세요.')}</p>
          <div className={s.actions}>
            <Button variant="primary" onClick={() => this.setState({ error: null })}>{tr('다시 시도')}</Button>
            <Button onClick={() => useUi.getState().open({ type: 'home' })}>{tr('오늘 화면으로')}</Button>
          </div>
        </EmptyState>
      </div>
    )
  }
}
