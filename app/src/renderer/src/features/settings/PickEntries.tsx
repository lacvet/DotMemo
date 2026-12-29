/** 백업에서 기록만 골라 되살리는 창 */
import { useVirtualizer } from '@tanstack/react-virtual'
import { FileSearch } from 'lucide-react'
import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import type { BackupDiff, BackupEntry, BackupInfo, RestoredEntries } from '../../../../shared/types'
import { api } from '../../lib/api'
import { friendlyDate, friendlyTime } from '../../lib/format'
import { toast, toastError } from '../../lib/toast'
import { Button, EmptyState, Input, Switch } from '../../ui'
import { flushEditors } from '../editor'
import { withPassword } from './BackupPassword'
import { Frame, ProgressBar, useBusy, useProgress } from './parts'
import c from '../shell/carry.module.css'
import s from './backup.module.css'
import { listed, type Msg, sentences, tr, trLater } from '../../../../shared/i18n'
import { num } from '../../../../shared/i18n/dates'

const STATE: Record<BackupEntry['state'], Msg> = { missing: trLater('지금 없음'), trashed: trLater('휴지통에 있음'), changed: trLater('내용이 다름'), same: trLater('같음') }
const DIFF: Record<BackupDiff, Msg> = { content: trLater('내용'), tags: trLater('태그'), project: trLater('프로젝트'), status: trLater('상태'), priority: trLater('우선순위'), icon: trLater('아이콘'), properties: trLater('속성') }
/** '태그, 속성이 다름'. 이름이 한 줄을 넘지 않게 max개까지만 적는다 */
export function stateText(e: Pick<BackupEntry, 'state' | 'differs'>, max = 7): string {
  const names = (e.differs ?? []).map((d) => tr(DIFF[d]))
  if (e.state !== 'changed' || !names.length) return tr(STATE[e.state])
  const rest = names.length - max
  if (rest > 0) return tr('{names} 외 {rest}개가 다름', { names: listed(names.slice(0, max)), rest })
  const last = names.at(-1)!
  return tr('{names}{이} 다름', { names: listed(names), 이: (last.charCodeAt(last.length - 1) - 0xac00) % 28 ? '이' : '가' })
}
const plain = (t: string): string => t.normalize('NFC').toLowerCase()
const nameOf = (e: BackupEntry): string => e.title.trim() || tr('제목 없음')

export function restoredMessage(r: RestoredEntries): string {
  return sentences(
    tr('기록 {n}개를 되살렸습니다.', { n: num(r.ids.length) }),
    r.lostFiles > 0 && tr('첨부 {lostFiles}개는 파일이 없어 빠졌습니다.', { lostFiles: num(r.lostFiles) }),
    r.lostValues > 0 && tr('지금 없는 속성의 값 {lostValues}개는 빠졌습니다.', { lostValues: num(r.lostValues) })
  )
}

