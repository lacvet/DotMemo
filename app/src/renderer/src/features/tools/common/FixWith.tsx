/** 찍은 뒤의 작은 창에서 고치러 가는 두 길. 그림과 영상이 같은 말과 같은 자리를 쓴다 */
import { type ReactElement, useId } from 'react'
import { EXPERT, SIMPLE } from './modes'
import s from './modes.module.css'
import { tr } from '../../../../../shared/i18n'

interface Way {
  /** 무엇을 하는 길인지 */
  title: string
  run(): void
  /** 지금 이 길로 고치는 중이다 */
  on?: boolean
}
/** expert: 갈 수 없으면 null */
export function FixWith({ off, simple, expert }: { off: boolean; simple: Way; expert: Way | null }): ReactElement {
  const id = useId()
  const button = (m: typeof SIMPLE | typeof EXPERT, w: Way): ReactElement => (
    <button type="button" disabled={off} title={w.title} aria-pressed={w.on} onClick={w.run}><m.icon size={15} aria-hidden />{tr(m.label)}</button>
  )
  return (
    // biome-ignore lint/a11y/useSemanticElements: 적는 칸이 아니라 단추 묶음이다
    <div className={s.fix} role="group" aria-labelledby={id}>
      <span id={id}>{tr('고치기')}</span>
      <div className={s.modes}>{button(SIMPLE, simple)}{expert && button(EXPERT, expert)}</div>
    </div>
  )
}
