/** 오른쪽 패널: 정보, 목차, 링크, 첨부, 버전 기록 */
import { ArrowUpRight, Bell, Copy, File, FileSpreadsheet, FileText, FolderOpen, History, Info, Link2, ListTree, Paperclip, Plus, Trash2, X, type LucideIcon } from 'lucide-react'
import { memo, useState, type ReactElement, type ReactNode } from 'react'
import { fileLinkMd } from '../../../../shared/file-link'
import type { Attachment, Entry, LinkItem } from '../../../../shared/types'
import { api } from '../../lib/api'
import { countWords, fileSize, friendlyDate, friendlyTime } from '../../lib/format'
import { useAttachments, useEntry, useLinks, useRelated, useReminders, useSnapshots } from '../../lib/queries'
import { slide } from '../../lib/motion'
import { canRun } from '../../lib/shortcuts'
import { useUi, type RightPanel as PanelId } from '../../lib/store'
import { toast, toastError } from '../../lib/toast'
import { Button, confirm, IconButton } from '../../ui'
import { attachFailed, attachPaths, flushEditors, insertMarkdown, useToc } from '../editor'
import { createEntry, flushAll, openEntry, titleOf, type OpenEvent } from './actions'
import { MarkIcon } from './route'
import { showPanel } from './state'
import s from './page.module.css'
import { type Msg, tr, trLater } from '../../../../shared/i18n'
import { trRich } from '../../lib/rich'
import { useLang } from '../../lib/lang'
import { copyWords, itemMenu, openItems } from '../views'
import { atTime, num } from '../../../../shared/i18n/dates'
import { Later } from '../../lib/later'

const versionDialog = { read: () => import('./VersionDialog').then((m) => m.VersionDialog) }
const run = (p: Promise<unknown>): void => void p.catch(toastError)
const TABS: readonly { id: PanelId; label: Msg; icon: LucideIcon }[] = [
  { id: 'info', label: trLater('정보'), icon: Info }, { id: 'toc', label: trLater('목차'), icon: ListTree }, { id: 'links', label: trLater('링크@@여럿'), icon: Link2 }, { id: 'files', label: trLater('첨부 파일'), icon: Paperclip }, { id: 'history', label: trLater('버전 기록'), icon: History }
]

const side = slide('20px 0')
export const RightPanel = memo(function RightPanel({ entryId, panel, overlay }: { entryId: string; panel: PanelId; overlay: boolean }): ReactElement {
  useLang()
  const { data: entry } = useEntry(entryId)
  return (
    <aside ref={side} className={s.panel} data-overlay={overlay} aria-label={tr('정보 패널')}>
      <div className={s.panelTabs}>
        {TABS.map((t) => panel === t.id
          ? <button key={t.id} type="button" className={s.panelTab} aria-pressed onClick={() => showPanel(t.id)}><t.icon size={16} />{tr(t.label)}</button>
          : <IconButton key={t.id} icon={t.icon} label={tr(t.label)} active={false} onClick={() => showPanel(t.id)} />)}
        <IconButton icon={X} label={tr('패널 닫기')} onClick={() => useUi.getState().set({ rightPanel: null })} />
      </div>
      <div className={s.panelBody} key={`${entryId}:${panel}`}>
        {entry && (panel === 'info' ? <InfoPanel entry={entry} /> : panel === 'toc' ? <TocPanel id={entry.id} /> : panel === 'links' ? <LinksPanel entry={entry} /> : panel === 'files' ? <FilesPanel entry={entry} /> : <HistoryPanel entry={entry} />)}
      </div>
    </aside>
  )
})
function Group({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }): ReactElement {
  return <section className={s.group}><h3>{title}{action}</h3>{children}</section>
}
const Failed = ({ retry }: { retry: () => void }): ReactElement => <div className={s.panelNote}>{trRich('불러오지 못했습니다. <button>다시 시도</button>', { button: (x) => <Button size="sm" variant="ghost" onClick={retry}>{x}</Button> })}</div>

