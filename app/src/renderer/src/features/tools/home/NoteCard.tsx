/** 흐름에 들지 않고 결과가 기록이 되는 도구의 카드. 누르면 바로 시작한다 */
import { tr } from '../../../../../shared/i18n'
import type { ReactElement } from 'react'
import type { ToolDef } from '../../../../../shared/tools/registry'
import { runCommand } from '../../../lib/shortcuts'
import { toolIconOf } from '../icons'
import { ToolIcon, toneOf } from './ToolIcon'
import s from './note-card.module.css'

interface Props {
  tool: ToolDef
  start: string
  /** 큰 단추의 말. 없으면 명령의 이름 */
  label?: string
  /** 설명 아래의 글 단추 */
  more?: { text: string; run: () => void }
}
export function NoteCard({ tool: t, start, label, more }: Props): ReactElement {
  const command = t.commands.find((c) => c.id === start)!
  const Icon = toolIconOf(start)!
  return (
    <article className={s.card} aria-label={tr(t.name)} style={toneOf(t.id)}>
      <span aria-hidden><ToolIcon id={t.id} size={44} /></span>
      <div>
        <h2>{tr(t.name)}</h2>
        <p>{tr(t.note)}</p>
        {more && <button type="button" className={s.more} onClick={more.run}>{more.text}</button>}
      </div>
      <button type="button" className={s.start} onClick={() => runCommand(command.id)}><Icon size={15} aria-hidden />{label ?? tr(command.name)}</button>
    </article>
  )
}
