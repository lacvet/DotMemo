/** 보드와 갤러리의 카드에 적는 속성. 손대지 않은 값과 빈 값은 적지 않고, 프로젝트·진행·날짜는 늘 맨 아래 한 줄에 둔다 */
import type { ReactElement } from 'react'
import type { EntrySummary, PropertyValues } from '../../../lib/api'
import { Dot } from '../../../ui'
import { isTold, type Field } from '../model/fields'
import { ValueView } from './cells'
import s from './views.module.css'

const FOOT = ['project', 'tasks', 'entryDate']
export const isFoot = (f: Field): boolean => FOOT.includes(f.key)

export function CardFields({ entry: e, props, fields, project, wrap }: {
  entry: EntrySummary; props?: PropertyValues; fields: readonly Field[]; project?: { name: string; color: string }; wrap?: boolean
}): ReactElement {
  const told = fields.filter((f) => isTold(e, f, props))
  const foot = FOOT.flatMap((k) => told.find((f) => f.key === k) ?? [])
  const chips = told.filter((f) => !isFoot(f))
  return (
    <>
      {!!chips.length && (
        <span className={s.cardProps} data-wrap={wrap}>
          {chips.map((f) => <ValueView key={f.key} field={f} entry={e} props={props} wrap={wrap} />)}
        </span>
      )}
      {!!foot.length && (
        <span className={s.cardFoot}>
          {foot.map((f) => f.key === 'project' && project
            // 상위 프로젝트까지 적으면 좁은 카드에서 정작 제 이름이 잘린다
            ? <span key={f.key} className={s.cardProject}><Dot color={project.color} /><span className="truncate">{project.name}</span></span>
            : <span key={f.key} data-f={f.key}><ValueView field={f} entry={e} props={props} /></span>)}
        </span>
      )}
    </>
  )
}
