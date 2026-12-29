/** AI의 답을 보이고, 고른 자리에 넣는다. 넣은 것은 되돌리기(Ctrl+Z)로 되돌린다 */
import { ChevronDown, Copy, FilePlus2, RotateCcw } from 'lucide-react'
import { type ReactElement, type ReactNode, useEffect, useMemo, useState } from 'react'
import { type AiTask, taskLines } from '../../../../shared/ai'
import { type BriefLine, withBrief } from '../../../../shared/ai-brief'
import { tr } from '../../../../shared/i18n'
import { matchTag } from '../../../../shared/match-name'
import { api } from '../../lib/api'
import { useEntry, useTags } from '../../lib/queries'
import { toast, toastError } from '../../lib/toast'
import { Button, Checkbox, Menu, Segmented } from '../../ui'
import { type Held, MarkdownView, type PutWhere } from '../editor'
import { checkText } from '../privacy'
import { Frame } from '../settings/parts'
import { BriefView } from './BriefView'
import { copyMd, type Done, newEntry } from './AiDialog'
import s from './ai.module.css'

interface Props { done: Done; title: string; entryId: string | null; held: Held | null; picked: boolean; onAgain(): void; onBack(): void; onClose(): void; /** 근거 기록을 연다 */ onOpen(entryId: string): void }

/** 고른 글을 고쳐 쓴 것이라, 바꿀 수 없으면 바로 아래에 둔다 */
const ADDS_BELOW: ReadonlySet<string> = new Set(['polish', 'translate', 'custom', 'table'])