function InfoPanel({ entry }: { entry: Entry }): ReactElement {
  const { data: reminders } = useReminders({ entryId: entry.id })
  const chars = entry.content.length
  const solid = entry.content.replace(/\s/g, '').length
  const minutes = Math.max(1, Math.round(solid / 500))
  const at = (iso: string): string => atTime(new Date(iso), { dateStyle: 'medium', timeStyle: 'short' })
  return (
    <>
      <Group title={tr('기록@@하나')}>
        <dl className={s.facts}>
          <dt>{tr('만든 날')}</dt><dd>{at(entry.createdAt)}</dd>
          <dt>{tr('수정한 날')}</dt><dd>{at(entry.updatedAt)}</dd>
          <dt>{tr('글자 수')}</dt><dd>{tr('{solid}자 (공백 포함 {chars}자)', { solid: num(solid), chars: num(chars) })}</dd>
          <dt>{tr('단어 수')}</dt><dd>{tr('{wordCount}개', { wordCount: num(entry.wordCount) })}</dd>
          {entry.wordGoal && <><dt>{tr('목표')}</dt><dd>{tr('{wordGoal}단어 ({n}%)', { wordGoal: num(entry.wordGoal), n: Math.round((entry.wordCount / entry.wordGoal) * 100) })}</dd></>}
          <dt>{tr('읽는 시간')}</dt><dd>{tr('약 {minutes}분', { minutes })}</dd>
          {entry.taskTotal > 0 && <><dt>{tr('할 일')}</dt><dd>{tr('{taskTotal}개 중 {taskDone}개 완료', { taskTotal: entry.taskTotal, taskDone: entry.taskDone })}</dd></>}
        </dl>
      </Group>
      <Group title={tr('알림')} action={canRun('reminders') && <IconButton size="sm" icon={Plus} label={tr('알림 추가')} onClick={() => useUi.getState().showDialog('reminders', entry.id)} />}>
        {reminders?.length ? reminders.map((r) => (
          <button key={r.id} type="button" className={s.link} onClick={() => useUi.getState().showDialog('reminders', entry.id)}>
            <strong><Bell size={14} /><span className="truncate">{r.title}</span></strong><small>{at(r.remindAt)}</small>
          </button>
        )) : <p className={s.panelNote}>{tr('이 기록에 연결한 알림이 없습니다.')}</p>}
      </Group>
    </>
  )
}

function TocPanel({ id }: { id: string }): ReactElement {
  const { items, activeId, jump } = useToc(id)
  if (!items.length) return <p className={s.panelNote}>{tr('제목(#, ##)을 쓰면 여기에 목차가 생깁니다.')}</p>
  const top = Math.min(...items.map((i) => i.level))
  return (
    <nav className={s.toc} aria-label={tr('목차')}>
      {items.map((i) => <button key={i.id} type="button" aria-current={i.id === activeId} style={{ '--lv': i.level - top } as React.CSSProperties} onClick={() => jump(i.id)}>{i.text || tr('제목 없음')}</button>)}
    </nav>
  )
}

