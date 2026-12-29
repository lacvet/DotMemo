/** 모아보기의 상태: 저장된 보기, 계산된 목록, 선택. 각 보기 화면은 useColl()만 쓴다. */
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { api, type EntrySummary, type Project, type PropertyValue, type SavedView, type ViewType } from '../../../lib/api'
import { useLang } from '../../../lib/lang'
import { useEntries, usePropertyDefs, useProjects, useSettings, useSmartFolderEntries, useSmartFolders, useTags, useViews } from '../../../lib/queries'
import { useUi } from '../../../lib/store'
import { toast, toastError } from '../../../lib/toast'
import { createEntry } from '../actions'
import { buildFields, type Change, type Field, type ValueMap } from '../model/fields'
import { createFrom, effectiveSorts, filterEntries, groupEntries, searchEntries, sortEntries, type Group, type SortRule, type ViewCfg } from '../model/query'
import { scopeCreate, scopeFilter, splitScope } from '../model/scope'
import { type Msg, original, tr, trLater } from '../../../../../shared/i18n'

export type View = Omit<SavedView, 'config'> & { config: ViewCfg }
export const VIEW_TYPES: readonly ViewType[] = ['list', 'table', 'board', 'calendar', 'gallery', 'timeline']
export const VIEW_LABEL: Record<ViewType, Msg> = { list: trLater('목록'), table: trLater('표'), board: trLater('보드'), calendar: trLater('달력'), gallery: trLater('갤러리'), timeline: trLater('타임라인') }
const ACTIVE_KEY = 'v5_views_active'
/** 저장된 보기가 아직 없을 때 보여 줄 기본 보기. 처음 바꿀 때 같은 id로 저장된다 */
/** 이름을 따로 정하지 않은 보기는 종류의 한국어 이름으로 저장한다. 보일 때 지금 언어로 옮긴다: '표 2' → 'Table 2' */
const AUTO = /^(.+?)( \d+)?$/
const autoOf = (name: string): [label: Msg, no: string] | null => {
  const m = AUTO.exec(name)
  const label = m && Object.values(VIEW_LABEL).find((l) => original(l) === m[1])
  return label ? [label, m![2] ?? ''] : null
}
export const viewName = (name: string): string => {
  const auto = autoOf(name)
  return auto ? tr(auto[0]) + auto[1] : name
}
const defaultView = (scope: string): View => ({ id: `default:${scope}`, scope, name: original(VIEW_LABEL.list), type: 'list', config: {}, sortOrder: 0 })

export interface SavedViews {
  views: View[]
  view: View
  ready: boolean
  select(id: string): void
  save(v: View): void
  update(patch: Partial<ViewCfg>): void
  setType(type: ViewType): void
  add(type: ViewType): void
  duplicate(v: View): void
  remove(v: View): void
  move(id: string, to: number): void
}

