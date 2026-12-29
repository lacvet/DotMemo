/** 쓸 수 있는 이름: 지금 기록에 값이 있는 것. 누르면 복사한다 */
import { type ReactElement, useMemo } from 'react'
import { BASE_NAMES, type Base, LIST_FIELDS } from '../../../../shared/form/names'
import { type FormSource, formSources, type SourceItem } from '../../../../shared/form/values'
import { lang, tr } from '../../../../shared/i18n'
import { plainInline } from '../../../../shared/text'
import { CopyName, useCopied } from './Copy'
import s from './forms.module.css'
import { valueText } from './state'

const ORDER: readonly Base[] = ['title', 'date', 'period', 'time', 'project', 'author']
/** 값의 앞부분. 꾸밈, 글머리, 체크 상자는 빼고 줄 바꿈은 빈칸으로 본다 */
export const peek = (text: string): string => text.split('\n').map(plainInline).join(' ').replace(/\s+/g, ' ').trim().slice(0, 40)

function sorted(items: readonly SourceItem[], report: boolean): SourceItem[] {
  const base = ORDER.filter((b) => (report ? b !== 'date' : b !== 'period')).flatMap((b) => items.find((x) => x.base === b) ?? [])
  const of = (from: SourceItem['from']): SourceItem[] => items.filter((x) => x.from === from)
  const named = (b: Base): boolean => b === 'project' || b === 'author'
  return [...base.filter((x) => !named(x.base!)), ...of('line'), ...base.filter((x) => named(x.base!)), ...of('head'), ...of('prop')]
}

/** wide: 창 안에 넓게 편다. 스크롤은 창이 하고 이름은 두 줄로 나란히 둔다 */
export function NameList({ source, wide }: { source: FormSource; wide?: boolean }): ReactElement {
  const [copied, mark] = useCopied()
  const items = useMemo(() => formSources(source), [source])
  const list = items.find((x) => x.from === 'head' && /^\s*[-*+] \[[ xX]\] /m.test(valueText(x.value)))
  const report = source.kind === 'report'
  return (
    <div className={s.names} data-wide={wide}>
      <h3>
        {report ? tr('이 보고서에 글이 있는 이름') : tr('이 기록에 글이 있는 이름')}
        <small aria-live="polite">{copied ? tr('복사했습니다') : tr('누르면 복사합니다')}</small>
      </h3>
      <ul>
        {sorted(items, report).map((x) => (
          <li key={`${x.from}:${x.name}`}>
            <CopyName name={x.base ? BASE_NAMES[x.base][lang()] : x.name} className={s.nameRow} onCopied={mark}><span className="truncate">{peek(valueText(x.value))}</span></CopyName>
          </li>
        ))}
      </ul>
      {list && (
        <>
          <h3>{tr('표의 한 줄에 적는 이름')}</h3>
          <p>{tr('Word 표의 한 줄에 나란히 적으면, 할 일의 수만큼 줄이 늘어납니다.')}</p>
          <div className={s.fields}>{(['no', 'text', 'person', 'due'] as const).map((f) => <CopyName key={f} name={`${list.name}.${LIST_FIELDS[f][lang()]}`} onCopied={mark} />)}</div>
        </>
      )}
      <p>{tr('속성 이름과 머리글도 이름으로 쓸 수 있습니다.')}</p>
    </div>
  )
}
