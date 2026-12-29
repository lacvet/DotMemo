/**
 * 서버 상태(react-query) 훅 모음. 데이터는 항상 이 키 체계를 통해 읽는다.
 * 메인의 'data:changed' 이벤트가 관련 키를 무효화하므로 쓰기 후 직접 갱신할 필요가 없다.
 */
import { NO_MARKS, projectMarks, shareMarks } from '../../../shared/project-line'
import { QueryClient, useQuery, type UseQueryResult } from '@tanstack/react-query'
import type { DataScope } from '../../../shared/api'
import type { CompanyState } from '../../../shared/company'
import { DEFAULT_SETTINGS } from '../../../shared/settings'
import type * as T from '../../../shared/types'
import { api } from './api'
import { readEntries, shareEntries } from './entry-list'

export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: Infinity, retry: false, refetchOnWindowFocus: false, networkMode: 'always' }, mutations: { networkMode: 'always' } }
})

// 줄의 #프로젝트를 읽는 곳(shared/project-line)은 지금 읽어 둔 프로젝트 목록을 본다
let seen: T.Project[] | undefined
let marks = NO_MARKS
shareMarks(() => {
  const list = queryClient.getQueryData<T.Project[]>(['projects'])
  if (list !== seen) marks = projectMarks((seen = list) ?? [])
  return marks
})
/** 프로젝트 목록이 바뀔 때마다 부른다. 돌려받은 함수는 그만 부를 때 쓴다 */
export const onProjects = (changed: () => void): (() => void) => queryClient.getQueryCache().subscribe((e) => { if (e.type === 'updated' && e.action.type === 'success' && e.query.queryKey[0] === 'projects') changed() })

/** scope → 무효화할 최상위 키 */
const INVALIDATES: Record<DataScope, string[]> = {
  entries: ['entries', 'entry', 'calendar', 'counts', 'projects', 'tags', 'links', 'tasks', 'stats', 'smartEntries', 'search', 'snapshots', 'works'],
  content: ['entries', 'entry', 'calendar', 'tasks', 'stats', 'smartEntries', 'search', 'snapshots'],
  open: ['entry'],
  // 할 일의 프로젝트는 줄에 적은 이름을 지금의 프로젝트에서 찾는다
  projects: ['projects', 'entries', 'smartEntries', 'tasks', 'stats'],
  tags: ['tags', 'entries', 'entry', 'smartEntries'],
  attachments: ['attachments', 'entries', 'stats', 'works'],
  templates: ['templates'],
  reminders: ['reminders', 'calendar'],
  tasks: ['tasks', 'calendar'],
  recurring: ['recurring'],
  smartFolders: ['smartFolders', 'smartEntries'],
  properties: ['propertyDefs', 'propertyValues'],
  // 할 일 순서도 이 표에 있다 (ORDER_VIEW)
  views: ['views', 'tasks'],
  settings: ['settings', 'company', 'google'],
  snippets: ['snippets'],
  all: []
}
/** 화면을 넘길 때마다 적는 자리. 켤 때와 잠금을 풀 때만 읽으므로(shell/boot), 설정을 쓰는 화면을 모두 다시 그리지 않는다 */
const OWN_PLACE = new Set(['v5_tabs', 'v5_sidebar'])
/** 쓰는 동안 연결·관련 기록을 저장마다 다시 찾지 않는다. 이만큼 저장이 없으면 한 번 찾는다 */
const LINKS_MS = 2000
export function startInvalidation(): () => void {
  const keys = new Set<string>()
  let timer = 0
  let links = 0
  const refresh = (k: string): void => void queryClient.invalidateQueries({ queryKey: [k] })
  const off = api.on('data:changed', ({ scope, ids }) => {
    if (scope === 'settings' && ids?.length && ids.every((k) => OWN_PLACE.has(k))) return
    if (scope === 'all') return void queryClient.invalidateQueries()
    if (scope === 'content') {
      clearTimeout(links)
      links = window.setTimeout(refresh, LINKS_MS, 'links')
    }
    // 한 번의 저장이 여러 알림을 보내도 같은 목록은 한 번만 다시 읽는다
    for (const k of INVALIDATES[scope]) keys.add(k)
    timer ||= window.setTimeout(() => {
      timer = 0
      const now = [...keys]
      keys.clear()
      now.forEach(refresh)
    }, 8)
  })
  const ai = (): void => { refresh('ai'); refresh('ai-ready') }
  // 관리자가 둔 정책 파일이 바뀌었다
  const offPolicy = api.on('company:changed', () => { refresh('company'); refresh('google'); ai() })
  const offGoogle = api.on('google:changed', () => refresh('google'))
  const offAi = api.on('ai:changed', ai)
  return () => {
    off()
    offPolicy()
    offAi()
    offGoogle()
    clearTimeout(timer)
    clearTimeout(links)
  }
}

