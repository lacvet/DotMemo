/** 처음 화면: Word에서 적은 모양과 채워진 모양을 나란히 보인다. 글은 지어낸 고정 예다 */
import { ArrowRight } from 'lucide-react'
import { type CSSProperties, type ReactElement, useState } from 'react'
import { tr } from '../../../../shared/i18n'
import { cx } from '../../lib/format'
import { trRich } from '../../lib/rich'
import { CopyName, slot, useCopied } from './Copy'
import s from './forms.module.css'

interface Row { label: string; name: string; value: string[] }
const meeting = (): { title: string; rows: Row[] } => ({
  title: tr('회의록'),
  rows: [
    { label: tr('회의명'), name: tr('제목'), value: [tr('하반기 단가 회의')] },
    { label: tr('일시'), name: tr('날짜'), value: ['2026-12-24'] },
    { label: tr('참석'), name: tr('참석자'), value: [tr('김가온, 이나래')] },
    { label: tr('내용'), name: tr('논의'), value: [`• ${tr('단가를 다음 달부터 바꾼다')}`, `• ${tr('견적서 양식을 하나로 합친다')}`] }
  ]
})
const weekly = (): { title: string; rows: Row[] } => ({
  title: tr('주간 업무 보고'),
  rows: [
    { label: tr('기간'), name: tr('기간'), value: ['2026-12-21 ~ 2026-12-27'] },
    { label: tr('작성자'), name: tr('작성자'), value: [tr('김가온')] },
    { label: tr('금주 실적'), name: tr('금주 실적'), value: [`• ${tr('거래처 두 곳의 견적을 비교함')}`] },
    { label: tr('차주 계획'), name: tr('차주 계획'), value: [`• ${tr('다음 주에 포장재를 시험함')}`] }
  ]
})

export function FirstScreen({ report }: { report: boolean }): ReactElement {
  const { title, rows } = report ? weekly() : meeting()
  const [hot, setHot] = useState<number | null>(null)
  const [copied, mark] = useCopied()
  const paper = (filled: boolean): ReactElement => (
    <figure className={s.paperBox}>
      <figcaption>{filled ? tr('이렇게 채워집니다') : tr('Word에서 이렇게 적으면')}</figcaption>
      <div className={cx(s.paper, filled && s.filled)}>
        <strong>{title}</strong>
        <dl>
          {rows.map((r, i) => (
            // biome-ignore lint/a11y/noStaticElementInteractions: 짝이 되는 줄을 함께 밝히는 꾸밈이다
            <div key={r.name} data-hot={hot === i} onPointerEnter={() => setHot(i)} onPointerLeave={() => setHot(null)} onFocus={() => setHot(i)} onBlur={() => setHot(null)}>
              <dt>{r.label}</dt>
              <dd style={{ '--i': i } as CSSProperties}>{filled ? r.value.map((v) => <span key={v}>{v}</span>) : <CopyName name={r.name} onCopied={mark} />}</dd>
            </div>
          ))}
        </dl>
      </div>
    </figure>
  )
  const example = slot(tr('제목'))
  const b = (x: React.ReactNode): ReactElement => <b>{x}</b>
  return (
    <div className={s.first}>
      <p>{report ? trRich('Word 양식에 <b>{slot}</b>처럼 적어 두면, 그 자리를 이 보고서의 글로 채웁니다.', { slot: example, b }) : trRich('Word 양식에 <b>{slot}</b>처럼 적어 두면, 그 자리를 이 기록의 글로 채웁니다.', { slot: example, b })}</p>
      <div className={s.papers}>
        {paper(false)}
        <ArrowRight size={18} aria-hidden />
        {paper(true)}
      </div>
      <ol className={s.steps}>
        <li>{tr('회사 양식을 Word에서 엽니다.')}</li>
        <li>{tr('채울 자리마다 이름을 중괄호 두 개로 감싸 적고 저장합니다. 위 그림의 이름을 누르면 복사됩니다.')}</li>
        <li>{tr('그 파일을 여기서 고릅니다.')}</li>
      </ol>
      <p className={s.copied} aria-live="polite">{copied && tr('복사했습니다. Word에서 채울 자리에 붙여 넣으세요.')}</p>
    </div>
  )
}