export function useSavedViews(scope: string, settings: Record<string, string>): SavedViews {
  const q = useViews(scope)
  const qc = useQueryClient()
  const [picked, setPicked] = useState<string | null>(null)
  const views = useMemo(() => (q.data?.length ? (q.data as View[]) : [defaultView(scope)]), [q.data, scope])
  const saved = useMemo(() => {
    try { return JSON.parse(settings[ACTIVE_KEY] || '{}') as Record<string, string> } catch { return {} }
  }, [settings])
  const view = views.find((v) => v.id === (picked ?? saved[scope])) ?? views[0]!
  const latest = useRef({ views, view, saved })
  latest.current = { views, view, saved }

  return useMemo(() => {
    const cache = (next: View[]): void => void qc.setQueryData(['views', scope], next)
    const select = (id: string): void => {
      setPicked(id)
      const all = { ...latest.current.saved, [scope]: id }
      const keys = Object.keys(all)
      void api.settings.set(ACTIVE_KEY, JSON.stringify(Object.fromEntries(keys.slice(-200).map((k) => [k, all[k]])))).catch(toastError)
    }
    const persist = async (list: View[]): Promise<void> => {
      try {
        for (const v of list) await api.views.save(v)
      } catch (e) {
        void qc.invalidateQueries({ queryKey: ['views', scope] })
        toastError(e)
      }
    }
    const save = (v: View): void => {
      const cur = latest.current.views
      const next = cur.some((x) => x.id === v.id) ? cur.map((x) => (x.id === v.id ? v : x)) : [...cur, v].sort((a, b) => a.sortOrder - b.sortOrder)
      latest.current = { ...latest.current, views: next, view: latest.current.view.id === v.id ? v : latest.current.view }
      cache(next)
      void persist([v])
    }
    /** 기본 보기가 아직 저장되지 않았으면 함께 저장한다 */
    const insert = (v: View): void => {
      const next = [...latest.current.views, v].map((x, i) => ({ ...x, sortOrder: i }))
      latest.current = { ...latest.current, views: next }
      cache(next)
      void persist(next)
      select(v.id)
    }
    const unique = (name: string): string => {
      const names = new Set(latest.current.views.map((x) => x.name))
      if (!names.has(name)) return name
      let i = 2
      while (names.has(`${name} ${i}`)) i++
      return `${name} ${i}`
    }
    return {
      select,
      save,
      update: (patch) => save({ ...latest.current.view, config: { ...latest.current.view.config, ...patch } }),
      setType: (type) => {
        const v = latest.current.view
        // 이름을 따로 정하지 않은 보기는 이름도 종류를 따라간다
        const auto = !!autoOf(v.name)
        save({ ...v, type, name: auto && v.type !== type ? unique(original(VIEW_LABEL[type])) : v.name })
      },
      add: (type) => insert({ id: crypto.randomUUID(), scope, name: unique(original(VIEW_LABEL[type])), type, config: {}, sortOrder: 0 }),
      duplicate: (v) => insert({ ...v, id: crypto.randomUUID(), name: unique(tr('{name} 사본', { name: viewName(v.name) })) }),
      remove: (v) => {
        const cur = latest.current.views
        if (cur.length < 2) return
        const next = cur.filter((x) => x.id !== v.id)
        cache(next)
        if (latest.current.view.id === v.id) select(next[Math.max(0, cur.findIndex((x) => x.id === v.id) - 1)]!.id)
        void api.views.remove(v.id).then(() => toast(tr('‘{name}’ 보기를 삭제했습니다.', { name: viewName(v.name) }), { label: tr('실행 취소'), run: () => { void persist([v]); select(v.id) } }), toastError)
      },
      move: (id, to) => {
        const next = [...latest.current.views]
        const i = next.findIndex((x) => x.id === id)
        if (i < 0 || to < 0 || to >= next.length || to === i) return
        const [v] = next.splice(i, 1)
        next.splice(to, 0, v!)
        const ordered = next.map((x, n) => ({ ...x, sortOrder: n }))
        cache(ordered)
        void persist(ordered)
      },
      views,
      view,
      ready: !q.isPending
    }
  }, [qc, scope, views, view, q.isPending])
}

/** 많은 id를 질의 키에 그대로 넣지 않도록 짧은 표식으로 바꾼다 */
function stampOf(list: readonly EntrySummary[]): string {
  let h = 0
  for (const e of list) for (let i = 0; i < 8; i++) h = (Math.imul(h, 31) + e.id.charCodeAt(i)) | 0
  return `${list.length}:${h}`
}
function useValues(scope: string, list: readonly EntrySummary[] | undefined, on: boolean): { values: ValueMap; error: unknown } {
  const stamp = useMemo(() => (on && list ? stampOf(list) : ''), [list, on])
  const q = useQuery({ queryKey: ['propertyValues', 'collection', scope, stamp], queryFn: () => api.properties.values(list!.map((e) => e.id)), enabled: !!stamp, placeholderData: (p) => p })
  return { values: q.data ?? EMPTY, error: q.error }
}
const EMPTY: ValueMap = {}

