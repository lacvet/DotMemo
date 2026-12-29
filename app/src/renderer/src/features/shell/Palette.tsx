/** 통합 검색 창: 빠른 전환, 본문 검색, 명령(>) */
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AppWindow, Archive, ArrowRight, Bell, BookOpen, CalendarCheck, CalendarDays, CalendarPlus, ChartColumn, CircleQuestionMark, Code, Columns2, Combine, Copy,
  DatabaseBackup, Diamond, FileChartColumn, FileInput, FileOutput, FilePlus2, FileText, FolderOpen, FolderPlus, Hash, History, House, Keyboard,
  LayoutTemplate, ListTodo, ListTree, Lock, Maximize, Megaphone, Network, PanelLeft, PanelRight, Pin, Printer, Repeat, Replace, Save, Search, Settings,
  Sparkles, SquareChevronRight, Star, Timer, Trash2, Waypoints, X, Zap, Palette as Palette_, type LucideIcon, FilePenLine } from 'lucide-react'
import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import { CATEGORIES, COMMANDS, shortcutOf } from '../../../../shared/commands'
import { original, tr, trLater } from '../../../../shared/i18n'
import { num } from '../../../../shared/i18n/dates'
import { THEMES } from '../../../../shared/settings'
import type { EntryTitle, FileHit, Project, SearchHit, SearchQuery } from '../../../../shared/types'
import { api, isMac } from '../../lib/api'
import { friendlyDate } from '../../lib/format'
import { useEntryTitles, useProjects, useSettings, useTags } from '../../lib/queries'
import { trRich } from '../../lib/rich'
import { canRun, formatShortcut, runCommand } from '../../lib/shortcuts'
import { currentEntryId, useUi } from '../../lib/store'
import { toastError } from '../../lib/toast'
import { Dialog } from '../../ui'
import { FilePeek, useFiles } from '../files'
import { toolIconOf } from '../tools'
import { contextDefaults, createEntry, openEntry, openRoute, openSplit, titleOf } from './actions'
import { findNames, plainSnippet, rank, scoreText } from './match'
import { fileItems, Marked, Results, SPACED, toEntry, useDebounced, type BodyProps, type Item } from './PaletteList'
import { parseRecent } from './persist'
import { PLACES, type Place } from './places'
import s from './palette.module.css'

/** 현재 기록이 있어야 쓸 수 있는 명령 */
const NEEDS_ENTRY = new Set(['save', 'next_meeting', 'duplicate', 'merge_entries', 'delete_entry', 'pin_toggle', 'favorite_toggle', 'archive_toggle', 'print', 'mind_map', 'open_in_window', 'find', 'replace', 'snapshots', 'toc_panel', 'reading_mode', 'source_mode', 'typewriter_mode', 'paragraph_focus', 'word_wrap', 'right_panel_toggle'])
/** 글자를 고른 상태에서만 뜻이 있어 팔레트에는 넣지 않는다 */
const HIDDEN = new Set(['command_palette', 'quick_switcher', 'recent_access', 'bold', 'italic', 'strikethrough', 'code', 'link', 'undo', 'redo'])

const loadFull = () => import('./FullSearch')
const FullSearch = lazy(loadFull)

