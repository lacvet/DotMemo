/** 요약 줄과 그 근거. 근거는 보고서의 줄 그대로 보이고, 그 줄이 나온 기록을 연다 */
import { FileText } from 'lucide-react'
import type { ReactElement } from 'react'
import { tr } from '../../../../shared/i18n'
import { inlineDay } from '../../../../shared/i18n/dates'
import { plainInline } from '../../../../shared/text'
import type { ShownBrief } from './brief'
import s from './brief.module.css'

/** 한 줄에 보이는 근거의 수 */
const SHOWN = 4

export function BriefView({ brief, onOpen }: { brief: ShownBrief; onOpen(entryId: string): void }): ReactElement {
  return (
    <section className={s.brief} aria-label={tr('핵심 요약')}>
      <h2>{tr('핵심 요약')}</h2>
      <ul className={s.lines}>
        {brief.lines.map(({ line, facts }) => (
          <li key={line.text}>
            <p>{line.text}</p>
            <ul className={s.facts} aria-label={tr('근거')}>
              {facts.slice(0, SHOWN).map((f) => (
                <li key={f.n}>
                  <span className={s.where}>{f.where}</span>
                  <span className={s.fact}>{plainInline(f.text)}</span>
                  {f.entry && (
                    <button type="button" title={tr('근거 기록 열기')} onClick={() => onOpen(f.entry!.id)}>
                      <FileText size={13} /><span className="truncate">{f.entry.title || tr('제목 없음')}</span><time>{inlineDay(f.entry.entryDate.slice(0, 10))}</time>
                    </button>
                  )}
                </li>
              ))}
              {facts.length > SHOWN && <li>{tr('그 밖에 {n}줄', { n: facts.length - SHOWN })}</li>}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  )
}