export interface Coll extends SavedViews {
  scope: string
  cfg: ViewCfg
  fields: Field[]
  map: ReadonlyMap<string, Field>
  values: ValueMap
  projects: ReadonlyMap<string, Project>
  projectId: string | null
  /** 필터 전 전체 */
  all: readonly EntrySummary[]
  /** 필터·검색·정렬을 마친 목록 */
  rows: EntrySummary[]
  byId: ReadonlyMap<string, EntrySummary>
  sorts: SortRule[]
  sortSaved: boolean
  groupField: Field | null
  groups: Group[] | null
  query: string
  setQuery(q: string): void
  selected: ReadonlySet<string>
  setSelected(s: ReadonlySet<string>): void
  /** 우클릭·일괄 작업의 대상: 선택에 포함된 기록이면 선택 전체 */
  targetsOf(id: string): EntrySummary[] | null
  /** extra: 묶음·날짜 칸에서 만들 때 정해지는 값 */
  create(extra?: readonly (Change | null)[], title?: string, open?: boolean): Promise<string | null>
  open(id: string, e?: { metaKey: boolean; ctrlKey: boolean }): void
}
const Ctx = createContext<Coll | null>(null)
export const CollProvider = Ctx.Provider
export function useColl(): Coll {
  const c = useContext(Ctx)
  if (!c) throw new Error(tr('CollectionView 밖에서 사용할 수 없습니다.'))
  return c
}

/** 묶기 기본값: 목록은 정렬 기준이 날짜면 날짜로, 보드는 상태로 */
export function groupKeyOf(view: View, sorts: readonly SortRule[], settings: Record<string, string>): string | null {
  const g = view.config.groupBy
  if (g === 'none') return view.type === 'board' ? 'status' : null
  if (g) return g === 'tag' ? 'tags' : g
  if (view.type === 'board') return 'status'
  if (view.type !== 'list') return null
  if (settings['group_by_project'] === 'true') return 'project'
  const first = sorts[0]?.field
  return first === 'entryDate' || first === 'updatedAt' || first === 'createdAt' ? first : null
}

