/** 단축키 표. 편집 창의 '?'와 설정의 '단축키 모음'이 함께 쓴다 */
import type { ReactElement } from 'react'
import { formatShortcut } from '../../../../lib/shortcuts'
import { findKeys, type KeyGroup } from './model'
import s from './keys.module.css'
import { tr } from '../../../../../../shared/i18n'

export function KeyTable({ groups, q }: { groups: readonly KeyGroup[]; q: string }): ReactElement {
  const shown = findKeys(groups, q)
  if (!shown.length) return <p className={s.none} role="status">{tr('맞는 단축키가 없습니다')}</p>
  return (
    <div className={s.table}>
      {shown.map((g) => (
        <section key={g.id} aria-label={g.title}>
          <h3>{g.title}</h3>
          <dl>
            {g.rows.map((r) => (
              <div key={r.label}>
                <dt>{r.label}{r.expert && <small>{tr('전문가')}</small>}</dt>
                <dd>{r.keys.map((k) => <kbd key={k}>{formatShortcut(k)}</kbd>)}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  )
}
