/** 기록 합치기: 차례를 정하면 맨 위 기록의 본문 끝에 나머지를 잇는다 */
import { useQuery } from '@tanstack/react-query'
import { ArrowDown, ArrowUp, FileText, X } from 'lucide-react'
import { useMemo, useState, type KeyboardEvent, type ReactElement } from 'react'
import { api, type Entry, type EntryTitle } from '../../lib/api'
import { friendlyDate } from '../../lib/format'
import { reallyMoved } from '../../lib/hover'
import { useEntryTitles, useProjectMap } from '../../lib/queries'
import { currentEntryId, useUi } from '../../lib/store'
import { toast, toastError } from '../../lib/toast'
import { Button, Chip, Dialog, IconButton, Input } from '../../ui'
import { flushWindows, openEntry, titleOf } from './actions'
import { matchEntries } from './Palette'
import { MarkIcon } from './route'
import s from './merge.module.css'
import { listed, tr } from '../../../../shared/i18n'

type Row = Pick<Entry, 'id' | 'title' | 'icon' | 'entryDate' | 'preview' | 'isLocked'>
export function MergeDialog({ arg, onClose }: { arg: unknown; onClose: () => void }): ReactElement | null {
  const given = arg as string[]
  const { data } = useQuery({
    queryKey: ['entries', 'merge', given], staleTime: 0, gcTime: 0,
    // 여러 개를 골랐으면 날짜 순서로 놓는다. 하나면 그 기록이 맨 위다
    queryFn: async () => (await Promise.all(given.map((id) => api.entries.get(id)))).filter((e) => e !== null).sort((a, b) => a.entryDate.localeCompare(b.entryDate) || (a.startTime ?? '').localeCompare(b.startTime ?? '') || a.createdAt.localeCompare(b.createdAt))
  })
  return data ? <MergeForm initial={data} onClose={onClose} /> : null
}

function MergeForm({ initial, onClose }: { initial: Row[]; onClose: () => void }): ReactElement {
  const [list, setList] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [first, ...rest] = list
  const locked = list.find((e) => e.isLocked)
  const ready = !!first && rest.length > 0 && !locked && !busy
  const shift = (i: number, d: -1 | 1): void => setList(list.with(i, list[i + d]!).with(i + d, list[i]!))
  const add = async (id: string): Promise<void> => {
    const e = await api.entries.get(id)
    if (e) setList((l) => (l.some((x) => x.id === id) ? l : [...l, e]))
  }
  const submit = async (): Promise<void> => {
    if (!ready) return
    setBusy(true)
    try {
      await merge(list)
      onClose()
    } catch (e) {
      setBusy(false)
      toastError(e)
    }
  }
  return (
    <Dialog
      title={tr('기록 합치기')}
      width={560}
      onClose={onClose}
      footer={
        <>
          <span className={s.hint}>{locked ? tr('‘{title}’ 기록이 잠겨 있습니다. 잠금을 해제해야 합칠 수 있습니다.', { title: titleOf(locked.title) }) : tr('태그, 첨부, 알림, 하위 기록도 맨 위 기록으로 모읍니다. 나머지 기록은 휴지통으로 갑니다.')}</span>
          <Button onClick={onClose}>{tr('취소')}</Button>
          <Button type="submit" form="merge-form" variant="primary" autoFocus={list.length > 1} disabled={!ready}>{busy ? tr('합치는 중…') : tr('합치기')}</Button>
        </>
      }
    >
      <form id="merge-form" onSubmit={(e) => { e.preventDefault(); void submit() }}>
        <p className={s.intro}>{tr('맨 위 기록의 끝에 나머지 기록을 차례로 붙입니다.')}</p>
        <ol className={s.list} aria-label={tr('합칠 차례')}>
          {list.map((e, i) => (
            <li key={e.id} className={s.row} data-first={i === 0}>
              <span className={s.icon}><MarkIcon mark={{ icon: FileText, emoji: e.icon }} /></span>
              <span className={s.text}>
                <span className={s.name}><strong className="truncate">{titleOf(e.title)}</strong>{i === 0 && <Chip>{tr('남길 기록')}</Chip>}</span>
                <small className="truncate">{friendlyDate(e.entryDate)}{e.preview && ` · ${e.preview}`}</small>
              </span>
              <IconButton icon={ArrowUp} size="sm" label={tr('위로: {title}', { title: titleOf(e.title) })} disabled={i === 0} onClick={() => shift(i, -1)} />
              <IconButton icon={ArrowDown} size="sm" label={tr('아래로: {title}', { title: titleOf(e.title) })} disabled={i === list.length - 1} onClick={() => shift(i, 1)} />
              <IconButton icon={X} size="sm" label={tr('빼기: {title}', { title: titleOf(e.title) })} disabled={list.length === 1} onClick={() => setList(list.filter((x) => x !== e))} />
            </li>
          ))}
        </ol>
        <AddEntry taken={list.map((e) => e.id)} focus={list.length < 2} onAdd={(id) => void add(id).catch(toastError)} />
      </form>
    </Dialog>
  )
}

