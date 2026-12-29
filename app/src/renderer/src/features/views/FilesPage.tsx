import { useQuery } from '@tanstack/react-query'
import { useVirtualizer } from '@tanstack/react-virtual'
import { ArrowLeft, ArrowRight, ArrowUpRight, Copy, Eye, FileArchive, File as FileIcon, FileText, Film, FolderOpen, Image, LayoutGrid, List as ListIcon, Music, Paperclip, SearchX, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactElement } from 'react'
import { showTitle } from '../../../../shared/day-title'
import { api, type Attachment } from '../../lib/api'
import { fileSize, friendlyTime } from '../../lib/format'
import { useEntries, useProjectMap, useSettings } from '../../lib/queries'
import { useUi } from '../../lib/store'
import { toastError } from '../../lib/toast'
import { Button, Dialog, Dot, EmptyState, IconButton, type MenuItem } from '../../ui'
import { copyWords, itemMenu, openItems } from './item-menu'
import f from './FilesPage.module.css'
import { extOf, KIND_LABEL, kindOf, toneOf, type Kind } from './model/files'
import { Loaded, Page, PageHead, SearchBox } from './parts'
import p from './parts.module.css'
import s from './rows.module.css'
import { tr } from '../../../../shared/i18n'
import { trRich } from '../../lib/rich'
import { num } from '../../../../shared/i18n/dates'

const isText = (a: Attachment): boolean => a.mimeType.startsWith('text/') || /\.(md|txt|csv|json|log)$/i.test(a.fileName)
function iconOf(a: Attachment): LucideIcon {
  const k = kindOf(a)
  if (k === 'image') return Image
  if (k === 'pdf' || k === 'doc') return FileText
  if (k === 'media') return a.mimeType.startsWith('audio/') ? Music : Film
  return /\.(zip|7z|rar|gz|tar)$/i.test(a.fileName) ? FileArchive : FileIcon
}
const fileItems = (a: Attachment, look: () => void): MenuItem[] => [
  { label: tr('미리보기'), icon: Eye, onSelect: look },
  { label: tr('열기'), icon: ArrowUpRight, onSelect: () => openFile(a) },
  { label: tr('폴더에서 보기'), icon: FolderOpen, onSelect: () => void api.attachments.reveal(a.id).catch(toastError) },
  { label: tr('이름 복사'), icon: Copy, onSelect: () => void copyWords(a.fileName) },
  { separator: true },
  ...openItems(a.entryId)
]
const openFile = (a: Attachment): void => void api.attachments.open(a.id).then((ok) => { if (!ok) toastError(new Error(tr('‘{fileName}’ 파일을 열 수 없습니다. 파일이 남아 있는지 확인하세요.', { fileName: a.fileName }))) }, toastError)

function TextView({ id }: { id: string }): ReactElement {
  const q = useQuery({ queryKey: ['attachments', 'text', id], queryFn: () => api.attachments.text(id) })
  return (
    <Loaded q={q} failed={tr('파일을 불러오지 못했습니다')}>
      {(t) => <pre>{t?.text}{t?.more && <em>{' '}{tr('여기까지 앞부분입니다. 모두 보려면 ‘열기’를 누르세요.')}</em>}</pre>}
    </Loaded>
  )
}
/** ←와 →로 창을 닫지 않고 앞뒤 파일로 넘긴다 */
function Preview({ list, at, titleOf, go: step, onClose, backTo }: {
  list: readonly Attachment[]; at: number; titleOf: (a: Attachment) => string
  go: (i: number) => void; onClose: () => void; backTo: (id: string) => HTMLElement | null | undefined
}): ReactElement {
  const a = list[at]!
  const title = titleOf(a)
  const k = kindOf(a)
  const live = useRef({ at, list, step })
  live.current = { at, list, step }
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const { at, list, step } = live.current
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
      // 영상과 소리에서는 화살표가 앞뒤로 감는다
      if (!d || !list[at + d] || (e.target as Element).closest('video, audio')) return
      e.preventDefault()
      step(at + d)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const go = (): void => { onClose(); useUi.getState().openEntry(a.entryId) }
  return (
    <Dialog title={a.fileName} width={880} onClose={onClose} backTo={() => backTo(a.id)} footer={
      <>
        <span className={f.steps}>
          <IconButton icon={ArrowLeft} label={tr('이전 파일')} disabled={!at} onClick={() => step(at - 1)} />
          <span>{at + 1} / {num(list.length)}</span>
          <IconButton icon={ArrowRight} label={tr('다음 파일')} disabled={at === list.length - 1} onClick={() => step(at + 1)} />
          <span>{title} · {fileSize(a.fileSize)}</span>
        </span>
        <Button variant="ghost" icon={FolderOpen} onClick={() => void api.attachments.reveal(a.id).catch(toastError)}>{tr('폴더에서 보기')}</Button>
        <Button icon={ArrowUpRight} onClick={go} title={title}>{tr('기록으로 이동')}</Button>
        <Button variant="primary" onClick={() => openFile(a)}>{tr('열기')}</Button>
      </>
    }>
      <div className={f.view} key={a.id}>
        {!a.url ? <EmptyState icon={FileIcon} title={tr('파일을 찾을 수 없습니다')}><p className={p.small}>{tr('데이터 폴더의 attachments에서 파일이 옮겨졌거나 지워졌습니다.')}</p></EmptyState>
          : k === 'image' ? <img src={a.url} alt={a.fileName} />
            : k === 'pdf' ? <iframe src={a.url} title={a.fileName} />
              : a.mimeType.startsWith('video/') ? <video src={a.url} controls><track kind="captions" /></video>
                : a.mimeType.startsWith('audio/') ? <audio src={a.url} controls><track kind="captions" /></audio>
                  : isText(a) ? <TextView id={a.id} /> : <EmptyState icon={iconOf(a)} title={tr('여기서는 미리 볼 수 없는 형식입니다')}><p className={p.small}>{tr('‘열기’를 누르면 기본 앱에서 열립니다.')}</p></EmptyState>}
      </div>
    </Dialog>
  )
}

