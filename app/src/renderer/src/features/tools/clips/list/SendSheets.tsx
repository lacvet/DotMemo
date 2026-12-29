/** 아래에서 올라오는 칸: 기록으로, 할 일로, 스니펫으로. 보내지 못하면 칸을 두고 그 아래에 까닭을 적는다 */
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { CalendarDays, FilePlus2, FileText, Lock, type LucideIcon } from 'lucide-react'
import { type KeyboardEvent, type ReactElement, useRef, useState } from 'react'
import { tr } from '../../../../../../shared/i18n'
import { monthDayWeek } from '../../../../../../shared/i18n/dates'
import { localDate } from '../../../../../../shared/text'
import type { ClipRow, ClipSep, SendTo } from '../../../../../../shared/tools/clips'
import { api } from '../../../../lib/api'
import { toast } from '../../../../lib/toast'
import { Button, Input } from '../../../../ui'
import s from './list.module.css'
import { firstLine } from './Rows'
import { Sheet } from './Sheet'

interface Common { onClose: () => void; back: () => HTMLElement | null }

/** 한 번에 하나만 보낸다. 되면 주 프로세스가 창을 닫는다 */
function useSend(): { why: string | null; busy: boolean; go: (work: () => Promise<void>, then?: () => void) => void; clear: () => void } {
  const [why, setWhy] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const running = useRef(false)
  const go = (work: () => Promise<void>, then?: () => void): void => {
    if (running.current) return
    running.current = true
    setBusy(true)
    setWhy(null)
    work().then(then, (e: unknown) => setWhy((e as Error).message)).finally(() => {
      running.current = false
      setBusy(false)
    })
  }
  return { why, busy, go, clear: () => setWhy(null) }
}

const Why = ({ why }: { why: string | null }): ReactElement | null => (why ? <p className={s.why} role="alert">{why}</p> : null)
const wordsOf = (row: ClipRow): string => row.name ?? (row.picture ? tr('그림') : firstLine(row.head))
/** 고른 것 한 줄. 여러 개면 몇 개인지도 */
function Quote({ rows }: { rows: readonly ClipRow[] }): ReactElement {
  return (
    <p className={s.quote}>
      <span>{wordsOf(rows[0]!)}</span>
      {rows.length > 1 && <small>{tr('{n}개를 고른 차례로 붙입니다.', { n: rows.length })}</small>}
    </p>
  )
}
const SAVED = (): string => tr('보낸 것은 보통 기록이라 백업과 맞추기에 들어갑니다.')

/** 어떻게 붙는지. 섞였으면 모두 적는다 */
const how = (rows: readonly ClipRow[]): string => [...new Set(rows.map((r) => (
  r.picture ? tr('그림은 첨부로 붙습니다.') : r.table ? tr('표는 표로 붙습니다.') : tr('서식은 빼고 글만 붙습니다.')
)))].join(' ')

