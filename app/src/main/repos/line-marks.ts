/** 기록을 모아 읽는 곳(보고서, 정리, 정한 것)이 줄의 프로젝트를 읽는 데 쓰는 것. 작업자에서도 돌므로 DB에서 바로 만든다 */
import { type ProjectMarks, type ProjectName, projectLabel, projectMarks } from '../../shared/project-line'
import { lineProjects } from '../../shared/project-scope'
import type { Sqlite } from '../db/sqlite'

export interface LineMarks {
  marks: ProjectMarks
  /** 없는 프로젝트를 가리키면 null(미분류) */
  known: (pid: string | null | undefined) => string | null
  /** 화면에 보이는 이름. 같은 이름이 있으면 `상위 / 이름`. 프로젝트가 없으면 null */
  name: (pid: string | null) => string | null
  /** 사이드바의 차례. 끝은 미분류다 */
  order: readonly (string | null)[]
  /** 본문의 줄 번호(0부터)가 따르는 프로젝트. 줄, 윗줄, 제목에 없으면 기록의 것이다 */
  lines: (content: string, entry: string | null) => (line: number) => string | null
}
export function lineMarks(db: Sqlite): LineMarks {
  const list = db.all<ProjectName>('SELECT id, name, parent_id AS parentId FROM projects ORDER BY sort_order, name')
  const byId = new Map(list.map((p) => [p.id, p]))
  const marks = projectMarks(list)
  const known = (pid: string | null | undefined): string | null => (pid && byId.has(pid) ? pid : null)
  return {
    marks,
    known,
    name: (pid) => {
      const p = byId.get(pid ?? '')
      return p ? projectLabel(p, list) : null
    },
    order: [...list.map((p) => p.id), null],
    lines: (content, entry) => {
      const at = lineProjects(content, marks)
      return (line) => known(at.get(line) ?? entry)
    }
  }
}