export function Palette({ name, arg }: { name: 'palette' | 'switcher' | 'search'; arg?: unknown }): ReactElement {
  const split = typeof arg === 'object' && arg !== null && (arg as { split?: boolean }).split === true
  const [full, setFull] = useState(name === 'search')
  const [peek, setPeek] = useState<{ hit: FileHit; text: string } | null>(null)
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  const client = useQueryClient()
  const [query, setQuery] = useState(name === 'palette' ? '>' : name === 'search' && typeof arg === 'string' ? arg : '')
  const commands = !full && query.startsWith('>')
  const close = (): void => useUi.getState().closeDialog()
  const input = useRef<HTMLInputElement>(null)
  const label = full ? tr('본문까지 검색') : commands ? tr('명령 실행') : split ? tr('옆에 열 기록 찾기') : tr('기록, 본문, 프로젝트, 태그 찾기')
  const Icon = full ? Search : commands ? SquareChevronRight : ArrowRight
  // 열 때 한 번만 '>' 뒤에 둔다. 초점이 올 때마다 옮기면 다른 창에 다녀온 뒤 이어 친 글자가 앞에 끼어든다
  useLayoutEffect(() => { if (name === 'palette') input.current?.setSelectionRange(1, 1) }, [name])
  // 빠른 전환에서 '본문까지 검색'으로 넘어갈 때 기다리지 않게 미리 읽는다
  useEffect(() => void loadFull(), [])
  const props: BodyProps = { query, setQuery: (q) => { setQuery(q); input.current?.focus() }, close, input, onPeek: (hit, text) => setPeek({ hit, text }) }
  return (
    <Dialog title={label} width={640} top bare onClose={close} className={s.dialog}>
      <div className={s.head}>
        <Icon size={18} />
        <input
          ref={input}
          autoFocus
          role="combobox"
          aria-expanded
          aria-controls="palette-list"
          aria-label={label}
          value={query}
          placeholder={label}
          spellCheck={false}
          onChange={(e) => setQuery(e.target.value)}
        />
        <span ref={setSlot} className={s.slot} />
        {query && query !== '>' && <button type="button" tabIndex={-1} aria-label={tr('지우기')} onClick={() => props.setQuery(commands ? '>' : '')}><X size={15} /></button>}
      </div>
      {full ? <Suspense fallback={null}><FullSearch {...props} slot={slot} /></Suspense> : commands ? <Commands {...props} /> : <Switcher {...props} split={split} toFull={() => { setFull(true); input.current?.focus() }} />}
      {peek && (
        <Suspense fallback={null}>
          <FilePeek
            hit={peek.hit} text={peek.text} backTo={() => input.current}
            onClose={() => setPeek(null)}
            onEntry={() => { close(); openEntry(peek.hit.entryId) }}
            onRetry={() => { setPeek(null); void client.invalidateQueries({ queryKey: ['search'] }) }}
          />
        </Suspense>
      )}
    </Dialog>
  )
}

