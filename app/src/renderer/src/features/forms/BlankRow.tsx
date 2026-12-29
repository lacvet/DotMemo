/** 빈칸 한 줄: 이름, 어디서 왔는지(누르면 바꾼다), 채워질 글 */
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ChevronDown, PenLine } from 'lucide-react'
import { type KeyboardEvent, type ReactElement, useEffect, useRef, useState } from 'react'
import { LIST_FIELDS } from '../../../../shared/form/names'
import type { FormPick } from '../../../../shared/form/types'
import type { SourceItem } from '../../../../shared/form/values'
import { lang, tr } from '../../../../shared/i18n'
import { api } from '../../lib/api'
import { cx } from '../../lib/format'
import { Input, Menu, type MenuItem, Textarea } from '../../ui'
import { MarkdownView } from '../editor'
import s from './forms.module.css'
import { peek } from './NameList'
import { type Line, type OneLine, textOf, valueText } from './state'

/** 어디서 채울지 메뉴의 '기록의 값'에 보이는 앱의 이름. 날짜는 기록이면 하루, 보고서이면 기간이다 */
const listed = (report: boolean): Set<string> => new Set(['title', report ? 'period' : 'date', 'time', 'project', 'author'])

function origin(line: Line, edits: Record<string, string>, report: boolean, stored: boolean): string {
  if (line.kind === 'list') return line.rows.length ? tr('‘{name}’ 목록 {n}줄', { name: line.filled.name!, n: line.rows.length }) : tr('맞는 글이 없습니다')
  const { from, name = '' } = line.filled
  const edited = edits[line.key] !== undefined && edits[line.key] !== valueText(line.filled.value)
  if (from === 'typed') return !edited && stored ? tr('지난번에 적은 글') : tr('직접 적음')
  if (from === 'none') return edited && edits[line.key] ? tr('직접 적음') : tr('맞는 글이 없습니다')
  const say = from === 'base' ? (report ? tr('보고서의 {name}', { name }) : tr('기록의 {name}', { name }))
    : from === 'line' ? tr('‘{name}’ 줄', { name }) : from === 'head' ? tr('‘{name}’ 머리글', { name }) : tr('‘{name}’ 속성', { name })
  return edited ? tr('{from} · 고침', { from: say }) : say
}

function choices(line: Line, sources: readonly SourceItem[], report: boolean, pick: (p: FormPick) => void): MenuItem[] {
  const shown = listed(report)
  const current = (x: SourceItem): boolean => x.name === line.filled.name && (x.from === line.filled.from || (line.kind === 'list' && x.from === 'head'))
  const item = (x: SourceItem): MenuItem => ({ label: x.name, note: peek(valueText(x.value)).slice(0, 16), checked: current(x), onSelect: () => pick(x.from === 'head' ? { head: x.name } : { name: x.name }) })
  const heads = sources.filter((x) => x.from === 'head')
  const under: MenuItem[] = heads.length ? [{ heading: tr('머리글 아래의 글') }, ...heads.map(item)] : []
  if (line.kind === 'list') return under.length ? under : [{ heading: tr('맞는 글이 없습니다') }]
  const values = sources.filter((x) => x.from !== 'head' && (x.from !== 'base' || shown.has(x.base!)))
  return [
    ...(values.length ? [{ heading: tr('기록의 값') }, ...values.map(item)] : []),
    ...under,
    { separator: true },
    { label: tr('직접 적기'), icon: PenLine, checked: line.filled.from === 'typed', onSelect: () => pick({ text: '' }) }
  ]
}

interface Props {
  line: Line
  edits: Record<string, string>
  sources: readonly SourceItem[]
  report: boolean
  entryId?: string
  /** 직접 적은 글이 지난번 것이다 */
  stored: boolean
  disabled: boolean
  onEdit(text: string): void
  onPick(pick: FormPick): void
  /** 한 줄 입력에서 Enter */
  onNext(): void
}

