/** 목록에서 고를 프로젝트. 할 일 추가의 `#` 목록과 편집기의 `#` 목록이 함께 쓴다 */
import { tr } from '../../../shared/i18n'
import { knownMarks, nameKey, upName } from '../../../shared/project-line'
import type { Branch } from '../ui'
import type { Project } from './api'
import { matchScore } from './match'

export interface Choice {
  project: Project
  /** 같은 이름이 있을 때 옆에 적는 상위 이름 */
  up: string | null
  /** 줄에 적을 표시. 적을 수 없으면 null */
  mark: string | null
  /** 적을 수 없는 까닭 */
  why?: string
}
export function choiceOf(p: Project, all: readonly Project[]): Choice {
  const mark = knownMarks().markFor(p.id)
  const twin = mark === null && all.some((x) => x.id !== p.id && x.parentId === p.parentId && nameKey(x.name) === nameKey(p.name))
  const why = twin ? tr('같은 자리에 이름이 같은 프로젝트가 있어 줄에 적을 수 없습니다.') : tr('이름의 글자 때문에 줄에 # 표시로 적을 수 없습니다.')
  return { project: p, up: upName(p, all), mark, ...(mark === null && { why }) }
}
export interface ProjectBranch {
  project: Project
  branch: Branch
}
/** 사이드바의 차례와 가지. 상위가 보이지 않으면 가장 가까운 보이는 상위 아래에, 없으면 맨 위에 둔다 */
export function projectTree(all: readonly Project[], show: (p: Project) => boolean = () => true): ProjectBranch[] {
  const byId = new Map(all.map((p) => [p.id, p]))
  const up = (p: Project): Project | undefined => (p.parentId ? byId.get(p.parentId) : undefined)
  const kids = new Map<string | null, Project[]>()
  for (const p of all) {
    if (!show(p)) continue
    let parent: string | null = null
    const seen = new Set([p.id])
    for (let x = up(p); x; x = up(x)) {
      // 상위가 서로 물려 있으면 맨 위로 본다
      if (seen.has(x.id)) { parent = null; break }
      seen.add(x.id)
      if (parent === null && show(x)) parent = x.id
    }
    kids.set(parent, [...(kids.get(parent) ?? []), p])
  }
  const walk = (parent: string | null, lines: readonly boolean[]): ProjectBranch[] => {
    const list = kids.get(parent) ?? []
    return list.flatMap((project, i) => {
      const own = parent === null ? [] : [...lines, i < list.length - 1]
      return [{ project, branch: { lines: own, parent: kids.has(project.id) } }, ...walk(project.id, own)]
    })
  }
  return walk(null, [])
}
/** 메뉴에서 프로젝트 한 줄의 모양. 아이콘과 이름이 함께 들어가고 가지 선이 상위와 잇는다 */
export const projectLook = ({ project: p, branch }: ProjectBranch): { label: string; emoji?: string; color?: string; branch: Branch } =>
  ({ label: p.name, ...(p.icon ? { emoji: p.icon } : { color: p.color }), branch })
/** 친 글에 맞는 프로젝트. 보관한 것은 넣지 않는다. `상위/이름`으로 쳐도 찾는다 */
export function projectChoices(all: readonly Project[], query: string, max: number): Choice[] {
  const q = query.replace(/_/g, ' ')
  const score = (p: Project): number | null => {
    if (!q.includes('/')) return matchScore(q, p.name)
    const up = all.find((x) => x.id === p.parentId)
    return up && nameKey(`${up.name}/${p.name}`).includes(nameKey(q)) ? 0 : null
  }
  return projectTree(all)
    .map((x) => x.project)
    .filter((p) => p.status !== 'archive')
    .map((p) => ({ p, s: score(p) }))
    .filter((x) => x.s !== null)
    .sort((a, b) => a.s! - b.s!)
    .slice(0, max)
    .map((x) => choiceOf(x.p, all))
}
