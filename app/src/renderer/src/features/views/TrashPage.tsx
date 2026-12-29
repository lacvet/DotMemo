import { useVirtualizer } from '@tanstack/react-virtual'
import { RotateCcw, SearchX, Trash2 } from 'lucide-react'
import { useMemo, useRef, useState, type CSSProperties, type ReactElement } from 'react'
import { showTitle } from '../../../../shared/day-title'
import { api, type EntrySummary } from '../../lib/api'
import { cx, fold, friendlyTime } from '../../lib/format'
import { useEntries, useEntry, useProjectMap, useSettings } from '../../lib/queries'
import { toast, toastError } from '../../lib/toast'
import { Button, confirm, Dialog, Dot, EmptyState, Segmented } from '../../ui'
import { MarkdownView } from '../editor'
import { itemMenu, trashItems } from './item-menu'
import { countLabel } from './actions'
import { trashDaysLeft } from './model/dates'
import { EntryTitle, Loaded, Page, PageHead, previewOf, SearchBox } from './parts'
import p from './parts.module.css'
import s from './rows.module.css'
import { purgeFiles, TrashFiles, useTrashFiles } from './TrashFiles'
import { tr } from '../../../../shared/i18n'

async function restore(e: EntrySummary): Promise<void> {
  try {
    const ids = await api.entries.restore([e.id])
    toast(ids.length > 1 ? tr('{countLabel}과 함께 지운 하위 기록 {n}개를 복원했습니다.', { countLabel: countLabel([e]), n: ids.length - 1 }) : tr('{countLabel}을 복원했습니다.', { countLabel: countLabel([e]) }), { label: tr('실행 취소'), run: () => void api.entries.remove(ids).catch(toastError) })
  } catch (x) {
    toastError(x)
  }
}
async function purge(e: EntrySummary): Promise<boolean> {
  if (!(await confirm({ title: tr('{countLabel}을 영구 삭제할까요?', { countLabel: countLabel([e]) }), message: tr('본문과 첨부 파일이 지워지며 되돌릴 수 없습니다.'), confirmLabel: tr('영구 삭제'), danger: true }))) return false
  await api.entries.purge([e.id]).catch(toastError)
  return true
}
async function empty(n: number): Promise<void> {
  if (!(await confirm({ title: tr('기록 {n}개를 모두 영구 삭제할까요?', { n }), message: tr('본문과 첨부 파일이 지워지며 되돌릴 수 없습니다.'), confirmLabel: tr('휴지통 비우기'), danger: true }))) return
  await api.entries.emptyTrash().then((k) => toast(tr('기록 {k}개를 영구 삭제했습니다.', { k })), toastError)
}

