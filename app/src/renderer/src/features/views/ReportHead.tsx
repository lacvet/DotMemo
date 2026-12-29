/** 보고서의 머리글: 종류와 기간을 고르고, 저장하거나 복사한다 */
import { type Msg, named, tr, trLater } from '../../../../shared/i18n'
import { ChevronLeft, ChevronRight, ClipboardCopy, Copy, Ellipsis, FileChartColumn, FileDown, FileInput, FilePenLine, Sheet, Table2, Sparkles } from 'lucide-react'
import { useEffect, useRef, type ReactElement, type ReactNode } from 'react'
import { REVIEW_TITLE } from '../../../../shared/review-kinds'
import type { ExportFormat } from '../../lib/api'
import { Button, IconButton, Menu, type MenuItem, Segmented } from '../../ui'
import { useReportView, type ReportKind } from './page-view'
import p from './parts.module.css'
import type { ReportActs } from './report-acts'
import s from './report.module.css'

/** 표로 복사는 표로 만들 것이 있는 정리에만 있다 */
const copies = (acts: ReportActs): MenuItem[] => [
  ...(acts.copyTable ? [{ label: tr('표로 복사 (Excel)'), icon: Table2, onSelect: acts.copyTable }] : []),
  { label: tr('Markdown으로 복사'), icon: Copy, onSelect: acts.copyRaw }
]
const OTHERS: readonly [ExportFormat, Msg][] = [['pdf', trLater('PDF로 저장')], ['html', trLater('HTML로 저장')], ['md', trLater('Markdown으로 저장')]]

const NAME: Record<ReportKind, { title: Msg; short: Msg; prev: Msg; next: Msg }> = {
  weekly: { title: trLater('주간 보고서'), short: trLater('주간'), prev: trLater('이전 주'), next: trLater('다음 주') },
  monthly: { title: trLater('월간 보고서'), short: trLater('월간'), prev: trLater('이전 달'), next: trLater('다음 달') },
  quarter: { title: REVIEW_TITLE.quarter, short: trLater('분기'), prev: trLater('이전 분기'), next: trLater('다음 분기') },
  half: { title: REVIEW_TITLE.half, short: trLater('반기'), prev: trLater('이전 반기'), next: trLater('다음 반기') },
  year: { title: REVIEW_TITLE.year, short: trLater('연간'), prev: trLater('이전 해'), next: trLater('다음 해') }
}
const KINDS = (Object.keys(NAME) as ReportKind[]).map((value) => ({ value, label: NAME[value].short }))

/** 종류를 바꾸면 화면의 틀에 따라 머리말이 새로 만들어진다. 고르던 초점은 새 머리말이 잇는다 */
let choosing = false

export function ReportHead({ label, ready, acts }: { label: ReactNode; ready: boolean; acts: ReportActs }): ReactElement {
  const { kind, offset } = useReportView()
  const { title, prev, next } = NAME[kind]
  const go = (v: { kind?: ReportKind; offset: number }): void => useReportView.setState({ ...v, month: null })
  const head = useRef<HTMLElement>(null)
  // biome-ignore lint/correctness/useExhaustiveDependencies: 종류가 바뀌거나 머리말이 새로 만들어진 때에만 본다
  useEffect(() => {
    if (!choosing) return
    choosing = false
    if (document.activeElement === document.body) head.current?.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]')?.focus()
  }, [kind])
  return (
    <header ref={head} className={s.head}>
      <h1><FileChartColumn className={p.pageIcon} size={20} />{tr(title)}</h1>
      <Segmented label={tr('보고서 종류')} value={kind} options={named(KINDS)} onChange={(k: ReportKind) => { choosing = !!head.current?.contains(document.activeElement); go({ kind: k, offset: 0 }) }} />
      <div className={s.period}>
        <IconButton icon={ChevronLeft} label={tr(prev)} onClick={() => go({ offset: offset - 1 })} />
        <span aria-live="polite">{label}</span>
        <IconButton icon={ChevronRight} label={tr(next)} disabled={offset >= 0} onClick={() => go({ offset: offset + 1 })} />
      </div>
      <span className={p.spacer} />
      <div className={s.acts}>
        <Button icon={FileDown} disabled={!ready} onClick={acts.file('docx')}>{tr('Word로 저장')}</Button>
        <Button icon={FileInput} disabled={!ready} onClick={acts.keep}>{tr('기록으로 남기기')}</Button>
        <Menu align="end" trigger={<IconButton icon={Ellipsis} label={tr('다른 형식으로 저장하거나 복사')} disabled={!ready} />} items={[...copies(acts), { separator: true }, { label: tr('AI로 정리'), icon: Sparkles, onSelect: acts.ai }, { label: tr('Claude·Codex에 시킬 말 복사'), icon: ClipboardCopy, onSelect: acts.askOut }, { label: tr('회사 양식에 채우기…'), icon: FilePenLine, onSelect: acts.form }, ...(acts.fileTable ? [{ label: tr('Excel로 저장'), icon: Sheet, onSelect: acts.fileTable }] : []), ...OTHERS.map(([f, name]) => ({ label: tr(name), icon: FileDown, onSelect: acts.file(f) }))]} />
        <Button variant="primary" icon={Copy} disabled={!ready} onClick={acts.copy}>{tr('복사')}</Button>
      </div>
    </header>
  )
}
