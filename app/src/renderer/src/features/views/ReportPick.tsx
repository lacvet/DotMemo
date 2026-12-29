/** 보고서에 넣을 것 고르기. 고른 것은 두 컴퓨터가 함께 쓴다(REPORT_VIEW) */
import { tr } from '../../../../shared/i18n'
import { useMemo, type ReactElement, type ReactNode } from 'react'
import { REPORT_VIEW, type ReportPick, type SavedView } from '../../../../shared/types'
import { api, type Project } from '../../lib/api'
import { queryClient, useProjects, useSettings, useViews } from '../../lib/queries'
import { toastError } from '../../lib/toast'
import { Dot } from '../../ui'
import { NO_PROJECT, pickFromSettings, type TextPick, textOf, withText } from './model/report'
import { type DraftKind, useReportView } from './page-view'
import { Checkbox } from './parts'
import { withSubs } from './ProjectMenu'
import s from './report.module.css'

const VIEWS = ['views', REPORT_VIEW.scope]
/** 저장을 기다리지 않고 화면부터 바꾼다 */
export function savePick(report: ReportPick): void {
  const view = { ...REPORT_VIEW, config: { report } }
  queryClient.setQueryData<SavedView[]>(VIEWS, [{ ...view, sortOrder: 0 }])
  api.views.save(view).catch((e) => { void queryClient.invalidateQueries({ queryKey: VIEWS }); toastError(e) })
}
export const flip = (set: ReadonlySet<string>, ids: Iterable<string>, off: boolean): Set<string> => {
  const next = new Set(set)
  for (const id of ids) if (off) next.add(id); else next.delete(id)
  return next
}
/** 하위 프로젝트가 상위 바로 아래에 오게 놓는다 */
function tree(projects: readonly Project[]): { project: Project; depth: number }[] {
  const ids = new Set(projects.map((x) => x.id))
  const under = (parent: string | null, depth: number): { project: Project; depth: number }[] =>
    projects.filter((x) => (x.parentId && ids.has(x.parentId) ? x.parentId : null) === parent).flatMap((project) => [{ project, depth }, ...under(project.id, depth + 1)])
  return under(null, 0)
}

export interface ReportPicks {
  /** 저장해 둔 것을 아직 읽지 못했다 */
  pending: boolean
  pick: ReportPick
  projects: readonly Project[]
  rows: { project: Project; depth: number }[]
  all: string[]
  /** 뺀 프로젝트 */
  without: ReadonlySet<string>
  setWithout(next: Set<string>): void
  /** 넣을 프로젝트. 모두 넣으면 없다 */
  chosen?: (string | null)[]
  /** 프로젝트 하나의 보고서면 이름을 붙인다 */
  titled(title: string): string
}
export function useReportPicks(): ReportPicks {
  const picked = useReportView((v) => v.picked)
  const settings = useSettings()
  const { data: projects = [] } = useProjects()
  const saved = useViews(REPORT_VIEW.scope)
  const shared = saved.data?.[0]?.config.report
  const pick = useMemo(() => shared ?? pickFromSettings(settings), [shared, settings])
  const rows = useMemo(() => tree(projects), [projects])
  const all = useMemo(() => [...projects.map((x) => x.id), NO_PROJECT], [projects])
  const without = useMemo(
    () => new Set(picked ? all.filter((id) => !picked.includes(id === NO_PROJECT ? null : id)) : pick.projects),
    [picked, all, pick]
  )
  const setWithout = (next: Set<string>): void => {
    // 한 프로젝트만 보러 들어온 화면에서 바꾼 것은 저장해 둔 선택을 건드리지 않는다
    if (picked) useReportView.setState({ picked: all.filter((id) => !next.has(id)).map((id) => (id === NO_PROJECT ? null : id)) })
    // 다른 컴퓨터에만 있고 아직 받지 못한 프로젝트도 뺀 채로 둔다
    else savePick({ ...pick, projects: [...next] })
  }
  const kept = all.filter((id) => !without.has(id))
  const roots = rows.filter(({ project: x }) => !without.has(x.id) && !(x.parentId && !without.has(x.parentId)))
  const only = without.has(NO_PROJECT) && roots.length === 1 ? roots[0]!.project : null
  return {
    pending: saved.isPending, pick, projects, rows, all, without, setWithout,
    ...(kept.length < all.length && { chosen: kept.map((id) => (id === NO_PROJECT ? null : id)) }),
    titled: (title) => (only ? `${only.name} ${title}` : title)
  }
}

export function Check({ on, onChange, depth = 0, disabled, children }: { on: boolean; onChange: (on: boolean) => void; depth?: number; disabled?: boolean; children: ReactNode }): ReactElement {
  return <label className={s.pick} data-off={disabled || undefined} style={depth ? { paddingLeft: depth * 20 } : undefined}><Checkbox checked={on} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />{children}</label>
}
/** 실적에 넣을 글. 그림과 줄이기는 넣을 글이 있을 때만 고른다 */
export function TextPicks({ pick, kind, off }: { pick: ReportPick; kind: DraftKind; /** 실적을 뺐다 */ off: boolean }): ReactElement {
  const { journal, notes, brief } = textOf(pick, kind)
  const set = (change: Partial<TextPick>): void => savePick(withText(pick, kind, change))
  return (
    <>
      <Check depth={1} disabled={off} on={journal} onChange={(on) => set({ journal: on })}>{tr('일지에 적은 글')}</Check>
      <Check depth={1} disabled={off} on={notes} onChange={(on) => set({ notes: on })}>{tr('다른 기록에 적은 글')}</Check>
      {notes && <Check depth={2} disabled={off} on={brief} onChange={(on) => set({ brief: on })}>{tr('결론이나 첫 문단만')}</Check>}
      {(journal || (notes && !brief)) && <Check depth={1} disabled={off} on={pick.figures !== false} onChange={(on) => savePick({ ...pick, figures: on })}>{tr('그림, 표, 코드')}</Check>}
    </>
  )
}
export function ProjectPicks({ of: { projects, rows, all, without, setWithout } }: { of: ReportPicks }): ReactElement | null {
  const picked = useReportView((v) => v.picked)
  if (!projects.length) return null
  const some = all.some((id) => without.has(id))
  return (
    <fieldset>
      <legend>{tr('프로젝트')}</legend>
      <button type="button" className={s.all} onClick={() => setWithout(flip(without, all, !some))}>{some ? tr('모두 고르기') : tr('모두 빼기')}</button>
      {rows.filter(({ project: x }) => x.status !== 'archive' || picked?.includes(x.id)).map(({ project: x, depth }) => (
        <Check key={x.id} depth={depth} on={!without.has(x.id)} onChange={(on) => setWithout(flip(without, withSubs(projects, x.id), !on))}><Dot color={x.color} /><span className="truncate">{x.name}</span></Check>
      ))}
      <Check on={!without.has(NO_PROJECT)} onChange={(on) => setWithout(flip(without, [NO_PROJECT], !on))}>{tr('미분류')}</Check>
    </fieldset>
  )
}
