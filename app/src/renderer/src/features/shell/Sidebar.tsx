/** 왼쪽 사이드바: 고정 이동 항목, 트리, 작은 달력, 도구 줄 */
import { useQueryClient } from '@tanstack/react-query'
import { Building2, ChevronDown, ChevronRight, Ellipsis, PanelLeftClose, Plus, Search, Settings, SquarePen, type LucideIcon } from 'lucide-react'
import { memo, useEffect, useRef, useState, type ReactElement } from 'react'
import { shortcutOf } from '../../../../shared/commands'
import { cx, friendlyDate, localDate, parseDate } from '../../lib/format'
import { useCompany, useEntries, useSettings, useTags, useTasks } from '../../lib/queries'
import { formatShortcut, runCommand } from '../../lib/shortcuts'
import { sameRoute, useRoute, useUi, type Route } from '../../lib/store'
import { toastError } from '../../lib/toast'
import { ContextMenu, Glide, IconButton, Menu } from '../../ui'
import { ToolsMenu, useHasTools } from '../tools'
import { MiniCalendar, openWeek, showHomeDate } from '../views'
import { useReportView } from '../views/page-view'
import { addTag, createEntry, groupTag, openEntry, openRoute, titleOf } from './actions'
import { tagMenu } from './menus'
import { MarkIcon, PAGES, SCOPES } from './route'
import { ENTRIES_MIME, SidebarTree, TAG_MIME } from './SidebarTree'
import { toggleSidebar, useShell } from './state'
import { ALL_TAGS, canGroupTag, topTags } from './tree'
import s from './sidebar.module.css'
import icon from '../../../../../build/icon-win.svg'
import { named, tr } from '../../../../shared/i18n'
import { useLang } from '../../lib/lang'

const pressHandlers = (run: (e: React.MouseEvent) => void): { onClick: (e: React.MouseEvent) => void; onAuxClick: (e: React.MouseEvent) => void } => ({
  onClick: run,
  onAuxClick: (e) => { if (e.button === 1) run(e) }
})

function NavItem({ icon: Icon, label, shortcut, count, route, onOpen }: { icon: LucideIcon; label: string; shortcut?: string; count?: number; route?: Route; onOpen?: (e: React.MouseEvent) => void }): ReactElement {
  const current = useRoute()
  const active = !!route && sameRoute(current, route)
  return (
    <button type="button" className={s.nav} aria-current={active ? 'page' : undefined} {...pressHandlers((e) => { if (route) openRoute(route, e); onOpen?.(e) })}>
      <Icon size={16} />
      <span className="truncate">{label}</span>
      {shortcut && <kbd aria-hidden>{formatShortcut(shortcut)}</kbd>}
      {!!count && <span className={s.navCount} title={tr('오늘까지 할 일')}>{count}</span>}
    </button>
  )
}
function TasksItem(): ReactElement {
  const { data } = useTasks({ to: localDate() })
  return <NavItem icon={PAGES.tasks.icon} label={tr('할 일')} count={data?.length} route={{ type: 'tasks' }} />
}

const MORE: Exclude<Route, { type: 'entry' | 'tool' }>[] = [{ type: 'decisions' }, { type: 'files' }, { type: 'graph' }, { type: 'stats' }, { type: 'collection', scope: 'archived' }]