export function BlankRow(p: Props): ReactElement {
  const { line, edits, report, stored, disabled } = p
  const name = line.kind === 'list' ? line.list : line.blank.name
  const none = line.kind === 'list' ? !line.rows.length : line.filled.from === 'none' && !textOf(line, edits)
  const typing = line.kind === 'one' && (line.filled.from === 'none' || line.filled.from === 'typed') && !!edits[line.key]
  const value = useRef<HTMLDivElement>(null)
  // '직접 적기'를 고르면, 메뉴가 닫히며 단추로 돌아온 초점을 입력으로 넘긴다. 다른 것을 고르면 단추에 남는다
  const toType = useRef(false)
  const pick = (next: FormPick): void => {
    toType.current = 'text' in next
    p.onPick(next)
  }
  const focusInput = (): void => {
    if (!toType.current) return
    toType.current = false
    value.current?.querySelector<HTMLElement>('[data-value]')?.focus()
  }
  return (
    <div className={s.blank} data-blank>
      <div className={s.blankName}>
        <strong className="truncate" title={name}>{name}</strong>
        <Menu trigger={(
          <button type="button" className={s.origin} data-none={none} disabled={disabled} onFocus={focusInput} aria-label={`${tr('어디서 채울지 고르기: {name}', { name })} · ${origin(line, edits, report, stored)}`} title={origin(line, edits, report, stored)}>
            <span className="truncate">{origin(line, edits, report, stored)}</span><ChevronDown size={12} />
          </button>
        )} items={() => choices(line, p.sources, report, pick)} />
      </div>
      <div className={s.value} ref={value}>
        {line.kind === 'list' ? <ListValue line={line} /> : <OneValue key={`${line.filled.from}:${line.filled.name ?? ''}`} {...p} line={line} />}
        {line.kind === 'one' && line.filled.from !== 'none' && line.filled.from !== 'typed' && edits[line.key] !== undefined && edits[line.key] !== valueText(line.filled.value) && (
          <small>{tr('이 양식에만 고친 글이 들어갑니다. 기록은 바뀌지 않습니다.')}</small>
        )}
        {typing && <small>{tr('다음에도 이 글로 채웁니다.')}</small>}
      </div>
    </div>
  )
}

function ListValue({ line }: { line: Extract<Line, { kind: 'list' }> }): ReactElement {
  if (!line.rows.length) return <small>{tr('‘{name}’ 아래에 목록이 없습니다. 표에는 빈 줄 하나를 남깁니다.', { name: line.list })}</small>
  return (
    <>
      <table className={s.list}>
        <thead><tr>{line.fields.map((f) => <th key={f}>{LIST_FIELDS[f][lang()]}</th>)}</tr></thead>
        <tbody>{line.rows.slice(0, 6).map((r, i) => <tr key={i}>{line.fields.map((f) => <td key={f}>{f === 'no' ? (r.no ?? i + 1) : r[f]}</td>)}</tr>)}</tbody>
      </table>
      {line.rows.length > 6 && <small>{tr('외 {n}줄', { n: line.rows.length - 6 })}</small>}
    </>
  )
}

function OneValue({ line, edits, entryId, disabled, onEdit, onNext }: Props & { line: OneLine }): ReactElement {
  const [editing, setEditing] = useState(false)
  const text = textOf(line, edits)
  const markdown = !!line.filled.value && 'markdown' in line.filled.value
  const long = markdown || valueText(line.filled.value).includes('\n')
  const name = line.blank.name
  if (!long) {
    const none = line.filled.from === 'none' || line.filled.from === 'typed'
    return (
      <Input
        value={text} aria-label={name} disabled={disabled} data-value data-none={none && !text}
        placeholder={none ? tr('직접 적거나 왼쪽에서 고르세요') : ''}
        onChange={(e) => onEdit(e.target.value)}
        onKeyDown={(e: KeyboardEvent) => { if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.nativeEvent.isComposing) { e.preventDefault(); onNext() } }}
      />
    )
  }
  if (editing) return <Textarea rows={4} value={text} aria-label={name} data-editing data-value autoFocus onChange={(e) => onEdit(e.target.value)} onBlur={() => setEditing(false)} />
  return <Preview text={text} markdown={markdown} plain={line.blank.plain} name={name} entryId={entryId} disabled={disabled} onClick={() => setEditing(true)} />
}

/** 글만 받는 자리에 적힐 글. 저장할 때와 같은 함수(주 프로세스)로 만든다. markdown이 null이면 묻지 않는다 */
function usePlain(markdown: string | null, entryId?: string): string {
  const { data, isError } = useQuery({
    queryKey: ['formPlain', entryId, markdown], queryFn: () => api.forms.plain(markdown!, entryId),
    enabled: markdown !== null, placeholderData: keepPreviousData, staleTime: Infinity, gcTime: 0
  })
  return data ?? (isError ? markdown! : '')
}

/** 긴 글의 미리 보기. 누르면 고친다. 상자보다 길면 아래가 옅어진다 */
function Preview({ text, markdown, plain, name, entryId, disabled, onClick }: {
  text: string; markdown: boolean; plain: boolean; name: string; entryId?: string; disabled: boolean; onClick(): void
}): ReactElement {
  const written = usePlain(plain && markdown ? text : null, entryId)
  const box = useRef<HTMLButtonElement>(null)
  const [cut, setCut] = useState(false)
  useEffect(() => {
    const el = box.current!
    const watch = new ResizeObserver(() => setCut(el.scrollHeight > el.clientHeight + 1))
    watch.observe(el.firstElementChild!)
    return () => watch.disconnect()
  }, [])
  return (
    <button ref={box} type="button" className={cx(s.preview, plain && s.plain)} data-cut={cut} aria-label={`${tr('고치기')}: ${name}`}
      disabled={disabled} data-value onClick={onClick}>
      {plain || !markdown ? <span>{markdown ? written : text}</span> : <span inert><MarkdownView markdown={text} entryId={entryId} knownLinks /></span>}
      <em>{tr('고치기')}</em>
    </button>
  )
}
