/** 할 일·정한 것·보고서 화면이 보고 있는 것. 다른 화면에서 정해 열 수 있다 */
import { create } from 'zustand'
import type { ReviewKind } from '../../../../shared/review-kinds'
import { useUi } from '../../lib/store'

export type TasksTab = 'all' | 'today' | 'waiting' | 'undated' | 'done'
interface TasksView {
  tab: TasksTab
  /** 이 프로젝트와 하위 프로젝트의 할 일만 */
  project: string | null
}
export const useTasksView = create<TasksView>()(() => ({ tab: 'all', project: null }))
export function showTasks(v: Partial<TasksView> = {}): void {
  useTasksView.setState({ tab: 'all', project: null, ...v })
  useUi.getState().open({ type: 'tasks' })
}

export const useDecisionsView = create<{ project: string | null }>()(() => ({ project: null }))
export function showDecisions(project: string | null = null): void {
  useDecisionsView.setState({ project })
  useUi.getState().open({ type: 'decisions' })
}

export type DraftKind = 'weekly' | 'monthly'
export type ReportKind = DraftKind | ReviewKind
export const isDraft = (k: ReportKind): k is DraftKind => k === 'weekly' || k === 'monthly'
interface ReportView {
  kind: ReportKind
  /** 이번 주·이번 달·이번 분기에서 몇 번 앞뒤로 갔는지 */
  offset: number
  /** 이번에만 고른 프로젝트(null은 미분류). 정하지 않으면 저장해 둔 선택을 쓴다 */
  picked: readonly (string | null)[] | null
  /** 정리에서 한 달만 볼 때 그 달. '2026-11' */
  month: string | null
}
export const useReportView = create<ReportView>()(() => ({ kind: 'weekly', offset: 0, picked: null, month: null }))
export function showReport(picked: ReportView['picked'] = null): void {
  useReportView.setState({ picked, offset: 0, month: null })
  useUi.getState().open({ type: 'report' })
}