export const Sidebar = memo(function Sidebar(): ReactElement {
  useLang()
  const settings = useSettings()
  const key = (id: string): string => shortcutOf(id, settings)
  // ref 객체로 넘기면 다시 나타날 때 트리가 먼저 계산되어 빈 채로 남는다. 상태로 두어 붙은 뒤 다시 그리게 한다
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null)
  const route = useRoute()
  const hasTools = useHasTools()
  const navs = useRef<HTMLDivElement>(null)
  return (
    <nav className={s.sidebar} aria-label={tr('사이드바')}>
      <div className={cx(s.head, 'drag')}>
        <div className={s.brand} aria-hidden><img src={icon} alt="" draggable={false} /><span className="truncate">DotMemo</span></div>
        <CompanyMark />
        <div className={cx(s.headButtons, 'no-drag')}>
          <IconButton icon={PanelLeftClose} label={tr('사이드바 닫기')} shortcut={key('sidebar_toggle')} onClick={toggleSidebar} />
          <IconButton icon={SquarePen} label={tr('새 기록')} shortcut={key('new_entry')} onClick={() => runCommand('new_entry')} />
        </div>
      </div>
      <div className={s.navs} ref={navs}>
        <Glide of={navs} sig={route} to='[aria-current="page"]' />
        <button type="button" className={s.search} onClick={() => runCommand('quick_switcher')}>
          <Search size={15} /><span>{tr('찾기')}</span><kbd aria-hidden>{formatShortcut(key('quick_switcher'))}</kbd>
        </button>
        <NavItem icon={PAGES.home.icon} label={tr(PAGES.home.label)} shortcut={key('today')} route={{ type: 'home' }} onOpen={() => showHomeDate(null)} />
        <TasksItem />
        <NavItem icon={PAGES.calendar.icon} label={tr('달력')} route={{ type: 'calendar' }} />
        <NavItem icon={SCOPES['all']!.icon} label={tr('모든 기록')} route={{ type: 'collection', scope: 'all' }} />
        <NavItem icon={PAGES.report.icon} label={tr(PAGES.report.label)} route={{ type: 'report' }} onOpen={() => useReportView.setState({ picked: null })} />
        {hasTools && <div className={s.toolsRow}><NavItem icon={PAGES.tools.icon} label={tr(PAGES.tools.label)} route={{ type: 'tools' }} /><ToolsMenu className={s.down} /></div>}
      </div>
      <div ref={setScroller} className={s.scroll}>
        <SidebarTree scroller={scroller} />
        <TagChips />
        <CalendarSection />
      </div>
      <div className={s.foot}>
        <Menu
          side="top"
          trigger={<button type="button" className={s.more} data-active={MORE.some((r) => sameRoute(r, route))}><Ellipsis size={16} /><span className="truncate">{tr('정한 것, 파일, 통계')}</span></button>}
          items={named(MORE.map((r) => { const m = r.type === 'collection' ? SCOPES[r.scope]! : PAGES[r.type]; return { label: m.label, icon: m.icon, onSelect: () => openRoute(r) } }))}
        />
        <IconButton icon={PAGES.trash.icon} label={tr('휴지통')} shortcut={key('trash')} active={route.type === 'trash'} {...pressHandlers((e) => openRoute({ type: 'trash' }, e))} />
        <IconButton icon={Settings} label={tr('설정')} shortcut={key('settings')} onClick={() => { if (!runCommand('settings')) useUi.getState().showDialog('settings') }} />
      </div>
    </nav>
  )
})

/** 사내 모드가 켜져 있다는 표시. 누르면 설정으로 간다 */
function CompanyMark(): ReactElement | null {
  if (!useCompany()?.on) return null
  return (
    <button
      type="button" className={cx(s.company, 'no-drag')} title={tr('사내 모드가 켜져 있습니다')} aria-label={tr('사내 모드 설정')}
      onClick={() => useUi.getState().showDialog('settings', 'company')}
    >
      <Building2 size={14} /><span>{tr('사내 모드')}</span>
    </button>
  )
}

/** 자주 쓰는 태그. 전부 볼 때는 트리에 '모든 태그'로 펼친다 */
function TagChips(): ReactElement | null {
  const { data: tags } = useTags()
  const all = useShell((x) => x.expanded.has(ALL_TAGS))
  const route = useRoute()
  const [over, setOver] = useState<string | null>(null)
  const drag = useRef<string | null>(null)
  if (!tags?.length) return null
  const toggle = (on: boolean): void => { useShell.getState().toggle(ALL_TAGS, on); if (on && useShell.getState().closed.has('tags')) useShell.getState().toggleSection('tags') }
  if (all) return <button type="button" className={s.allTags} onClick={() => toggle(false)}>{tr('자주 쓰는 태그만 보기')}</button>
  return (
    <section className={s.tags} data-flip="tags" aria-label={tr('자주 쓰는 태그')}>
      <h2>{tr('자주 쓰는 태그')}</h2>
      <div>
        {topTags(tags).map((t) => (
          <ContextMenu key={t.id} items={() => tagMenu({ name: t.name, label: t.name, tag: t, children: [] }, tags)}>
            <button
              type="button" className={s.tag} data-over={over === t.id} aria-current={route.type === 'collection' && route.scope === `tag:${t.name}` ? 'page' : undefined} title={tr('{name}, 기록 {entryCount}개', { name: t.name, entryCount: t.entryCount ?? 0 })}
              draggable
              onDragStart={(e) => { drag.current = t.name; e.dataTransfer.setData(TAG_MIME, t.name); e.dataTransfer.effectAllowed = 'move' }}
              onDragEnd={() => { drag.current = null; setOver(null) }}
              onDragOver={(e) => { if (drag.current ? canGroupTag(drag.current, t.name) : e.dataTransfer.types.includes(ENTRIES_MIME)) { e.preventDefault(); setOver(t.id) } }}
              onDragLeave={() => setOver(null)}
              onDrop={(e) => {
                setOver(null)
                if (drag.current) {
                  e.preventDefault()
                  if (canGroupTag(drag.current, t.name)) void groupTag(drag.current, t.name).catch(toastError)
                  return
                }
                const ids = JSON.parse(e.dataTransfer.getData(ENTRIES_MIME) || '[]') as string[]
                if (ids.length) { e.preventDefault(); void addTag(ids, t.name).catch(toastError) }
              }}
              {...pressHandlers((e) => openRoute({ type: 'collection', scope: `tag:${t.name}` }, e))}
            ><span className="truncate">{t.name}</span></button>
          </ContextMenu>
        ))}
        <button type="button" className={s.allTags} onClick={() => toggle(true)}>{tr('모두 {n}개', { n: tags.length })}</button>
      </div>
    </section>
  )
}

