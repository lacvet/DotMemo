/** 줄에 적은 #프로젝트의 조각. 글자는 그대로 두고 장식만 붙인다 */
import { tr } from '../../../../shared/i18n'
import { knownMarks, projectLabel, scanMarks } from '../../../../shared/project-line'
import { api, type Project } from '../../lib/api'
import { queryClient } from '../../lib/queries'

export type Span = [number, number, Record<string, string>]
const list = (): Project[] => queryClient.getQueryData<Project[]>(['projects']) ?? []

/** 글 한 토막의 조각. first가 false면 맨 앞의 #은 앞 글에 붙은 것이다. 이름이 같아 가를 수 없는 것은 점선 조각이다 */
export function projectSpans(text: string, first: boolean, heading: boolean): Span[] {
  const found = scanMarks(text, knownMarks())
  if (!found.length) return []
  const projects = list()
  const key = api.platform === 'darwin' ? '⌘' : 'Ctrl'
  return found.flatMap((m): Span[] => {
    if (!m.from && !first) return []
    if (m.ids.length > 1) return [[m.from, m.to, { class: 'tag many', title: tr('이름이 같은 프로젝트가 {n}개라 잇지 않았습니다. {key}+클릭해서 고르세요.', { n: m.ids.length, key }) }]]
    const p = projects.find((x) => x.id === m.ids[0])
    if (!p) return []
    const name = projectLabel(p, projects)
    const title = [tr('프로젝트: {name}. {key}+클릭하면 열립니다.', { name, key }), heading && tr('이 제목 아래의 줄은 모두 이 프로젝트의 것입니다.')].filter(Boolean).join('\n')
    return [[m.from, m.to, { class: 'project', style: `--c:${p.color}`, 'data-project': p.id, 'data-text': name, title }]]
  })
}