/** onBack: 백업 목록으로 · onClose: 창을 모두 닫기 */
export function PickEntries({ backup, onBack, onClose }: { backup: BackupInfo; onBack: () => void; onClose: () => void }): ReactElement {
  const [list, setList] = useState<BackupEntry[] | null>(null)
  const [query, setQuery] = useState('')
  const [showSame, setShowSame] = useState(false)
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set())
  const [view, setView] = useState<BackupEntry | null>(null)
  const [busy, run] = useBusy()
  const progress = useProgress(busy)
  const find = useDeferredValue(plain(query.trim()))
  const { path } = backup

  // biome-ignore lint/correctness/useExhaustiveDependencies: 백업 하나를 한 번만 연다
  useEffect(() => {
    let live = true
    flushEditors()
      .then(() => withPassword(backup.fileName, (password) => api.backup.entries(path, password)))
      .then((x) => { if (live) x ? setList(x.value) : onBack() }, (e: unknown) => { if (live) { toastError(e); onBack() } })
    return () => {
      live = false
      void api.backup.closeEntries().catch(() => {})
    }
  }, [path])

  const shown = useMemo(() => (list ?? []).filter((e) => (showSame || e.state !== 'same') && (!find || plain(e.title).includes(find))), [list, showSame, find])
  const usable = useMemo(() => shown.filter((e) => e.state !== 'same'), [shown])
  const on = usable.reduce((n, e) => n + Number(picked.has(e.id)), 0)
  const toggle = (ids: string[], add: boolean): void => setPicked((p) => (add ? new Set([...p, ...ids]) : new Set([...p].filter((id) => !ids.includes(id)))))
  const restore = (): Promise<void> => run(async () => {
    const r = await api.backup.restoreEntries(path, [...picked])
    toast(restoredMessage(r), { label: tr('실행 취소'), run: () => void api.entries.remove(r.ids).then(() => toast(tr('되살린 기록을 휴지통으로 옮겼습니다.'))).catch(toastError) })
    onClose()
  })

  return (
    <Frame
      title={tr('기록 골라 되살리기')}
      onClose={onClose}
      width={920}
      height={620}
      flush
      footer={<>
        <span className={s.sum}>{picked.size ? tr('{n}개 고름', { n: num(picked.size) }) : tr('되살릴 기록을 고르세요')}</span>
        <Button disabled={busy} onClick={onBack}>{tr('백업 목록으로')}</Button>
        <Button variant="primary" disabled={busy || !picked.size} onClick={() => void restore()}>{tr('되살리기')}</Button>
      </>}
    >
      <div className={s.pickTop}>
        <p>{tr('{friendlyTime} 백업입니다. 지금 있는 기록은 바뀌지 않습니다. 휴지통에 있거나 지금과 다른 기록은 백업 때의 내용, 태그, 속성으로 사본을 만듭니다.', { friendlyTime: friendlyTime(backup.createdAt) })}</p>
        <div>
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tr('제목으로 찾기')} aria-label={tr('제목으로 찾기')} />
          <span>{tr('지금과 같은 기록도 보기')}</span>
          <Switch checked={showSame} onChange={setShowSame} label={tr('지금과 같은 기록도 보기')} />
        </div>
      </div>
      {busy && <div className={s.pickBusy}><ProgressBar progress={progress} label={tr('되살리는 중')} /></div>}
      <div className={s.pick}>
        {!list ? <div className={s.pickBusy}><ProgressBar progress={null} label={tr('백업을 읽는 중')} /></div>
          : !shown.length ? <EmptyState icon={FileSearch} title={find ? tr('찾는 제목이 없습니다') : list.length ? tr('지금 기록과 다른 것이 없습니다') : tr('백업에 기록이 없습니다')} />
          : (
            <div className={s.pickList}>
              <label className={s.pickAll}>
                <input ref={(el) => { if (el) el.indeterminate = on > 0 && on < usable.length }} type="checkbox" className={c.check} disabled={!usable.length || busy} checked={on > 0 && on === usable.length} onChange={() => toggle(usable.map((e) => e.id), on < usable.length)} />
                <span>{find ? tr('찾은 기록 {n}개', { n: num(shown.length) }) : tr('기록 {n}개', { n: num(shown.length) })}{usable.length < shown.length ? tr(' · 되살릴 수 있는 것 {n}개', { n: num(usable.length) }) : ''}</span>
              </label>
              <Rows list={shown} picked={picked} view={view?.id} disabled={busy} onPick={(e) => toggle([e.id], !picked.has(e.id))} onView={setView} />
            </div>
          )}
        <Preview path={path} entry={view} />
      </div>
    </Frame>
  )
}

function Rows({ list, picked, view, disabled, onPick, onView }: { list: BackupEntry[]; picked: ReadonlySet<string>; view: string | undefined; disabled: boolean; onPick: (e: BackupEntry) => void; onView: (e: BackupEntry) => void }): ReactElement {
  const box = useRef<HTMLDivElement>(null)
  const v = useVirtualizer({ count: list.length, getScrollElement: () => box.current, estimateSize: () => 48, overscan: 8 })
  return (
    <div className={s.rows} ref={box}>
      <div style={{ height: v.getTotalSize(), position: 'relative' }}>
        {v.getVirtualItems().map((r) => {
          const e = list[r.index]!
          return (
            <div key={e.id} className={s.pickRow} data-state={e.state} aria-current={e.id === view} style={{ height: r.size, transform: `translateY(${r.start}px)` }}>
              <input type="checkbox" className={c.check} aria-label={tr('{nameOf} 고르기', { nameOf: nameOf(e) })} disabled={disabled || e.state === 'same'} checked={picked.has(e.id)} onChange={() => onPick(e)} />
              <button type="button" title={tr('내용 보기')} onClick={() => onView(e)}>
                <span className="truncate">{nameOf(e)}</span>
                <small className="truncate">{friendlyDate(e.date)}{e.project && ` · ${e.project}`}{e.trashed && tr(' · 백업할 때 휴지통에 있었음')}</small>
              </button>
              <em title={stateText(e)}>{stateText(e, 2)}</em>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function Preview({ path, entry }: { path: string; entry: BackupEntry | null }): ReactElement {
  const [text, setText] = useState<string | null>(null)
  const id = entry?.id
  useEffect(() => {
    setText(null)
    if (!id) return
    let live = true
    api.backup.entryText(path, id).then((t) => { if (live) setText(t) }, (e: unknown) => { if (live) toastError(e) })
    return () => { live = false }
  }, [path, id])
  return (
    <section className={s.preview} aria-label={tr('내용 미리 보기')}>
      {!entry ? <p>{tr('제목을 누르면 백업에 든 내용을 볼 수 있습니다.')}</p> : (
        <>
          <h3>{nameOf(entry)}</h3>
          {text !== null && (text.trim() ? <pre className="selectable">{text}</pre> : <p>{tr('본문이 비어 있습니다.')}</p>)}
        </>
      )}
    </section>
  )
}