/** 날짜를 고르면 그날의 기록을 달력 아래에 바로 보여 준다 */
function CalendarSection(): ReactElement {
  const open = useShell((x) => !x.closed.has('calendar'))
  const [date, setDate] = useState<string | null>(null)
  const root = useRef<HTMLElement>(null)
  // 사이드바 맨 아래에 있어, 펼치거나 날짜를 고르면 새로 나온 부분이 보이게 올린다
  const reveal = (): void => { void root.current?.scrollIntoView({ block: 'nearest' }) }
  return (
    <section ref={root} className={s.calendar} data-flip="calendar">
      <button type="button" className={s.sectionButton} aria-expanded={open} onClick={() => { useShell.getState().toggleSection('calendar'); setTimeout(reveal, 0) }}>
        <span>{tr('작은 달력')}</span>
        {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
      </button>
      {open && <MiniCalendar value={date} onSelect={(d) => setDate(d === date ? null : d)} onWeek={openWeek} />}
      {open && date && <DayEntries date={date} onReady={reveal} />}
    </section>
  )
}
function DayEntries({ date, onReady }: { date: string; onReady: () => void }): ReactElement {
  const client = useQueryClient()
  const { data, isError } = useEntries({ dateFrom: date, dateTo: date })
  // biome-ignore lint/correctness/useExhaustiveDependencies: 목록 길이가 바뀔 때만 다시 맞춘다
  useEffect(() => { onReady() }, [data?.length])
  const title = date === localDate() ? tr('오늘') : friendlyDate(date)
  const create = (): void => {
    const d = parseDate(date)
    const name = tr('{getFullYear}년 {n}월 {getDate}일', { getFullYear: d.getFullYear(), n: String(d.getMonth() + 1).padStart(2, '0'), getDate: String(d.getDate()).padStart(2, '0') })
    // 그 날의 첫 기록은 일지라 기본 템플릿을 넣지 않는다
    void createEntry({ entryDate: date, ...(data?.length ? {} : { title: name, content: '' }) }).catch(toastError)
  }
  return (
    <div className={s.day}>
      <div className={s.dayHead}>
        <span>{title}</span>
        <IconButton size="sm" icon={Plus} label={tr('이 날짜로 새 기록')} onClick={create} />
      </div>
      {isError && <button type="button" className={s.hint} onClick={() => void client.invalidateQueries({ queryKey: ['entries'] })}>{tr('불러오지 못했습니다. 다시 시도')}</button>}
      {data?.map((e) => (
        <button key={e.id} type="button" className={s.dayRow} {...pressHandlers((ev) => openEntry(e.id, ev))}>
          <MarkIcon mark={{ icon: PAGES.calendar.icon, emoji: e.icon }} size={15} />
          <span className="truncate">{titleOf(e.title)}</span>
        </button>
      ))}
      {data?.length === 0 && <button type="button" className={s.hint} onClick={create}>{tr('이날 기록이 없습니다. 새 기록 만들기')}</button>}
    </div>
  )
}