function AddEntry({ taken, focus, onAdd }: { taken: string[]; focus: boolean; onAdd: (id: string) => void }): ReactElement {
  const { data: titles } = useEntryTitles()
  const projects = useProjectMap()
  const [q, setQ] = useState('')
  const [at, setAt] = useState(0)
  const found = useMemo((): EntryTitle[] => {
    const rest = (titles ?? []).filter((e) => !taken.includes(e.id))
    return q.trim() ? matchEntries(rest, q.trim(), projects, 6) : []
  }, [titles, projects, q, taken])
  const cur = Math.min(at, found.length - 1)
  const pick = (id: string | undefined): void => { if (id) { onAdd(id); setQ(''); setAt(0) } }
  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'ArrowDown' && found.length) setAt((cur + 1) % found.length)
    else if (e.key === 'ArrowUp' && found.length) setAt((cur - 1 + found.length) % found.length)
    // 찾던 말이 있으면 Enter로 합치지 않고 목록에 넣는다
    else if (e.key === 'Enter' && q.trim()) pick(found[cur]?.id)
    else return
    e.preventDefault()
  }
  return (
    <div className={s.add}>
      <Input autoFocus={focus} value={q} placeholder={tr('합칠 기록 찾기')} aria-label={tr('합칠 기록 찾기')} role="combobox" aria-expanded={found.length > 0} aria-controls="merge-found" aria-activedescendant={found.length ? `merge-${cur}` : undefined} onChange={(e) => { setQ(e.target.value); setAt(0) }} onKeyDown={onKeyDown} />
      <div id="merge-found" role="listbox" aria-label={tr('찾은 기록')}>
        {found.map((e, i) => (
          <button key={e.id} id={`merge-${i}`} type="button" role="option" aria-selected={i === cur} tabIndex={-1} onPointerMove={(e) => { if (reallyMoved(e)) setAt(i) }} onClick={() => pick(e.id)}>
            <MarkIcon mark={{ icon: FileText, emoji: e.icon }} />
            <span className="truncate">{titleOf(e.title)}</span>
            <time>{friendlyDate(e.entryDate)}</time>
          </button>
        ))}
        {!!q.trim() && !found.length && titles && <p className={s.none}>{tr('맞는 기록이 없습니다.')}</p>}
      </div>
    </div>
  )
}

async function merge(list: readonly Row[]): Promise<void> {
  await flushWindows()
  const here = currentEntryId()
  const undo = await api.entries.merge(list.map((e) => e.id))
  useUi.getState().dropEntries(undo.sources)
  if (here && undo.sources.includes(here)) openEntry(undo.id)
  const back = async (): Promise<void> => {
    await flushWindows()
    const kept = await api.entries.undoMerge(undo)
    if (here && undo.sources.includes(here)) openEntry(here)
    toast(kept.length ? tr('되돌렸습니다. 그 뒤에 고친 기록의 링크는 그대로 두었습니다: {map}', { map: listed(kept.map(titleOf)) }) : tr('합치기 전으로 되돌렸습니다.'))
  }
  toast(`${tr('기록 {n}개를 ‘{title}’에 합쳤습니다.', { n: list.length, title: titleOf(list[0]!.title) })}${undo.links.length ? tr(' 다른 기록 {n}개의 링크도 고쳤습니다.', { n: undo.links.length }) : ''}`, { label: tr('실행 취소'), run: () => void back().catch(toastError) })
}