function Preview({ entry, onClose }: { entry: EntrySummary; onClose: () => void }): ReactElement {
  const q = useEntry(entry.id)
  return (
    <Dialog title={showTitle(entry.title)} width={720} onClose={onClose} footer={<><Button variant="ghost" onClick={() => void purge(entry).then((ok) => { if (ok) onClose() })}>{tr('영구 삭제')}</Button><Button variant="primary" icon={RotateCcw} onClick={() => { void restore(entry); onClose() }}>{tr('복원')}</Button></>}>
      <Loaded q={q} failed={tr('본문을 불러오지 못했습니다')}>{(e) => (e?.content.trim() ? <MarkdownView markdown={e.content} entryId={e.id} /> : <p className={s.none}>{tr('본문이 비어 있습니다.')}</p>)}</Loaded>
    </Dialog>
  )
}
function List({ list, days }: { list: EntrySummary[]; days: number }): ReactElement {
  const projects = useProjectMap()
  const box = useRef<HTMLDivElement>(null)
  const [view, setView] = useState<EntrySummary | null>(null)
  const v = useVirtualizer({ count: list.length, getScrollElement: () => box.current, estimateSize: () => 56, overscan: 10, paddingEnd: 48 })
  return (
    <div className={`${p.scroll} edge`} ref={box}>
      <div style={{ height: v.getTotalSize(), position: 'relative' }}>
        {v.getVirtualItems().map((r) => {
          const e = list[r.index]!
          const project = projects.get(e.projectId ?? '')
          const text = previewOf(e)
          const left = e.deletedAt ? trashDaysLeft(e.deletedAt, days) : null
          return (
            <div key={e.id} style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: r.size, transform: `translateY(${r.start}px)`, padding: '0 8px' }}>
              <div className={cx(s.row, s.trash)} data-trash-id={e.id} {...itemMenu(() => trashItems(() => setView(e), () => void restore(e), () => void purge(e)))} style={{ '--tint': project?.color } as CSSProperties}>
                <button type="button" className={s.gone} title={tr('내용 보기')} onClick={() => setView(e)}>
                  <EntryTitle entry={e} />
                  <small className="truncate">{text || tr('적은 내용이 없습니다')}</small>
                </button>
                <span className={s.end} style={{ maxWidth: '70%' }}>
                  <span className={s.acts}>
                    <Button size="sm" icon={RotateCcw} onClick={() => void restore(e)}>{tr('복원')}</Button>
                    <Button size="sm" variant="ghost" onClick={() => void purge(e)}>{tr('영구 삭제')}</Button>
                  </span>
                  {project && <span className={s.proj}><Dot color={project.color} /><span className="truncate">{project.name}</span></span>}
                  <span className="truncate">{e.deletedAt && tr('{friendlyTime} 삭제', { friendlyTime: friendlyTime(e.deletedAt) })}</span>
                  {left !== null && <span className={left <= 3 ? s.late : undefined} style={{ minWidth: 64, textAlign: 'right', whiteSpace: 'nowrap' }}>{left ? tr('{left}일 남음', { left }) : tr('곧 삭제')}</span>}
                </span>
              </div>
            </div>
          )
        })}
      </div>
      {view && <Preview entry={view} onClose={() => setView(null)} />}
    </div>
  )
}
export function TrashPage(): ReactElement {
  const q = useEntries({ deleted: true })
  const files = useTrashFiles()
  const [tab, setTab] = useState<'entries' | 'files'>()
  const [text, setText] = useState('')
  const found = useMemo(() => {
    const needle = fold(text.trim())
    return needle ? (q.data ?? []).filter((e) => fold(`${e.title}\n${e.preview}`).includes(needle)) : (q.data ?? [])
  }, [q.data, text])
  const days = Number(useSettings()['v5_trash_days'])
  const n = q.data?.length ?? 0
  const k = files?.length ?? 0
  // 지운 첨부가 없으면 나누지 않는다. 고르지 않았으면 비어 있지 않은 쪽을 보인다
  const onFiles = k > 0 && (tab ? tab === 'files' : q.data?.length === 0)
  const note = onFiles ? tr('지우고 30일이 지나면 자동으로 지워집니다') : n && days > 0 ? tr('삭제하고 {days}일이 지나면 자동으로 지워집니다', { days }) : ''
  return (
    <Page label={tr('휴지통')}>
      <PageHead icon={Trash2} title={tr('휴지통')} meta={[(onFiles ? k : n) && tr('{x}개', { x: onFiles ? k : n }), note].filter(Boolean).join(' · ') || undefined}>
        {k > 0 && <Segmented label={tr('휴지통 종류')} value={onFiles ? 'files' : 'entries'} options={[{ value: 'entries', label: tr('기록 {n}', { n }) }, { value: 'files', label: tr('첨부 파일 {k}', { k }) }]} onChange={setTab} />}
        {!onFiles && n > 0 && <SearchBox value={text} onChange={setText} label={tr('지운 기록 찾기')} />}
        {/* 찾은 것만 지우는 것으로 읽힐 수 있어, 찾는 동안에는 두지 않는다 */}
        {(onFiles || (n > 0 && !text.trim())) && <Button size="sm" onClick={() => void (onFiles ? purgeFiles(files!) : empty(n)).catch(toastError)}>{tr('비우기')}</Button>}
      </PageHead>
      {onFiles ? <TrashFiles files={files!} /> : <Loaded q={q} failed={tr('휴지통을 불러오지 못했습니다')}>{(list) => (list.length ? found.length ? <List list={found} days={days} /> : <EmptyState icon={SearchX} title={tr('맞는 기록이 없습니다')} /> : <EmptyState icon={Trash2} title={k ? tr('지운 기록이 없습니다') : tr('휴지통이 비어 있습니다')} />)}</Loaded>}
    </Page>
  )
}