/** 저장하는 중인 기록의 날짜와 시간. 저장되기 전에 읽은 목록에 덮어, 이어서 누른 키가 옛 시간에서 옮기지 않게 한다 */
export const savingTimes = new Map<string, Pick<T.EntrySummary, 'entryDate' | 'startTime' | 'endTime'>>()
export const withTimes = (list: T.EntrySummary[]): T.EntrySummary[] => (savingTimes.size ? list.map((e) => (savingTimes.has(e.id) ? { ...e, ...savingTimes.get(e.id) } : e)) : list)
export const useEntries = (filter: T.EntryFilter = {}, enabled = true): UseQueryResult<T.EntrySummary[]> =>
  useQuery({ queryKey: ['entries', filter], queryFn: async () => withTimes(await readEntries(filter)), enabled, placeholderData: (p) => p, structuralSharing: shareEntries })
/** 빠른 전환용 전체 목록 */
export const useEntryTitles = (): UseQueryResult<T.EntryTitle[]> => useQuery({ queryKey: ['entries', 'titles'], queryFn: () => api.entries.titles() })
export const useEntry = (id: string | null | undefined): UseQueryResult<T.Entry | null> =>
  useQuery({ queryKey: ['entry', id], queryFn: () => api.entries.get(id!), enabled: !!id })
export const useCounts = (): UseQueryResult<Awaited<ReturnType<typeof api.entries.counts>>> =>
  useQuery({ queryKey: ['counts'], queryFn: () => api.entries.counts() })
export const useCalendar = (from: string, to: string): UseQueryResult<T.CalendarDay[]> =>
  useQuery({ queryKey: ['calendar', from, to], queryFn: () => api.entries.calendar(from, to), placeholderData: (p) => p })
export const useProjects = (): UseQueryResult<T.Project[]> => useQuery({ queryKey: ['projects'], queryFn: () => api.projects.list() })
export const useTags = (): UseQueryResult<T.Tag[]> => useQuery({ queryKey: ['tags'], queryFn: () => api.tags.list() })
export const useAttachments = (entryId: string): UseQueryResult<T.Attachment[]> =>
  useQuery({ queryKey: ['attachments', entryId], queryFn: () => api.attachments.list(entryId) })
export const useSnapshots = (entryId: string): UseQueryResult<T.Snapshot[]> =>
  useQuery({ queryKey: ['snapshots', entryId], queryFn: () => api.snapshots.list(entryId) })
export const useTemplates = (): UseQueryResult<T.Template[]> => useQuery({ queryKey: ['templates'], queryFn: () => api.templates.list() })
export const useSnippets = (): UseQueryResult<Record<string, string>> => useQuery({ queryKey: ['snippets'], queryFn: () => api.snippets.all() })
export const useReminders = (o: { entryId?: string; includeDone?: boolean } = {}): UseQueryResult<T.Reminder[]> =>
  useQuery({ queryKey: ['reminders', o], queryFn: () => api.reminders.list(o) })
/** 저장하는 중인 할 일의 바뀐 값. 저장되기 전에 읽은 목록에 덮어 화면이 되돌아가지 않게 한다 */
export const savingTasks = new Map<string, Partial<T.ScheduledTask>>()
export const withSaving = (list: T.ScheduledTask[]): T.ScheduledTask[] => (savingTasks.size ? list.map((t) => (savingTasks.has(t.id) ? { ...t, ...savingTasks.get(t.id) } : t)) : list)
export const useTasks = (o: { from?: string; to?: string; includeDone?: boolean } = {}): UseQueryResult<T.ScheduledTask[]> =>
  useQuery({ queryKey: ['tasks', o], queryFn: async () => withSaving(await api.tasks.list(o)) })
export const useUndatedTasks = (): UseQueryResult<T.OpenTask[]> => useQuery({ queryKey: ['tasks', 'undated'], queryFn: () => api.tasks.undated() })
/** 끝낸 날을 적은 할 일. 본문을 훑으므로 보일 때만 읽는다 */
export const useFinishedTasks = (enabled: boolean): UseQueryResult<T.FinishedTask[]> => useQuery({ queryKey: ['tasks', 'finished'], queryFn: () => api.tasks.finished(), enabled })
/** 그날 끝낸 일. 그날부터 고친 기록만 읽어 가볍다 */
export const useFinishedOn = (date: string): UseQueryResult<{ saved: T.ScheduledTask[]; finished: T.FinishedTask[] }> =>
  useQuery({ queryKey: ['tasks', 'finishedOn', date], queryFn: () => api.tasks.finishedOn(date) })