/** mention: 연 기록에서 이 제목을 적은 줄로 간다 */
function LinkRow({ item, note, mention }: { item: Pick<LinkItem, 'entryId' | 'title' | 'icon'> & Partial<LinkItem>; note?: string; mention?: string }): ReactElement {
  const spot = mention?.trim() ? { kind: 'mention', title: mention } as const : undefined
  const open = (e: OpenEvent): void => openEntry(item.entryId, e, spot)
  return (
    <button type="button" className={s.link} {...itemMenu(() => openItems(item.entryId, spot))} onClick={open} onAuxClick={(e) => { if (e.button === 1) open(e) }}>
      <strong><MarkIcon mark={{ icon: FileText, emoji: item.icon }} size={14} /><span className="truncate">{titleOf(item.title)}</span></strong>
      {(note || item.context) && <small>{note ?? item.context}</small>}
    </button>
  )
}
function LinksPanel({ entry }: { entry: Entry }): ReactElement {
  const { data, isError, refetch } = useLinks(entry.id)
  const { data: related } = useRelated(entry.id)
  if (isError) return <Failed retry={() => void refetch()} />
  if (!data) return <div />
  const nothing = !data.backlinks.length && !data.outgoing.length && !data.unresolved.length && !data.unlinkedMentions.length && !related?.length
  if (nothing) return <p className={s.panelNote}>{tr('연결된 기록이 없습니다. 본문에 [[제목]]을 쓰면 기록끼리 이어집니다.')}</p>
  return (
    <>
      {data.backlinks.length > 0 && <Group title={tr('이 기록을 가리키는 기록 {n}', { n: data.backlinks.length })}><div className={s.links}>{data.backlinks.map((l) => <LinkRow key={l.entryId} item={l} mention={entry.title} />)}</div></Group>}
      {(data.outgoing.length > 0 || data.unresolved.length > 0) && (
        <Group title={tr('이 기록이 가리키는 기록')}>
          <div className={s.links}>
            {data.outgoing.map((l) => <LinkRow key={l.entryId} item={{ ...l, context: undefined }} note={friendlyDate(l.entryDate)} />)}
            {data.unresolved.map((t) => (
              <button key={t} type="button" className={s.link} onClick={() => run(createEntry({ title: t.split('#')[0]!.trim(), projectId: entry.projectId }))}>
                <strong><Plus size={14} /><span className="truncate">{t}</span></strong><small>{tr('아직 없는 기록입니다. 눌러서 만들기')}</small>
              </button>
            ))}
          </div>
        </Group>
      )}
      {data.unlinkedMentions.length > 0 && <Group title={tr('제목이 언급된 기록')}><div className={s.links}>{data.unlinkedMentions.map((l) => <LinkRow key={l.entryId} item={l} mention={entry.title} />)}</div></Group>}
      {!!related?.length && <Group title={tr('비슷한 기록')}><div className={s.links}>{related.map((r) => <LinkRow key={r.entryId} item={r} note={tr('{n}% 비슷함', { n: Math.round(r.score * 100) })} />)}</div></Group>}
    </>
  )
}

function FilesPanel({ entry }: { entry: Entry }): ReactElement {
  const { data: files, isError, refetch } = useAttachments(entry.id)
  const [over, setOver] = useState(false)
  const locked = entry.isLocked || !!entry.deletedAt
  const add = async (paths: string[]): Promise<void> => {
    if (!paths.length) return
    const { got, failed } = await attachPaths(entry.id, paths)
    if (got.length) toast(tr('파일 {n}개를 첨부했습니다.', { n: got.length }))
    attachFailed(failed, (places) => insertMarkdown(entry.id, places.map(fileLinkMd).join('  \n')))
  }
  const open = async (a: Attachment): Promise<void> => {
    if (!(await api.attachments.open(a.id))) throw new Error(tr('‘{fileName}’ 파일을 열 수 없습니다. 파일이 옮겨졌거나 삭제되었는지 확인하세요.', { fileName: a.fileName }))
  }
  const remove = async (a: Attachment): Promise<void> => {
    await flushEditors()
    const [e, shared] = await Promise.all([api.entries.get(entry.id), api.attachments.shared(a.id)])
    const message = shared
      ? tr('다른 기록도 이 파일을 쓰고 있어, 파일은 남기고 이 기록의 첨부 목록에서만 뺍니다.')
      : e?.content.includes(a.fileName) ? tr('본문에 넣은 이 파일도 더 이상 보이지 않습니다. 파일은 휴지통에 30일 동안 남습니다.') : tr('파일은 휴지통에 30일 동안 남습니다.')
    if (!(await confirm({ title: shared ? tr('‘{fileName}’ 파일을 목록에서 뺄까요?', { fileName: a.fileName }) : tr('‘{fileName}’ 파일을 삭제할까요?', { fileName: a.fileName }), message, confirmLabel: shared ? tr('목록에서 빼기') : tr('파일 삭제'), danger: true }))) return
    const undo = await api.attachments.remove(a.id)
    if (undo) toast(undo.stored ? tr('‘{fileName}’ 파일을 휴지통으로 옮겼습니다.', { fileName: a.fileName }) : tr('‘{fileName}’ 파일을 목록에서 뺐습니다.', { fileName: a.fileName }), { label: tr('실행 취소'), run: () => run(api.attachments.undoRemove(undo)) })
  }
  if (isError) return <Failed retry={() => void refetch()} />
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: 끌어 놓기 영역. 키보드로는 '파일 추가' 버튼을 쓴다
    <div
      className={s.drop}
      data-over={over}
      onDragOver={(e) => { if (!locked && e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true) } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false) }}
      onDrop={(e) => {
        setOver(false)
        if (locked || !e.dataTransfer.files.length) return
        e.preventDefault()
        run(add([...e.dataTransfer.files].map((f) => api.pathForFile(f)).filter(Boolean)))
      }}
    >
      {files?.map((a) => (
        <div
          key={a.id} className={s.file}
          {...itemMenu(() => [
            { label: tr('열기'), icon: ArrowUpRight, onSelect: () => run(open(a)) },
            { label: tr('폴더에서 보기'), icon: FolderOpen, onSelect: () => run(api.attachments.reveal(a.id)) },
            { label: tr('이름 복사'), icon: Copy, onSelect: () => void copyWords(a.fileName) },
            ...(locked ? [] : [{ separator: true } as const, { label: tr('파일 삭제'), icon: Trash2, danger: true, onSelect: () => run(remove(a)) }])
          ])}
        >
          <button type="button" className={s.fileMain} title={tr('{fileName} 열기', { fileName: a.fileName })} onClick={() => run(open(a))}>
            <span className={s.thumb}>{a.isImage && a.url ? <img src={a.url} alt="" loading="lazy" /> : <FileIcon a={a} />}</span>
            <span><span className="truncate">{a.fileName}</span><small>{a.url ? fileSize(a.fileSize) : tr('파일을 찾을 수 없음')}</small></span>
          </button>
          <IconButton size="sm" icon={FolderOpen} label={tr('폴더에서 보기')} onClick={() => run(api.attachments.reveal(a.id))} />
          {!locked && <IconButton size="sm" icon={Trash2} label={tr('파일 삭제')} onClick={() => run(remove(a))} />}
        </div>
      ))}
      {files?.length === 0 && <p className={s.panelNote}>{locked ? tr('첨부 파일이 없습니다.') : tr('첨부 파일이 없습니다. 파일을 여기로 끌어 놓으세요.')}</p>}
      {!locked && <Button size="sm" icon={Plus} onClick={() => run(api.app.pickFile({ title: tr('첨부할 파일 선택'), multiple: true }).then(add))}>{tr('파일 추가')}</Button>}
    </div>
  )
}
function FileIcon({ a }: { a: Attachment }): ReactElement {
  if (/\.(xlsx?|csv|tsv)$/i.test(a.fileName)) return <FileSpreadsheet size={16} />
  return /\.(pdf|docx?|hwpx?|txt|md)$/i.test(a.fileName) ? <FileText size={16} /> : <File size={16} />
}

