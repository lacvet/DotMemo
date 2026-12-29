import { Archive, FileChartColumn, FileText, Folder, FolderSearch, Hash, Inbox, NotebookText, Plus, SearchX, Star, type LucideIcon } from 'lucide-react'
import { useMemo, type ComponentType, type ReactElement } from 'react'
import type { ViewType } from '../../lib/api'
import { useProjectMap, useProjects, useSmartFolders } from '../../lib/queries'
import { useCommand } from '../../lib/shortcuts'
import { Button, EmptyState } from '../../ui'
import { BoardView } from './collection/BoardView'
import { CalendarView } from './collection/CalendarView'
import { Later } from '../../lib/later'
import { ListView } from './collection/ListView'
import { CollProvider, useColl, useCollectionState, VIEW_TYPES } from './collection/state'
import { TableView } from './collection/TableView'
import { BulkBar, Toolbar } from './collection/toolbar'
import v from './collection/views.module.css'
import { EntryContext } from './menu'
import { scopeTitle, splitScope } from './model/scope'
import { showReport } from './page-view'
import { Failed, Loading, Page, PageHead } from './parts'
import { ProjectBand } from './ProjectBand'
import { withSubs } from './ProjectMenu'
import { type Msg, tr, trLater } from '../../../../shared/i18n'
import { num } from '../../../../shared/i18n/dates'

const gallery = { read: () => import('./collection/GalleryView').then((m) => m.GalleryView) }
const timeline = { read: () => import('./collection/TimelineView').then((m) => m.TimelineView) }
// 프로젝트를 열 때 읽는다
const elsewhere = { read: () => import('./Elsewhere').then((m) => m.Elsewhere) }
const GalleryView = (): ReactElement => <Later of={gallery} props={{}} />
const TimelineView = (): ReactElement => <Later of={timeline} props={{}} />
const VIEW: Record<ViewType, ComponentType> = { list: ListView, table: TableView, board: BoardView, calendar: CalendarView, gallery: GalleryView, timeline: TimelineView }
const ICON: Record<string, LucideIcon> = { all: NotebookText, favorites: Star, archived: Archive, unassigned: Inbox, project: Folder, tag: Hash, smart: FolderSearch }
const EMPTY: Record<string, Msg> = {
  favorites: trLater('기록을 우클릭해 즐겨찾기에 넣으면 여기에 모입니다.'), archived: trLater('보관한 기록이 여기에 모입니다.'), unassigned: trLater('프로젝트를 정하지 않은 기록이 없습니다.'), smart: trLater('스마트 폴더 조건에 맞는 기록이 없습니다.')
}

export function CollectionView({ scope }: { scope: string }): ReactElement {
  // 범위가 바뀌면 이전 범위의 목록이나 선택이 잠깐이라도 보이지 않도록 새로 시작한다
  return <Collection key={scope} scope={scope} />
}
function Collection({ scope }: { scope: string }): ReactElement {
  const { coll, error, retry } = useCollectionState(scope)
  const projects = useProjectMap()
  const { data: list = [] } = useProjects()
  const smart = useSmartFolders().data ?? []
  const [kind, arg] = splitScope(scope)
  const title = scopeTitle(scope, projects, smart)
  useCommand('view_cycle', () => { if (coll) coll.setType(VIEW_TYPES[(VIEW_TYPES.indexOf(coll.view.type) + 1) % VIEW_TYPES.length]!) }, !!coll)
  const shown = coll && coll.rows.length !== coll.all.length ? tr('{n} / {n2}개', { n: num(coll.rows.length), n2: num(coll.all.length) }) : coll ? tr('{n}개', { n: num(coll.all.length) }) : undefined
  return (
    <Page label={title}>
      <PageHead icon={ICON[kind] ?? FileText} emoji={kind === 'project' ? projects.get(arg)?.icon : null} color={kind === 'project' ? projects.get(arg)?.color : undefined} title={kind === 'tag' ? arg : title} meta={shown}>
        {kind === 'project' && projects.has(arg) && <Button icon={FileChartColumn} onClick={() => showReport([...withSubs(list, arg)])}>{tr('진행 상황 보고서')}</Button>}
        {coll && kind !== 'archived' && <Button variant="primary" icon={Plus} onClick={() => void coll.create()}>{tr('새 기록')}</Button>}
      </PageHead>
      {coll && kind === 'project' && <ProjectBand id={arg} color={projects.get(arg)?.color} entries={coll.all} />}
      {coll && kind === 'project' && <Later key={arg} of={elsewhere} props={{ id: arg }} />}
      {coll ? <CollProvider value={coll}><Toolbar /><Body kind={kind} /><BulkBar /></CollProvider> : error ? <Failed failed={tr('기록을 불러오지 못했습니다')} error={error} retry={retry} /> : <Loading />}
    </Page>
  )
}
function Body({ kind }: { kind: string }): ReactElement {
  const c = useColl()
  const View = VIEW[c.view.type]
  const values = c.values
  const find = useMemo(() => c.targetsOf, [c.targetsOf])
  // 달력·타임라인·보드·표는 비어 있어도 틀이 있어야 바로 추가할 수 있다
  const bare = !c.rows.length && (c.view.type === 'list' || c.view.type === 'gallery' || c.view.type === 'timeline' || c.all.length > 0) && c.view.type !== 'calendar'
  if (bare)
    return (
      <div className={v.none}>
        {c.all.length ? (
          <EmptyState icon={SearchX} title={tr('조건에 맞는 기록이 없습니다')}>
            <Button size="sm" onClick={() => { c.setQuery(''); c.update({ conditions: undefined, match: undefined }) }}>{tr('검색어와 필터 지우기')}</Button>
          </EmptyState>
        ) : (
          <EmptyState icon={FileText} title={tr('기록이 없습니다')}><p style={{ color: 'var(--text-muted)', fontSize: 13 }}>{tr(EMPTY[kind] ?? trLater('새 기록을 만들어 시작하세요.'))}</p></EmptyState>
        )}
      </div>
    )
  return <EntryContext find={find} map={c.map} values={values}><div className={v.body}><View /></div></EntryContext>
}