// ── 빠른 전환 ──
export function matchEntries(entries: readonly EntryTitle[], query: string, projects: ReadonlyMap<string, Project>, limit = 20): EntryTitle[] {
  return rank(entries, (e) => {
    const p = e.projectId ? projects.get(e.projectId) : undefined
    const score = Math.max(scoreText(e.title, query), p ? scoreText(p.name, query) - 40 : 0)
    return score > 0 ? score + (e.isPinned ? 2 : 0) + (e.isFavorite ? 3 : 0) : 0
  }, limit).map((r) => r.item)
}
const newItem = (title: string, group: string | undefined, close: () => void): Item => ({
  key: 'new', group, mark: { icon: FilePlus2 }, title: tr('‘{title}’ 새 기록 만들기', { title }),
  run: (e) => { close(); const newTab = isMac ? e.metaKey : e.ctrlKey; void contextDefaults().then((d) => createEntry({ ...d, title }, { newTab })).catch(toastError) }
})
function Switcher({ query, close, input, split, toFull, onPeek }: BodyProps & { split: boolean; toFull: () => void }): ReactElement {
  const { data: entries, isError } = useEntryTitles()
  const { data: projects = [] } = useProjects()
  const { data: tags = [] } = useTags()
  const settings = useSettings()
  const q = query.trim()
  const names = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects])
  const recent = settings['recent_entry_ids']
  // 검색은 메인에서 하므로 글자마다 찾지 않고 멈췄을 때 한 번만 찾는다
  const long = !split && [...q].length >= 2
  const text = useDebounced(q, 150)
  // 제목으로 나온 기록(20개까지)을 빼고도 5개가 남게 넉넉히 받는다
  const request: SearchQuery = { text, textMode: 'content', archiveMode: 'active', limit: 25 }
  const body = useQuery({ queryKey: ['search', request], queryFn: () => api.search.query(request), enabled: long && text === q, gcTime: 30_000 })
  const hits = long && text === q ? body.data : undefined
  const looking = long && !hits && !(text === q && body.isError)
  // 파일은 옆에 열 수 없어 옆에 열기에서는 찾지 않는다
  const files = useFiles({ text, archiveMode: 'active' }, long && text === q)
  /** 적은 말이 제목 그대로인 기록이 있다 */
  const same = useMemo(() => !!q && !!entries?.some((e) => e.title.trim().toLowerCase() === q.toLowerCase()), [entries, q])
  const { items, hold } = useMemo((): { items: Item[]; hold: boolean } => {
    const all = entries ?? []
    const entryItem = (e: EntryTitle, group: string): Item => ({
      key: e.id, group, mark: { icon: FileText, emoji: e.icon }, tint: (e.projectId && names.get(e.projectId)?.color) || undefined,
      title: <Marked text={titleOf(e.title)} terms={q ? [q] : []} />,
      note: <>{e.projectId && names.get(e.projectId)?.name}<time>{friendlyDate(e.entryDate)}</time></>,
      run: (ev) => { close(); if (split) openSplit(e.id); else openEntry(e.id, ev) }
    })
    if (!q) {
      const byId = new Map(all.map((e) => [e.id, e]))
      const first = parseRecent(recent).flatMap((id) => byId.get(id) ?? [])
      const seen = new Set(first.map((e) => e.id))
      const here = currentEntryId()
      return { items: [...first, ...all.filter((e) => !seen.has(e.id)).slice(0, 15)].filter((e) => e.id !== here).slice(0, 12).map((e) => entryItem(e, tr('최근 기록'))), hold: false }
    }
    const titled = matchEntries(all, q, names).map((e) => entryItem(e, tr('기록@@하나')))
    if (split) return { items: titled, hold: false }
    const shown = new Set(titled.map((x) => x.key))
    // 화면 이름을 그대로 적었으면 그 화면이 맨 앞이다. 같은 제목의 기록이 있으면 하던 대로 기록을 먼저 연다
    const placeItem = (p: Place): Item => ({
      key: `go:${p.id}`, group: tr('화면'), mark: { icon: p.icon }, title: <Marked text={tr(p.label)} terms={[q]} />,
      note: p.command && shortcutOf(p.command, settings) ? <kbd>{formatShortcut(shortcutOf(p.command, settings))}</kbd> : undefined,
      run: (e) => { close(); if (p.route) openRoute(p.route, e); else void runCommand(p.command!) }
    })
    const projectItem = (p: Project, group: string): Item => ({
      key: `p:${p.id}`, group, mark: { icon: FileText, emoji: p.icon, color: p.color },
      title: <Marked text={p.name} terms={[q]} />, note: tr('{entryCount}개', { entryCount: num(p.entryCount) }),
      run: (e) => { close(); openRoute({ type: 'collection', scope: `project:${p.id}` }, e) }
    })
    const places = findNames(PLACES, q)
    const first = !same ? places.filter((x) => x.exact) : []
    // 프로젝트 이름을 그대로 적었을 때도 같다. 그러지 않으면 그 프로젝트의 기록이 먼저 열린다
    const named = same ? [] : projects.filter((p) => p.name.trim().toLowerCase() === q.toLowerCase())
    const out = [...first.map((x) => placeItem(x.item)), ...named.map((x) => projectItem(x, tr('프로젝트'))), ...titled]
    // 제목으로 나온 것이 없으면 본문까지 찾아본 뒤에 첫 줄을 정한다
    const hold = (!entries && !isError) || (!out.length && looking)
    const body = (hits ?? []).filter((x) => !shown.has(x.entryId))
    const bodyItem = (h: SearchHit): Item => ({
      key: h.entryId, group: h.spaced ? tr(SPACED) : tr('본문'), mark: { icon: FileText, emoji: h.icon }, tint: (h.projectId && names.get(h.projectId)?.color) || undefined, title: titleOf(h.title), detail: h.snippet ? <Marked text={plainSnippet(h.snippet, h.terms)} terms={h.terms} /> : undefined,
      note: <>{h.projectName}<time>{friendlyDate(h.entryDate)}</time></>,
      run: (e) => { close(); openEntry(h.entryId, e, { kind: 'find', words: h.terms }) }
    })
    out.push(...body.filter((h) => !h.spaced).slice(0, 5).map(bodyItem))
    const literal = out.length
    // 띄어쓰기만 다른 것은 모두 네 줄까지만 채운다. '새 기록 만들기'가 화면 밖으로 밀리지 않는다
    out.push(...body.filter((h) => h.spaced).slice(0, Math.max(0, 4 - literal)).map(bodyItem))
    // 글자 그대로 맞는 것이 없으면 바로 아래에서 새로 만들 수 있다. 아무것도 없으면 맨 앞이라 Enter로 만든다. 찾지 못했을 때(오류)는 앞세우지 않는다
    const none = !literal && !hold && (!long || !!hits)
    out.push(...places.filter((x) => !first.includes(x)).map((x) => placeItem(x.item)))
    if (none) out.push(newItem(q, tr('새로 만들기'), close))
    out.push(...rank(projects, (p) => scoreText(p.name, q), 4).filter((x) => !named.includes(x.item)).map((x) => projectItem(x.item, tr('프로젝트와 태그'))))
    for (const { item: t } of rank(tags, (t) => scoreText(t.name, q.replace(/^#/, '')), 4))
      out.push({ key: `t:${t.id}`, group: tr('프로젝트와 태그'), mark: { icon: Hash }, title: <Marked text={t.name} terms={[q.replace(/^#/, '')]} />, note: tr('{entryCount}개', { entryCount: num((t.entryCount ?? 0)) }), run: (e) => { close(); openRoute({ type: 'collection', scope: `tag:${t.name}` }, e) } })
    out.push({ key: 'full', group: tr('다른 방법'), mark: { icon: Search }, title: tr('모든 결과 보기'), run: toFull })
    if (!none && !same) out.push(newItem(q, tr('다른 방법'), close))
    return { items: out, hold }
  }, [entries, isError, projects, tags, names, settings, q, recent, split, close, toFull, long, hits, looking, same])
  const make = !split && !!q && !!entries && !same ? newItem(q, undefined, close).run : undefined
  // 파일은 늘 맨 끝에 붙는다. 맞는 것이 없을 때의 첫 줄은 여전히 '새 기록 만들기'다
  const tail = long && text === q
    ? fileItems(files, tr('첨부 파일@@묶음'), false, (e, hit) => { if (toEntry(e)) { close(); openEntry(hit.entryId, e) } else onPeek(hit, text) }).slice(0, 3)
    : []
  return <Results items={tail.length ? [...items, ...tail] : items} input={input} resetKey={q} hold={hold} onMake={make} empty={isError ? <p className={s.empty}>{tr('기록 목록을 불러오지 못했습니다. 창을 닫고 다시 열어 보세요.')}</p> : entries ? <p className={s.empty}>{q ? tr('‘{q}’에 맞는 기록이 없습니다.', { q }) : tr('아직 기록이 없습니다.')}</p> : null} />
}

// ── 명령 ──
function Commands({ query, close, input }: BodyProps): ReactElement {
  const settings = useSettings()
  const q = query.slice(1).trim()
  const recent = settings['v5_recent_commands'] ?? ''
  const pinned = settings['v5_pinned_commands'] ?? ''
  const items = useMemo((): Item[] => {
    const entry = currentEntryId()
    const recentIds = parseRecent(recent)
    const pinnedIds = parseRecent(pinned)
    const all = [
      ...COMMANDS.filter((c) => !HIDDEN.has(c.id) && canRun(c.id) && (entry || !NEEDS_ENTRY.has(c.id))).map((c) => ({ id: c.id, name: tr(c.name), also: original(c.name), group: tr(CATEGORIES[c.category]), go: c.category === 'go', shortcut: shortcutOf(c.id, settings), run: () => void runCommand(c.id) })),
      ...[{ value: 'SystemAuto', label: trLater('시스템 설정 따르기') }, ...THEMES].map((t) => ({ id: `theme:${t.value}`, name: tr('테마: {label}', { label: tr(t.label) }), also: '', group: tr('테마'), go: false, shortcut: '', run: () => void api.settings.set('theme', t.value).catch(toastError) }))
    ]
    const pin = (id: string): void => void api.settings.set('v5_pinned_commands', (pinnedIds.includes(id) ? pinnedIds.filter((x) => x !== id) : [...pinnedIds, id]).join(',')).catch(toastError)
    const pick = (ids: string[], group: string): Item[] => ids.flatMap((id) => all.find((c) => c.id === id) ?? []).map((c) => item(c, group))
    const item = (c: (typeof all)[number], group?: string): Item => ({
      key: `${group ?? ''}${c.id}`, group: group ?? (q ? undefined : c.group), mark: { icon: iconOf(c.id, c.go) },
      title: <Marked text={c.name} terms={q ? [q] : []} />,
      note: c.shortcut ? <kbd>{formatShortcut(c.shortcut)}</kbd> : undefined,
      pin: { on: pinnedIds.includes(c.id), toggle: () => pin(c.id) },
      // 입력란에서 ⌘/Ctrl+Enter를 누르면 고정하거나 푼다
      run: (e) => { if (isMac ? e.metaKey : e.ctrlKey) return pin(c.id); void api.settings.set('v5_recent_commands', [c.id, ...recentIds.filter((x) => x !== c.id)].slice(0, 5).join(',')).catch(toastError); close(); c.run() }
    })
    if (q) return rank(all, (c) => Math.max(scoreText(c.name, q), scoreText(c.also, q), scoreText(c.id.replace(/_/g, ' '), q) - 20, scoreText(c.group, q) - 40), 40).map((r) => item(r.item))
    return [...pick(pinnedIds, tr('고정@@상태')), ...pick(recentIds.filter((id) => !pinnedIds.includes(id)), tr('최근 사용')), ...all.map((c) => item(c))]
  }, [q, settings, recent, pinned, close])
  return <Results items={items} input={input} resetKey={q} empty={<p className={s.empty}>{tr('‘{q}’에 맞는 명령이 없습니다.', { q })}</p>} footer={<><span>{trRich('<kbd>↑↓</kbd> 이동', { kbd: (x) => <kbd>{x}</kbd> })}</span><span>{trRich('<kbd>Enter</kbd> 실행', { kbd: (x) => <kbd>{x}</kbd> })}</span><span className={s.push}><kbd>{isMac ? '⌘' : 'Ctrl+'}Enter</kbd>{' '}{tr('맨 위에 고정')}</span></>} />
}
const ICONS: Record<string, LucideIcon> = {
  new_entry: FilePlus2, new_meeting: CalendarPlus, next_meeting: CalendarPlus, new_from_template: LayoutTemplate, templates: LayoutTemplate, today: CalendarCheck, carry_over: ListTodo, go_tasks: ListTodo, go_decisions: Diamond, save: Save, duplicate: Copy, merge_entries: Combine, delete_entry: Trash2, trash: Trash2,
  pin_toggle: Pin, favorite_toggle: Star, archive_toggle: Archive, new_project: FolderPlus, quick_capture: Zap, open_file: FolderOpen, import_md: FileInput, export: FileOutput, ai: Sparkles, ai_ask: Sparkles, ai_plan: Sparkles, company_form: FilePenLine, print: Printer, global_search: Search,
  go_home: House, go_calendar: CalendarDays, sidebar_toggle: PanelLeft, right_panel_toggle: PanelRight, toc_panel: ListTree, focus_mode: Maximize, reading_mode: BookOpen, source_mode: Code, split_view: Columns2,
  graph_view: Waypoints, mind_map: Network, stats_dashboard: ChartColumn, open_in_window: AppWindow, find: Search, replace: Replace, replace_all: Replace, snapshots: History, reminders: Bell, focus_timer: Timer, backup: DatabaseBackup,
  settings: Settings, lock: Lock, cheatsheet: Keyboard, shortcut_guide: CircleQuestionMark, whats_new: Megaphone, recurring: Repeat, report: FileChartColumn
}
const iconOf = (id: string, go: boolean): LucideIcon => ICONS[id] ?? toolIconOf(id) ?? (id.startsWith('theme:') ? Palette_ : go ? ArrowRight : SquareChevronRight)