export function useCollectionState(scope: string): { coll: Coll | null; pending: boolean; error: unknown; retry: () => void } {
  const settings = useSettings()
  const saved = useSavedViews(scope, settings)
  const { view } = saved
  const cfg = view.config
  const [kind, arg] = splitScope(scope)
  const smartId = kind === 'smart' ? arg : null
  const base = scopeFilter(scope)
  const filter = { ...cfg.filter, ...base }
  const listQ = useEntries(filter, !smartId && saved.ready)
  const smartQ = useSmartFolderEntries(smartId)
  const q = smartId ? smartQ : listQ
  const all = q.data
  const projectId = kind === 'project' ? arg : null
  const projectsQ = useProjects()
  const tags = useTags().data
  const defsQ = usePropertyDefs(projectId)
  const smart = useSmartFolders().data
  const { values } = useValues(scope, all, !!defsQ.data?.length)

  const projects = useMemo(() => new Map((projectsQ.data ?? []).map((p) => [p.id, p])), [projectsQ.data])
  const lang = useLang()
  // biome-ignore lint/correctness/useExhaustiveDependencies: 언어가 바뀌면 속성의 이름도 새로 읽는다
  const fields = useMemo(() => buildFields(projectsQ.data ?? [], tags ?? [], defsQ.data ?? []), [projectsQ.data, tags, defsQ.data, lang])
  const map = useMemo(() => new Map(fields.map((f) => [f.key, f])), [fields])

  const [query, setQuery] = useState('')
  const deferred = useDeferredValue(query)
  const [bodyQuery, setBodyQuery] = useState('')
  useEffect(() => {
    const t = setTimeout(() => setBodyQuery(query.trim().length > 1 ? query.trim() : ''), 200)
    return () => clearTimeout(t)
  }, [query])
  // 미리보기에 없는 본문 글자는 DB에서 찾는다
  const body = useEntries({ ...(smartId ? { archived: 'include' as const } : filter), text: bodyQuery }, !!bodyQuery)
  const bodyHits = useMemo(() => (bodyQuery && !body.isPlaceholderData ? new Set(body.data?.map((e) => e.id)) : undefined), [body.data, body.isPlaceholderData, bodyQuery])

  const sorts = useMemo(() => effectiveSorts(cfg, settings), [cfg, settings])
  // biome-ignore lint/correctness/useExhaustiveDependencies: cfg의 다른 값이 바뀔 때는 다시 거르지 않는다
  const filtered = useMemo(() => (all ? filterEntries(all, cfg, map, values) : []), [all, cfg.conditions, cfg.match, map, values])
  const searched = useMemo(() => searchEntries(filtered, deferred, (id) => (id ? (projects.get(id)?.name ?? '') : ''), bodyHits), [filtered, deferred, projects, bodyHits])
  const sorted = useRef<EntrySummary[]>([])
  const rows = useMemo(() => (sorted.current = sortEntries(searched, sorts, map, values, true, sorted.current)), [searched, sorts, map, values])
  const groupKey = groupKeyOf(view, sorts, settings)
  const groupField = (groupKey && map.get(groupKey)) || (view.type === 'board' ? map.get('status')! : null)
  const groups = useMemo(() => {
    if (!groupField) return null
    const asc = sorts[0]?.field === groupField.key && sorts[0].dir === 'asc'
    const fixed = groupField.key === 'status' || groupField.key === 'priority' || !!groupField.prop
    return groupEntries(rows, groupField, values, { unit: cfg.dateUnit, showEmpty: view.type === 'board' ? (cfg.showEmpty ?? fixed) : !!cfg.showEmpty, ascending: asc })
  }, [rows, groupField, values, sorts, cfg.dateUnit, cfg.showEmpty, view.type])

  const byId = useMemo(() => new Map((all ?? []).map((e) => [e.id, e])), [all])
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  // 보기를 바꾸거나 목록에서 사라진 기록은 선택에서 뺀다
  // biome-ignore lint/correctness/useExhaustiveDependencies: 보기가 바뀔 때만 비운다
  useEffect(() => setSelected(new Set()), [view.id])
  useEffect(() => { setSelected((s) => { const keep = [...s].filter((id) => byId.has(id)); return keep.length === s.size ? s : new Set(keep) }) }, [byId])

  const targetsOf = useCallback((id: string) => {
    const e = byId.get(id)
    if (!e) return null
    return selected.has(id) ? [...selected].flatMap((x) => byId.get(x) ?? []) : [e]
  }, [byId, selected])
  const create = useCallback(async (extra: readonly (Change | null)[] = [], title = '', open = true) => {
    const { data, props } = createFrom({ ...scopeCreate(scope, smart, projectsQ.data), title }, cfg, map, extra)
    return createEntry(data, props as { id: string; value: PropertyValue }[], open)
  }, [scope, smart, projectsQ.data, cfg, map])
  const open = useCallback((id: string, e?: { metaKey: boolean; ctrlKey: boolean }) => {
    const tab = !!e && (e.metaKey || e.ctrlKey)
    useUi.getState().openEntry(id, tab ? { newTab: true, background: true } : undefined)
  }, [])

  const coll = useMemo<Coll | null>(
    () => (all && saved.ready && defsQ.data ? { ...saved, scope, cfg, fields, map, values, projects, projectId, all, rows, byId, sorts, sortSaved: !!(cfg.sorts?.length || cfg.sort), groupField, groups, query, setQuery, selected, setSelected, targetsOf, create, open } : null),
    [saved, scope, cfg, fields, map, values, projects, projectId, all, rows, byId, sorts, groupField, groups, query, selected, targetsOf, create, open, defsQ.data]
  )
  const error = q.error ?? defsQ.error
  return { coll, pending: !coll && !error, error, retry: () => { void q.refetch(); void defsQ.refetch() } }
}