// ── 버전 기록 ──
function HistoryPanel({ entry }: { entry: Entry }): ReactElement {
  const { data, isError, refetch } = useSnapshots(entry.id)
  const [open, setOpen] = useState<string | null>(null)
  if (isError) return <Failed retry={() => void refetch()} />
  const saveNow = async (): Promise<void> => {
    await flushAll()
    const had = data?.[0]?.id
    const v = await api.snapshots.create(entry.id)
    toast(v.id === had ? tr('마지막 버전과 내용이 같아 새로 남기지 않았습니다.') : tr('지금 내용을 버전으로 남겼습니다.'))
  }
  const at = data?.findIndex((v) => v.id === open) ?? -1
  return (
    <Group title={tr('버전')} action={!entry.deletedAt && <IconButton size="sm" icon={Plus} label={tr('지금 버전 남기기')} onClick={() => run(saveNow())} />}>
      <div className={s.links}>
        {data?.map((v) => (
          <button key={v.id} type="button" className={s.link} onClick={() => setOpen(v.id)}>
            <strong>{friendlyTime(v.createdAt)}</strong><small>{tr('{countWords}단어 ·', { countWords: num(countWords(v.content)) })}{' '}{v.content === entry.content ? tr('지금 내용과 같음') : v.content.replace(/\s+/g, ' ').slice(0, 60) || tr('빈 내용')}</small>
          </button>
        ))}
      </div>
      {data?.length === 0 && <p className={s.panelNote}>{tr('아직 남긴 버전이 없습니다. 기록을 고치면 이전 내용이 여기에 쌓입니다.')}</p>}
      {data && at >= 0 && <Later of={versionDialog} props={{ entry, version: data[at]!, previous: data[at + 1], onClose: () => setOpen(null) }} />}
    </Group>
  )
}
