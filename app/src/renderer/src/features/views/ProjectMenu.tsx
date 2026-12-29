/** 화면 머리글에서 볼 프로젝트 하나를 고르는 메뉴 */
import { Folder } from 'lucide-react'
import type { ReactElement } from 'react'
import type { Project } from '../../lib/api'
import { projectLook, projectTree } from '../../lib/project-marks'
import { useProjects } from '../../lib/queries'
import { Button, Dot, Menu } from '../../ui'
import { tr } from '../../../../shared/i18n'

export function ProjectMenu({ value, onChange }: { value: string | null; onChange: (id: string | null) => void }): ReactElement {
  const { data: projects = [] } = useProjects()
  const only = projects.find((x) => x.id === value)
  return (
    <Menu
      align="end" trigger={<Button variant="ghost" icon={only ? undefined : Folder} aria-label={tr('프로젝트: {name}', { name: only?.name ?? tr('모두') })}>{only ? <><Dot color={only.color} /><span className="truncate">{only.name}</span></> : tr('프로젝트')}</Button>}
      items={() => [
        { label: tr('모든 프로젝트'), checked: !only, onSelect: () => onChange(null) },
        { separator: true },
        ...projectTree(projects, (x) => x.status !== 'archive' || x.id === value).map((x) => ({ ...projectLook(x), checked: x.project.id === value, onSelect: () => onChange(x.project.id) }))
      ]}
    />
  )
}
/** 그 프로젝트와 모든 하위 프로젝트 */
export function withSubs(projects: readonly Project[], id: string): Set<string> {
  const out = new Set([id])
  for (let n = 0; n !== out.size;) {
    n = out.size
    for (const x of projects) if (x.parentId && out.has(x.parentId)) out.add(x.id)
  }
  return out
}