interface Target { key: string; to: SendTo; title: string; icon: LucideIcon }
export function RecordSheet({ rows, sep, onClose, back }: Common & { rows: readonly ClipRow[]; sep: ClipSep }): ReactElement {
  const [query, setQuery] = useState('')
  const [at, setAt] = useState<number | null>(null)
  const { why, busy, go, clear } = useSend()
  const found = useQuery({ queryKey: ['clips', 'places', query], queryFn: () => api.clips.places(query), placeholderData: keepPreviousData, staleTime: 0 })
  const targets: Target[] = [
    { key: 'journal', to: { type: 'journal' }, title: tr('오늘 일지'), icon: CalendarDays },
    { key: 'new', to: { type: 'new' }, title: tr('새 기록'), icon: FilePlus2 },
    ...(found.data ?? []).map((p): Target => ({ key: p.id, to: { type: 'entry', id: p.id }, title: p.title || tr('제목 없음'), icon: p.locked ? Lock : FileText }))
  ]
  // 찾는 중이면 찾은 첫 기록을 가리킨다. 찾은 것이 없으면 아무것도 가리키지 않는다
  const current = Math.min(at ?? (query ? (targets.length > 2 ? 2 : -1) : 0), targets.length - 1)
  const ids = rows.map((r) => r.id)
  const send = (to: SendTo): void => go(() => api.clips.send(ids, to, sep))
  const enter = (): void => {
    if (at !== null || !query) {
      send(targets[current]!.to)
      return
    }
    // 보이는 것이 앞의 결과일 수 있다. 지금 적은 글의 첫 기록으로 보낸다
    go(async () => {
      const [first] = await api.clips.places(query)
      if (first) await api.clips.send(ids, { type: 'entry', id: first.id }, sep)
    })
  }
  const onKey = (e: KeyboardEvent<HTMLInputElement>): void => {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'ArrowDown') setAt((current + 1) % targets.length)
    else if (e.key === 'ArrowUp') setAt((Math.max(current, 0) + targets.length - 1) % targets.length)
    else if (e.key === 'Enter') enter()
    else return
    e.preventDefault()
  }
  return (
    <Sheet title={tr('어느 기록에 붙일까요?')} onClose={onClose} back={back} tall footer={<span>{how(rows)} {SAVED()}</span>}>
      <Quote rows={rows} />
      <Input
        data-first role="combobox" aria-label={tr('붙일 기록 찾기')} aria-expanded aria-controls="clip-places" aria-activedescendant={current < 0 ? undefined : `clip-place-${current}`}
        placeholder={tr('기록 제목')} value={query} onChange={(e) => { setQuery(e.target.value); setAt(null); clear() }} onKeyDown={onKey}
      />
      <Why why={why} />
      {query && !found.isPlaceholderData && found.data?.length === 0 && <p className={s.faded}>{tr('찾는 기록이 없습니다.')}</p>}
      <div className={s.places} id="clip-places" role="listbox" aria-label={tr('기록')} aria-busy={busy || undefined} tabIndex={-1}>
        {targets.map((x, i) => (
          // biome-ignore lint/a11y/useKeyWithClickEvents: 키보드는 검색 칸에서 화살표와 Enter로 고른다
          <div
            key={x.key} id={`clip-place-${i}`} role="option" tabIndex={-1} aria-selected={i === current}
            data-locked={x.icon === Lock || undefined} onPointerMove={() => setAt(i)} onClick={() => send(x.to)}
          >
            <x.icon size={15} aria-hidden />
            <span>{x.title}</span>
          </div>
        ))}
      </div>
    </Sheet>
  )
}

export function TaskSheet({ row, onClose, back }: Common & { row: ClipRow }): ReactElement {
  const [text, setText] = useState(() => firstLine(row.head).trim())
  const { why, busy, go } = useSend()
  const due = useQuery({ queryKey: ['clips', 'due', text], queryFn: () => api.clips.due(text), placeholderData: keepPreviousData, staleTime: 0 }).data
  const when = !due || due === localDate() ? tr('오늘') : monthDayWeek(due)
  const make = (): void => { if (text.trim()) go(() => api.clips.task(text)) }
  const footer = (
    <>
      <span>{tr('오늘 일지에 적습니다.')} {SAVED()}</span>
      <Button variant="primary" disabled={busy || !text.trim()} onClick={make}>{tr('할 일 만들기')}</Button>
    </>
  )
  return (
    <Sheet title={tr('할 일 만들기')} onClose={onClose} back={back} footer={footer}>
      <Input
        data-first data-select aria-label={tr('할 일')} value={text} maxLength={200} onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); make() } }}
      />
      <p className={s.faded} data-due>{tr('{when}까지', { when })}</p>
      <Why why={why} />
    </Sheet>
  )
}

export function SnipSheet({ row, onClose, back }: Common & { row: ClipRow }): ReactElement {
  const [word, setWord] = useState('')
  const { why, busy, go } = useSend()
  const save = (): void => {
    if (!word.trim()) return
    go(() => api.clips.snip(row.id, word), () => {
      toast(tr('스니펫으로 저장했습니다.'))
      onClose()
    })
  }
  const footer = (
    <>
      <span />
      <Button variant="primary" disabled={busy || !word.trim()} onClick={save}>{tr('저장')}</Button>
    </>
  )
  return (
    <Sheet title={tr('스니펫으로 저장')} onClose={onClose} back={back} footer={footer}>
      <Quote rows={[row]} />
      <Input
        data-first aria-label={tr('줄임말')} placeholder={tr('예: 인사')} value={word} maxLength={60} onChange={(e) => setWord(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); save() } }}
      />
      <Why why={why} />
      <p className={s.faded}>{tr('스니펫은 백업과 맞추기에 들어갑니다. 클립보드 모음을 지우거나 꺼도 남습니다.')}</p>
    </Sheet>
  )
}