const GAP = 16
const CARD = 188
function Files({ list, grid, titles }: { list: Attachment[]; grid: boolean; titles: ReadonlyMap<string, { title: string; projectId: string | null }> }): ReactElement {
  const box = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(1000)
  const projects = useProjectMap()
  const [view, setView] = useState<string | null>(null)
  // 지우거나 거른 뒤에도 보던 파일을 따라간다
  const at = view === null ? -1 : list.findIndex((a) => a.id === view)
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setWidth(e!.contentRect.width))
    ro.observe(inner.current!)
    return () => ro.disconnect()
  }, [])
  const cols = grid ? Math.max(1, Math.floor((width + GAP) / (180 + GAP))) : 1
  const size = grid ? CARD + GAP : 40
  const v = useVirtualizer({ count: Math.ceil(list.length / cols), getScrollElement: () => box.current, estimateSize: () => size, overscan: 4, paddingStart: 8, paddingEnd: 48 })
  // biome-ignore lint/correctness/useExhaustiveDependencies: 카드 크기가 바뀌면 높이를 다시 잰다
  useEffect(() => v.measure(), [size, cols, v])
  const titleOf = (a: Attachment): string => showTitle(titles.get(a.entryId)?.title ?? '')
  const projectOf = (a: Attachment): string => titles.get(a.entryId)?.projectId ?? ''
  const go = (a: Attachment): void => useUi.getState().openEntry(a.entryId)
  return (
    <div className={`${p.scroll} edge`} ref={box}>
      <div ref={inner} style={{ height: v.getTotalSize(), position: 'relative' }}>
        {v.getVirtualItems().map((r) => {
          const row = list.slice(r.index * cols, r.index * cols + cols)
          if (!grid) {
            const a = row[0]!
            const Icon = iconOf(a)
            return (
              <div key={a.id} className={f.grid} {...itemMenu(() => fileItems(a, () => setView(a.id)))} style={{ height: size, transform: `translateY(${r.start}px)`, padding: '0 8px' }}>
                <div className={s.row}>
                  {a.isImage && a.url ? <img className={f.mini} src={a.url} alt="" loading="lazy" /> : <span className={f.mini} style={{ '--c': toneOf(a) } as CSSProperties}><Icon size={15} /></span>}
                  <button type="button" data-file={a.id} className={s.link} onClick={() => setView(a.id)}><span className="truncate">{a.fileName}</span></button>
                  <span className={s.end} style={{ maxWidth: '60%' }}><button type="button" className={`${s.source} truncate`} title={tr('기록 열기')} onClick={() => go(a)}>{titleOf(a)}</button><span style={{ minWidth: 56, textAlign: 'right', whiteSpace: 'nowrap' }}>{fileSize(a.fileSize)}</span><span className="truncate" style={{ minWidth: 88, textAlign: 'right' }}>{friendlyTime(a.createdAt)}</span></span>
                </div>
              </div>
            )
          }
          return (
            <div key={r.key} className={f.grid} style={{ height: CARD, transform: `translateY(${r.start}px)`, gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
              {row.map((a) => {
                const Icon = iconOf(a)
                return (
                  <div key={a.id} className={f.card} {...itemMenu(() => fileItems(a, () => setView(a.id)))}>
                    <button type="button" data-file={a.id} className={f.thumb} aria-label={tr('{fileName} 미리보기', { fileName: a.fileName })} onClick={() => setView(a.id)}>{a.isImage && a.url ? <img src={a.url} alt="" loading="lazy" decoding="async" /> : <span className={f.type} style={{ '--c': toneOf(a) } as CSSProperties}><Icon size={32} strokeWidth={1.25} /><b>{extOf(a.fileName)}</b></span>}</button>
                    <div className={f.info}>
                      <strong className="truncate" title={a.fileName}>{a.fileName}</strong>
                      <span className={f.sub}>{projects.has(projectOf(a)) && <Dot color={projects.get(projectOf(a))!.color} />}<button type="button" className="truncate" title={tr('기록 열기')} onClick={() => go(a)}>{titleOf(a)}</button><span>{fileSize(a.fileSize)}</span></span>
                    </div>
                  </div>
                )
              })}
            </div>
          )
        })}
      </div>
      {at >= 0 && (
        <Preview
          list={list} at={at} titleOf={titleOf} onClose={() => setView(null)}
          go={(i) => { setView(list[i]!.id); v.scrollToIndex(Math.floor(i / cols)) }}
          backTo={(id) => box.current?.querySelector<HTMLElement>(`[data-file="${CSS.escape(id)}"]`)}
        />
      )}
    </div>
  )
}

export function FilesPage(): ReactElement {
  const q = useQuery({ queryKey: ['attachments', 'all'], queryFn: () => api.attachments.listAll() })
  const entries = useEntries({ archived: 'include' }, !!q.data?.length).data
  const settings = useSettings()
  const [layout, setLayout] = useState<string | null>(null)
  const grid = (layout ?? settings['v5_files_layout'] ?? 'grid') !== 'list'
  const [kind, setKind] = useState<Kind | null>(null)
  const [text, setText] = useState('')
  const titles = useMemo(() => new Map((entries ?? []).map((e) => [e.id, { title: e.title, projectId: e.projectId }])), [entries])
  const counts = useMemo(() => {
    const m = new Map<Kind, number>()
    for (const a of q.data ?? []) m.set(kindOf(a), (m.get(kindOf(a)) ?? 0) + 1)
    return m
  }, [q.data])
  const list = useMemo(() => {
    const needle = text.trim().normalize('NFC').toLowerCase()
    return (q.data ?? []).filter((a) => (!kind || kindOf(a) === kind) && (!needle || `${a.fileName}\n${titles.get(a.entryId)?.title ?? ''}`.normalize('NFC').toLowerCase().includes(needle)))
  }, [q.data, kind, text, titles])
  const pick = (v: 'grid' | 'list'): void => { setLayout(v); void api.settings.set('v5_files_layout', v).catch(toastError) }
  const total = (q.data ?? []).reduce((n, a) => n + a.fileSize, 0)
  return (
    <Page label={tr('파일@@여럿')}>
      <PageHead icon={Paperclip} title={tr('파일@@여럿')} meta={q.data?.length ? tr('{n}개 · {fileSize}', { n: num(q.data.length), fileSize: fileSize(total) }) : undefined}>
        {!!q.data?.length && (
          <>
            <SearchBox value={text} onChange={setText} label={tr('파일 이름, 기록 제목')} />
            <IconButton icon={LayoutGrid} label={tr('격자로 보기')} active={grid} onClick={() => pick('grid')} />
            <IconButton icon={ListIcon} label={tr('목록으로 보기')} active={!grid} onClick={() => pick('list')} />
          </>
        )}
      </PageHead>
      <Loaded q={q} failed={tr('파일을 불러오지 못했습니다')}>
        {(all) =>
          !all.length ? <EmptyState icon={Paperclip} title={tr('첨부한 파일이 없습니다')}><p className={p.small}>{tr('기록 본문에 파일을 끌어 놓거나 이미지를 붙여 넣으면 여기에 모입니다.')}</p></EmptyState> : (
            <>
              {/* biome-ignore lint/a11y/useSemanticElements: 버튼 묶음이다 */}
              <div className={f.bar} role="group" aria-label={tr('파일 종류')}>
                <button type="button" className={f.kind} aria-pressed={!kind} onClick={() => setKind(null)}>{trRich('전체<s>{n}</s>', { n: all.length, s: (x) => <span>{x}</span> })}</button>
                {(Object.keys(KIND_LABEL) as Kind[]).filter((k) => counts.get(k)).map((k) => <button key={k} type="button" className={f.kind} aria-pressed={kind === k} onClick={() => setKind(k)}>{tr(KIND_LABEL[k])}<span>{counts.get(k)}</span></button>)}
              </div>
              {list.length ? <Files list={list} grid={grid} titles={titles} /> : <EmptyState icon={SearchX} title={tr('맞는 파일이 없습니다')} />}
            </>
          )
        }
      </Loaded>
    </Page>
  )
}
