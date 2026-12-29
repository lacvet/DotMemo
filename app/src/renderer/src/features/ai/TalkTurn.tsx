/** 대화 한 차례: 물음, 답, 만들 것의 확인 카드, 근거가 된 기록 */
import { FileText } from 'lucide-react'
import type { ReactElement, Ref } from 'react'
import type { AiPart } from '../../../../shared/ai'
import type { AiCard, AiTalkResult } from '../../../../shared/ai-talk'
import { tr } from '../../../../shared/i18n'
import { MarkdownView } from '../editor'
import { ActionCard } from './ActionCard'
import { Warnings } from './Result'
import s from './ai.module.css'
import t from './talk.module.css'

export interface Turn { key: number; question: string; parts: AiPart[]; result: AiTalkResult; cards: AiCard[] }

export function Sources({ parts, onOpen }: { parts: readonly AiPart[]; onOpen(entryId: string): void }): ReactElement {
  return (
    <ol className={s.sources} aria-label={tr('근거로 보낸 기록')}>
      {parts.map((p, i) => (
        <li key={p.entryId}>
          <button type="button" onClick={() => onOpen(p.entryId!)}>
            <b>{i + 1}</b><FileText size={14} /><span className="truncate">{p.title || tr('제목 없음')}</span><time>{p.date}</time>
          </button>
        </li>
      ))}
    </ol>
  )
}

interface Props {
  turn: Turn
  onOpen(entryId: string): void
  onCard(at: number, patch: Partial<AiCard>): void
  ref?: Ref<HTMLElement>
}
export function TalkTurn({ turn, onOpen, onCard, ref }: Props): ReactElement {
  return (
    <section ref={ref} className={t.turn} aria-label={turn.question}>
      <p className={t.asked}>{turn.question}</p>
      <Warnings lost={[]} cut={turn.result.cut} />
      {turn.result.text && <MarkdownView markdown={turn.result.text} />}
      {turn.cards.map((c, i) => <ActionCard key={i} card={c} onChange={(patch) => onCard(i, patch)} />)}
      {turn.parts.length > 0 && <Sources parts={turn.parts} onOpen={onOpen} />}
    </section>
  )
}
