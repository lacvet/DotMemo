/** 프로젝트 이름을 정하는 창에서, 같은 이름 때문에 줄의 #이름이 어떻게 되는지 저장 전에 말한다. 저장을 막지 않는다 */
import { useQuery } from '@tanstack/react-query'
import { josa } from 'es-hangul'
import { useEffect, useState, type ReactElement } from 'react'
import { sentences, tr } from '../../../../shared/i18n'
import { api } from '../../lib/api'
import s from './shell.module.css'

export function NameNote({ id, projectId, name, parentId }: { id: string; projectId: string | null; name: string; parentId: string | null }): ReactElement {
  const [draft, setDraft] = useState({ name, parentId })
  useEffect(() => {
    const t = setTimeout(() => setDraft({ name, parentId }), 250)
    return () => clearTimeout(t)
  }, [name, parentId])
  const { data } = useQuery({ queryKey: ['projects', 'nameCheck', projectId, draft], queryFn: () => api.projects.checkName({ id: projectId, ...draft }), enabled: !!draft.name.trim(), gcTime: 0 })
  const o = data?.other
  const text = sentences(
    data?.samePlace && tr('같은 자리에 이름이 같은 프로젝트가 있습니다. 줄에 #{mark}{이라}고 적어도 어느 프로젝트인지 알 수 없습니다.', { mark: data.samePlace, 이라: josa.pick(data.samePlace, '이라/라') }),
    o && tr('‘{where}’에도 이름이 같은 프로젝트가 있습니다. 기록 {n}개에 적은 #{mark}{을} #{full}{으로} 바꿔 구분합니다.', { where: o.where, n: o.entries, mark: o.mark, 을: josa.pick(o.mark, '을/를'), full: o.full, 으로: josa.pick(o.full, '으로/로') }))
  return <p id={id} role="status" className={s.nameNote}>{text}</p>
}
