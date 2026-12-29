/** 줄의 프로젝트를 고르는 메뉴. 할 일 줄의 메뉴와 고르기 막대가 함께 쓴다 */
import { tr } from '../../../../shared/i18n'
import { findMarks } from '../../../../shared/project-line'
import type { Project, TaskRef } from '../../lib/api'
import { choiceOf, projectLook, projectTree } from '../../lib/project-marks'
import { queryClient } from '../../lib/queries'
import type { MenuItem } from '../../ui'

export type Placed = TaskRef & { projectId?: string | null; entryProjectId?: string | null }
/** 여럿이 서로 같을 때만 그 값. 다르면 undefined */
const shared = <T>(values: readonly T[]): T | undefined => (values.every((v) => v === values[0]) ? values[0] : undefined)

/** 첫 줄은 표시를 빼는 것이고, 빼면 돌아갈 곳을 옆에 적는다. 그 아래는 사이드바 차례의 프로젝트다 */
export function lineProjectMenu(list: readonly Placed[], set: (p: Project | null) => void): MenuItem[] {
  const projects = queryClient.getQueryData<Project[]>(['projects']) ?? []
  const written = list.map((t) => findMarks(t.text)[0]?.id ?? null)
  const now = shared(written)
  // 표시가 있는 줄은 기록의 프로젝트로 돌아가고, 없는 줄은 지금의 프로젝트(윗줄이나 제목을 따른 것) 그대로다
  const home = shared(list.map((t, i) => (written[i] ? t.entryProjectId : t.projectId) ?? null))
  const note = home === undefined ? undefined : (projects.find((p) => p.id === home)?.name ?? tr('미분류'))
  const rows = projectTree(projects, (p) => p.status !== 'archive' || p.id === now)
  return [
    { label: tr('따로 정하지 않음'), checked: now === null, note, onSelect: () => set(null) },
    { separator: true },
    ...rows.map((x) => {
      const c = choiceOf(x.project, projects)
      return { ...projectLook(x), checked: x.project.id === now, disabled: !c.mark, title: c.why, onSelect: () => set(x.project) }
    })
  ]
}
export const lineProjectItem = (t: Placed, set: (p: Project | null) => void): MenuItem => ({ label: tr('프로젝트'), children: lineProjectMenu([t], set) })