/** 할 일을 맡긴 적이 있는 사람 */
export const usePeople = (enabled = true): UseQueryResult<string[]> => useQuery({ queryKey: ['tasks', 'people'], queryFn: () => api.tasks.people(), enabled })
/** 날짜가 바뀌면 다시 읽도록 오늘을 키에 넣는다 */
export const useCarryList = (today: string, enabled = true): UseQueryResult<T.CarryList> =>
  useQuery({ queryKey: ['tasks', 'carry', today], queryFn: () => api.tasks.carryList(), enabled })
export const useRecurring = (): UseQueryResult<T.RecurringTemplate[]> => useQuery({ queryKey: ['recurring'], queryFn: () => api.recurring.list() })
export const useSmartFolders = (): UseQueryResult<T.SmartFolder[]> => useQuery({ queryKey: ['smartFolders'], queryFn: () => api.smartFolders.list() })
export const useSmartFolderEntries = (id: string | null): UseQueryResult<T.EntrySummary[]> =>
  useQuery({ queryKey: ['smartEntries', id], queryFn: () => api.smartFolders.entries(id!), enabled: !!id, structuralSharing: shareEntries })
export const useLinks = (entryId: string): UseQueryResult<T.EntryLinks> => useQuery({ queryKey: ['links', entryId], queryFn: () => api.links.forEntry(entryId) })
export const useRelated = (entryId: string): UseQueryResult<T.RelatedEntry[]> =>
  useQuery({ queryKey: ['links', 'related', entryId], queryFn: () => api.links.related(entryId, 5) })
export const useGraph = (): UseQueryResult<T.GraphData> => useQuery({ queryKey: ['links', 'graph'], queryFn: () => api.links.graph() })
export const useStats = (): UseQueryResult<T.StatsOverview> => useQuery({ queryKey: ['stats'], queryFn: () => api.stats.overview() })
export const useProjectLines = (id: string): UseQueryResult<T.ProjectLines> => useQuery({ queryKey: ['stats', 'projectLines', id], queryFn: () => api.stats.projectLines(id) })
export const useDecisions = (o: { projectId?: string; from?: string; to?: string } = {}): UseQueryResult<T.Decision[]> => useQuery({ queryKey: ['stats', 'decisions', o], queryFn: () => api.stats.decisions(o), placeholderData: (p) => p })
export const usePropertyDefs = (projectId?: string | null): UseQueryResult<T.PropertyDef[]> =>
  useQuery({ queryKey: ['propertyDefs', projectId ?? null], queryFn: () => api.properties.defs(projectId ?? null) })
export const usePropertyValues = (entryIds: string[]): UseQueryResult<Record<string, T.PropertyValues>> =>
  useQuery({ queryKey: ['propertyValues', entryIds], queryFn: () => api.properties.values(entryIds), placeholderData: (p) => p })
export const useViews = (scope: string): UseQueryResult<T.SavedView[]> => useQuery({ queryKey: ['views', scope], queryFn: () => api.views.list(scope) })
/** 사내 모드의 상태. 처음 읽기 전에는 undefined */
export const useCompany = (): CompanyState | undefined => useQuery({ queryKey: ['company'], queryFn: () => api.company.state() }).data
export const useAppInfo = (): UseQueryResult<T.AppInfo> => useQuery({ queryKey: ['appInfo'], queryFn: () => api.app.info() })

/** 읽은 값 하나에서 만든 것을 함께 쓴다. 줄마다 부르는 화면이 줄 수만큼 다시 만들지 않는다 */
function once<K extends object, V>(make: (from: K | undefined) => V): (from: K | undefined) => V {
  const made = new WeakMap<K, V>()
  const none = make(undefined)
  return (from) => {
    if (!from) return none
    if (!made.has(from)) made.set(from, make(from))
    return made.get(from)!
  }
}
const filled = once((data: Record<string, string> | undefined): Record<string, string> => ({ ...DEFAULT_SETTINGS, ...data }))
export const projectsById = once((data: T.Project[] | undefined) => new Map((data ?? []).map((p) => [p.id, p])))

/** 기본값이 채워진 설정 */
/** 그리기 밖에서 읽는 지금의 설정 */
export const settingsNow = (): Record<string, string> => filled(queryClient.getQueryData<Record<string, string>>(['settings']))
export function useSettings(): Record<string, string> {
  return filled(useQuery({ queryKey: ['settings'], queryFn: () => api.settings.all() }).data)
}
export function useProjectMap(): Map<string, T.Project> {
  return projectsById(useProjects().data)
}