export function Result({ done, title, entryId, held, picked, onAgain, onBack, onClose, onOpen }: Props): ReactElement {
  const { job, result, parts, masked } = done
  const { data: entry } = useEntry(entryId)
  const compare = job === 'polish'
  const [view, setView] = useState<'diff' | 'text'>(compare ? 'diff' : 'text')
  const [off, setOff] = useState<ReadonlySet<AiTask>>(new Set())
  const { brief } = done
  const lines = brief?.lines.map((x) => x.line) ?? []
  const linked = (l: BriefLine): string[] => brief!.lines.find((x) => x.line === l)!.facts.flatMap((f) => f.entry?.title ?? [])
  // 앱 안에 남기는 글에만 근거 링크를 단다
  const text = brief ? withBrief(brief.whole, lines, linked) : result.tasks ? taskLines(result.tasks.filter((t) => !off.has(t))) : result.text
  const can = !!held?.editable
  const of = { title: parts[0]!.title || tr('제목 없음') }
  const day = { day: parts[0]!.date ?? '' }
  const draftName = done.say === 'week' ? tr('{day} 한 주 초안', day) : tr('{day} 하루 초안', day)
  const name = job === 'draft' ? draftName : job === 'minutes' ? tr('{title} 회의록', of)
    : job === 'tasks' ? tr('{title} 할 일', of) : job === 'digest' ? parts[0]!.title : tr('{title} 정리', of)
  const put = (where: PutWhere): void => {
    const put1 = async (): Promise<void> => {
      // 본문 전체를 바꿀 때는 버전을 하나 남긴다
      if (where === 'whole' && entryId) await api.snapshots.create(entryId)
      if (!held!.put(text, where)) { toast(tr('그동안 본문이 바뀌어 넣지 않았습니다. 복사해서 넣으세요.')); return }
      onClose()
      toast(tr('본문에 넣었습니다. 되돌리기로 되돌릴 수 있습니다.'))
    }
    void put1().catch(toastError)
  }
  // 가리고 보낸 글로 바꾸면 있던 번호가 사라진다. 그때는 더하기만 한다
  const swaps = !masked && (job === 'polish' || job === 'translate' || job === 'custom' || job === 'table')
  const over = swaps && picked && !!held?.swaps(text)
  const main: { label: string; where: PutWhere } | null = !can ? null : over ? { label: tr('고른 글 바꾸기'), where: 'over' }
    : picked && ADDS_BELOW.has(job) ? { label: tr('고른 글 아래에 넣기'), where: 'below' } : swaps && !picked && job === 'polish' ? { label: tr('본문 바꾸기'), where: 'whole' } : { label: tr('맨 아래에 넣기'), where: 'end' }
  // 회의록은 맨 아래에 넣기만 한다. 초안도 있던 글 자리에는 넣지 않는다
  const only = job === 'minutes' && can
  const more: { label: string; where: PutWhere }[] = !can || only || job === 'draft' ? [] : ([
    ...(picked ? [{ label: tr('고른 글 아래에 넣기'), where: 'below' as const }] : []), { label: tr('맨 아래에 넣기'), where: 'end' as const },
    ...(swaps && !picked ? [{ label: tr('본문 바꾸기'), where: 'whole' as const }] : [])
  ].filter((m) => m.where !== main?.where))
  const copy = async (): Promise<void> => {
    const out = brief ? withBrief(brief.whole, lines) : text
    const clean = await checkText(name, [out], '복사')
    if (clean) await copyMd(clean(out))
  }
  const fresh = (): void => { void newEntry(name, text, entry).then(onClose).catch(toastError) }
  const again = <Button variant="ghost" icon={RotateCcw} onClick={onAgain}>{tr('다시 시키기')}</Button>
  if (result.titles)
    return <Frame title={title} onClose={onClose} width={560} footer={<><Button variant="ghost" onClick={onBack}>{tr('다른 일 시키기')}</Button>{again}</>}><Names titles={result.titles} tags={result.tags ?? []} entryId={entryId} can={can} /></Frame>
  return (
    <Frame
      title={title} onClose={onClose} width={760}
      footer={
        <>
          <span className={s.left}><Button variant="ghost" onClick={onBack}>{tr('다른 일 시키기')}</Button>{again}</span>
          <Button icon={Copy} disabled={!text} onClick={() => void copy().catch(toastError)}>{tr('복사')}</Button>
          {more.length > 0 && <Menu align="end" trigger={<Button disabled={!text}>{tr('다른 곳에 넣기')}<ChevronDown size={14} /></Button>} items={[...more.map((m) => ({ label: m.label, onSelect: () => put(m.where) })), { label: tr('새 기록으로'), icon: FilePlus2, onSelect: fresh }]} />}
          {!more.length && !only && <Button variant={main ? 'default' : 'primary'} icon={FilePlus2} disabled={!text} onClick={fresh}>{tr('새 기록으로')}</Button>}
          {main && <Button variant="primary" autoFocus disabled={!text} onClick={() => put(main.where)}>{main.label}</Button>}
        </>
      }
    >
      <div className={s.result}>
        <Warnings lost={result.lost} cut={result.cut} off={result.off} />
        {!!result.kept && <p className={s.warn} role="alert">{tr('AI의 문장을 쓰지 않고 원래 글을 둔 줄이 {n}개 있습니다. 답에 없었거나 원래 없던 숫자를 적었습니다.', { n: result.kept })}</p>}
        {!!result.dropped && <p className={s.warn} role="status">{tr('근거를 확인하지 못한 요약 {n}줄을 뺐습니다. 근거를 잘못 달았거나 보고서에 없는 숫자를 적었습니다.', { n: result.dropped })}</p>}
        {brief && !lines.length && <p className={s.warn} role="alert">{tr('근거를 확인한 요약이 없어 보고서만 보입니다. 다시 시키거나 다른 모델을 골라 보세요.')}</p>}
        {result.restored && <p className={s.warn} role="alert">{tr('합친 답에서 빠진 결정이나 할 일이 있어, 나누어 뽑은 것을 모두 두었습니다. 겹치는 줄이 있는지 확인하세요.')}</p>}
        {!!result.unsure && <p className={s.warn} role="alert">{tr('근거 시각을 확인하지 못한 줄이 {n}개 있습니다. 그 줄은 받아쓴 글에서 확인하세요.', { n: result.unsure })}</p>}
        {masked && !brief && <p className={s.warn}>{tr('번호를 가리고 보냈습니다. 있던 번호가 지워지지 않게, 글을 바꾸지 않고 더하기만 합니다.')}</p>}
        {compare && <Segmented label={tr('보기')} value={view} onChange={setView} options={[{ value: 'diff', label: tr('바뀐 곳') }, { value: 'text', label: tr('다듬은 글') }]} />}
        {result.tasks ? (result.tasks.length ? (
          <ul className={s.tasks}>
            {result.tasks.map((t) => (
              <li key={t.name}><label><Checkbox checked={!off.has(t)} onChange={() => setOff((x) => { const n = new Set(x); if (!n.delete(t)) n.add(t); return n })} /><span>{t.name}</span>{t.due && <time>{t.due}</time>}</label></li>
            ))}
          </ul>
        ) : <p>{tr('할 일을 찾지 못했습니다.')}</p>) : compare && view === 'diff' ? <Diff from={parts.map((p) => p.text).join('\n\n')} to={text} /> : brief ? (
          <>{lines.length > 0 && <BriefView brief={brief} onOpen={onOpen} />}<MarkdownView markdown={brief.whole.replace(/^# .*\n+/, '')} /></>
        ) : <MarkdownView markdown={text} entryId={entryId ?? undefined} />}
        <p className={s.muted}>{tr('AI가 쓴 글은 틀릴 수 있습니다. 넣기 전에 확인하세요.')}</p>
      </div>
    </Frame>
  )
}

export function Warnings({ lost, cut, off = 0 }: { lost: readonly string[]; cut: boolean; off?: number }): ReactNode {
  return (
    <>
      {cut && <p className={s.warn} role="alert">{tr('답이 길어 중간에 끊겼습니다. 글을 나누어 골라 다시 해 보세요.')}</p>}
      {lost.length > 0 && <p className={s.warn} role="alert">{tr('원문에 있던 링크나 그림 {n}개가 빠졌습니다: {list}', { n: lost.length, list: lost.slice(0, 5).join(', ') })}</p>}
      {off > 0 && <p className={s.warn} role="status">{tr('고른 말투와 다르게 끝난 문장이 {n}개 있습니다. 다시 시키거나 직접 고치세요.', { n: off })}</p>}
    </>
  )
}

/** 지운 글과 넣은 글을 낱말로 견준다. 긴 글이라 계산이 오래 걸리면 다듬은 글만 보인다 */
function Diff({ from, to }: { from: string; to: string }): ReactElement {
  const [parts, setParts] = useState<{ value: string; added?: boolean; removed?: boolean }[] | null | undefined>(undefined)
  useEffect(() => {
    let live = true
    void import('diff').then(({ diffWordsWithSpace }) => diffWordsWithSpace(from.trim(), to.trim(), { callback: (r) => { if (live) setParts(r ?? null) }, timeout: 3000 }))
    return () => { live = false }
  }, [from, to])
  if (parts === undefined) return <p className={s.muted}>{tr('견주는 중…')}</p>
  if (!parts) return <pre className={s.diff}>{to}</pre>
  if (parts.every((p) => !p.added && !p.removed)) return <p>{tr('고칠 곳이 없습니다.')}</p>
  // biome-ignore lint/suspicious/noArrayIndexKey: 차례가 바뀌지 않는다
  return <pre className={s.diff}>{parts.map((p, i) => (p.added ? <ins key={i}>{p.value}</ins> : p.removed ? <del key={i}>{p.value}</del> : <span key={i}>{p.value}</span>))}</pre>
}

function Names({ titles, tags, entryId, can }: { titles: string[]; tags: string[]; entryId: string | null; can: boolean }): ReactElement {
  const { data: entry } = useEntry(entryId)
  const { data: known = [] } = useTags()
  // 띄어쓰기나 층만 다른 태그가 있으면 그것을 쓴다
  const offered = useMemo(() => [...new Set(tags.map((t) => matchTag(t, known)?.name ?? t))], [tags, known])
  if (!entry) return <p>{tr('기록을 찾지 못했습니다.')}</p>
  const has = new Set(entry.tags.map((t) => t.name))
  const flip = (t: string): void => { void api.entries.update(entry.id, { tags: has.has(t) ? [...has].filter((x) => x !== t) : [...has, t] }).catch(toastError) }
  return (
    <div className={s.names}>
      <h3>{tr('제목')}</h3>
      <p className={s.muted}>{tr('지금: {title}', { title: entry.title || tr('제목 없음') })}</p>
      <div className={s.nameList}>{titles.map((t) => <Button key={t} disabled={!can} aria-pressed={entry.title === t} onClick={() => void api.entries.update(entry.id, { title: t }).then(() => toast(tr('제목을 바꿨습니다.'))).catch(toastError)}>{t}</Button>)}</div>
      {offered.length > 0 && <><h3>{tr('태그')}</h3><div className={s.tags}>{offered.map((t) => <Button key={t} size="sm" disabled={!can} variant={has.has(t) ? 'default' : 'ghost'} aria-pressed={has.has(t)} onClick={() => flip(t)}>#{t}</Button>)}</div></>}
    </div>
  )
}
