/** 버전 기록: 지금 내용과 비교하고 되돌린다 */
import { diffLines } from 'diff'
import { History } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactElement } from 'react'
import { api } from '../../lib/api'
import { friendlyTime } from '../../lib/format'
import { useEntry, useSnapshots } from '../../lib/queries'
import { toast, toastError } from '../../lib/toast'
import { Button, EmptyState } from '../../ui'
import { flushEditors, MarkdownView } from '../editor'
import { Frame, Segmented, useBusy, type Close } from './parts'
import s from './settings.module.css'
import { tr } from '../../../../shared/i18n'
import { num } from '../../../../shared/i18n/dates'

interface DiffLine { t: '+' | '-' | ' ' | '…'; text: string }
const CONTEXT = 3
/** 바뀐 줄과 그 앞뒤 세 줄만 남긴다 */
export function changedLines(from: string, to: string): DiffLine[] {
  const norm = (v: string): string => v.replace(/\r\n/g, '\n')
  const parts = diffLines(norm(from), norm(to))
  if (!parts.some((p) => p.added || p.removed)) return []
  return parts.flatMap((p, i): DiffLine[] => {
    const lines = p.value.replace(/\n$/, '').split('\n')
    if (p.added || p.removed) return lines.map((text) => ({ t: p.added ? '+' : '-', text }))
    const head = i ? CONTEXT : 0
    const tail = i < parts.length - 1 ? CONTEXT : 0
    if (lines.length <= head + tail + 1) return lines.map((text) => ({ t: ' ', text }))
    return [...lines.slice(0, head).map((text): DiffLine => ({ t: ' ', text })), { t: '…', text: tr('같은 내용 {n}줄', { n: lines.length - head - tail }) }, ...(tail ? lines.slice(-tail) : []).map((text): DiffLine => ({ t: ' ', text }))]
  })
}

export function SnapshotsDialog({ onClose, entryId }: Close & { entryId: string }): ReactElement {
  const entry = useEntry(entryId).data
  const { data: list } = useSnapshots(entryId)
  const [id, setId] = useState<string | null>(null)
  const [mode, setMode] = useState<'diff' | 'view'>('diff')
  const [busy, run] = useBusy()
  useEffect(() => void flushEditors().catch(toastError), [])
  const cur = list?.find((x) => x.id === id) ?? list?.[0]
  const lines = useMemo(() => (cur && entry && mode === 'diff' ? changedLines(cur.content, entry.content) : []), [cur, entry, mode])
  const save = (): Promise<void> =>
    run(async () => {
      await flushEditors()
      setId((await api.snapshots.create(entryId)).id)
      toast(tr('지금 내용을 버전으로 남겼습니다.'))
    })
  const restore = (): Promise<void> =>
    run(async () => {
      await flushEditors()
      await api.snapshots.restore(cur!.id)
      toast(tr('되돌렸습니다. 되돌리기 전 내용도 버전 기록에 남아 있습니다.'))
      onClose()
    })
  return (
    <Frame title={entry ? tr('버전 기록 — {title}', { title: entry.title || tr('제목 없음') }) : tr('버전 기록')} onClose={onClose} width={900} height={640} flush actions={<Button size="sm" disabled={busy || !entry} onClick={() => void save()}>{tr('지금 버전 남기기')}</Button>}>
      {list && !list.length ? <div style={{ flex: 1, display: 'grid', placeItems: 'center' }}><EmptyState icon={History} title={tr('남은 버전이 없습니다')}><span className={s.muted}>{tr('기록을 고치면 이전 내용이 자동으로 남습니다.')}</span></EmptyState></div> : (
        <div className={s.split}>
          <div className={s.list}>{list?.map((x) => <button key={x.id} type="button" className={s.item} aria-current={x.id === cur?.id} onClick={() => setId(x.id)}><span>{friendlyTime(x.createdAt)}</span><small className="truncate">{tr('{n}자', { n: num(x.content.length) })}</small></button>)}</div>
          {cur && entry && (
            <div className={s.detail}>
              <div className={s.inline} style={{ padding: '12px 20px 0' }}><Segmented label={tr('보기')} value={mode} options={[{ value: 'diff', label: tr('지금과 비교') }, { value: 'view', label: tr('이 버전 보기') }]} onChange={setMode} /></div>
              <div className={s.scroll}>
                {mode === 'view' ? <MarkdownView markdown={cur.content} entryId={entryId} /> : lines.length ? (
                  <>
                    <p className={s.muted} style={{ paddingBottom: 8 }}>{tr('이 버전 뒤에 추가한 줄은 초록색, 지운 줄은 빨간색입니다.')}</p>
                    <div className={s.diff}>{lines.map((l, i) => <div key={i} data-t={l.t}>{l.text}</div>)}</div>
                  </>
                ) : <p className={s.muted}>{tr('지금 내용과 같습니다.')}</p>}
              </div>
              <div className={s.bar}><span className={s.grow} /><Button variant="primary" disabled={busy || entry.isLocked} onClick={() => void restore()}>{tr('이 버전으로 되돌리기')}</Button></div>
            </div>
          )}
        </div>
      )}
    </Frame>
  )
}
