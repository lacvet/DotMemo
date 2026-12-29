/** 찾은 파일을 찾기 창 위에서 본다. 맞은 자리의 목록과 그 자리의 원본이나 읽은 글 */
import { useQuery } from '@tanstack/react-query'
import { ArrowUpRight, FileText, FileX, FolderOpen, Image, X } from 'lucide-react'
import { type CSSProperties, type KeyboardEvent, type ReactElement, useEffect, useRef, useState } from 'react'
import { placeLabel } from '../../../../shared/file-search'
import { tr } from '../../../../shared/i18n'
import { num } from '../../../../shared/i18n/dates'
import { api, type FileHit } from '../../lib/api'
import { friendlyDate } from '../../lib/format'
import { trRich } from '../../lib/rich'
import { toastError } from '../../lib/toast'
import type { VoiceGoto } from '../../../../shared/tools/voice'
import { Button, Dialog, EmptyState, Glide, IconButton, Segmented } from '../../ui'
import { toneOf } from './model'
import { FileView } from './FileView'
import { MiddleName, Marked, Spot } from './results'
import s from './peek.module.css'

interface Props {
  hit: FileHit
  /** 찾은 말 */
  text: string
  onClose: () => void
  /** 기록으로 간다. 찾기 창도 닫는다 */
  onEntry: () => void
  /** 닫고 다시 찾는다 */
  onRetry: () => void
  backTo?: () => HTMLElement | null
}

export default function FilePeek({ hit, text, onClose, onEntry, onRetry, backTo }: Props): ReactElement {
  const places = useQuery({ queryKey: ['search', 'filePlaces', hit.attachmentId, text], queryFn: () => api.search.filePlaces(hit.attachmentId, text), gcTime: 0 })
  const list = places.data ?? []
  const [picked, setPicked] = useState<number | null>(null)
  const at = Math.min(picked ?? Math.max(0, list.findIndex((p) => p.part === hit.at.part && p.row === hit.at.row)), Math.max(0, list.length - 1))
  const place = list[at]
  const piece = useQuery({ queryKey: ['search', 'filePiece', place?.part], queryFn: () => api.search.filePiece(place!.part), enabled: !!place, gcTime: 0 })
  const original = (hit.kind === 'pdf' || hit.kind === 'image') && !!hit.url
  const [view, setView] = useState<'original' | 'text'>('original')
  const shown = original ? view : 'text'

  // 다시 읽어 조각의 번호만 바뀐 것일 수 있어 한 번 더 묻는다
  const lost = places.isSuccess && (!list.length || (!!place && piece.isSuccess && piece.data === null))
  const [tried, setTried] = useState(false)
  useEffect(() => {
    if (!lost || tried) return
    setTried(true)
    void places.refetch()
  }, [lost, tried, places])
  const gone = lost && tried && !places.isFetching && !piece.isFetching

  const voice = !!hit.say
  /** 받아쓴 글은 파일을 열지 않고 기록의 띠로 간다. 소리는 내지 않는다 */
  const go = (row: number | null | undefined): void => {
    sessionStorage.setItem('sntn:voice-goto', JSON.stringify({ entry: hit.entryId, attachment: hit.attachmentId, at: row == null ? null : row * 1000 } satisfies VoiceGoto))
    dispatchEvent(new Event('sntn:voice-goto'))
    onEntry()
  }
  const open = (): void => voice ? go(place?.row) : void api.attachments.open(hit.attachmentId)
    .then((ok) => { if (!ok) toastError(new Error(tr('‘{fileName}’ 파일을 열 수 없습니다. 파일이 남아 있는지 확인하세요.', { fileName: hit.fileName }))) }, toastError)
  const rows = useRef<HTMLDivElement>(null)
  const primary = useRef<HTMLButtonElement>(null)
  const focused = useRef(false)
  useEffect(() => {
    if (focused.current || places.isPending) return
    focused.current = true
    const row = rows.current?.querySelector<HTMLElement>('[aria-selected="true"]')
    if (row) row.focus()
    else primary.current?.focus()
    // 의존 값을 두지 않는다. 다시 시도한 답이 빨리 오면 '불러오는 중'이 한 번도 그려지지 않는다
  })
  const move = (d: number): void => {
    const next = (at + d + list.length) % list.length
    setPicked(next)
    requestAnimationFrame(() => rows.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus())
  }
  const onKey = (e: KeyboardEvent): void => {
    // 읽은 글에 초점이 있으면 ↑↓은 글을 내린다
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && list.length > 1 && !(e.target as Element).closest(`.${s.pane}`)) {
      e.preventDefault()
      move(e.key === 'ArrowDown' ? 1 : -1)
    } else if (e.key === 'Enter' && (e.target as Element).getAttribute('role') === 'option') {
      e.preventDefault()
      if (!gone) open()
    }
  }

  /** 찾기 창에서 누르고 있던 Enter가 넘어와도 파일을 열거나 창을 닫지 않는다 */
  const holdBack = (e: KeyboardEvent): void => {
    if (e.key !== 'Enter' || !e.repeat) return
    e.preventDefault()
    e.stopPropagation()
  }
  // 원본을 보는 중이면 원본을 그대로 두고, 읽은 글을 볼 때만 알린다
  const failed = shown === 'text' ? places.error ?? piece.error : null
  const retry = (): void => {
    // 누른 단추가 사라지므로 처음 열 때처럼 고른 자리나 '열기'에 초점을 둔다
    ;(rows.current?.querySelector<HTMLElement>('[aria-selected="true"]') ?? primary.current)?.focus()
    if (places.isError) {
      focused.current = false
      void places.refetch()
    } else void piece.refetch()
  }

  const Icon = hit.kind === 'image' ? Image : FileText
  const many = list.length > 1
  return (
    <Dialog title={voice ? (hit.say ?? hit.fileName) : hit.fileName} width={880} bare onClose={onClose} backTo={backTo} className={s.peek}>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: 창 안 어디서나 화살표로 자리를 옮긴다 */}
      <div className={s.body} onKeyDownCapture={holdBack} onKeyDown={onKey} style={{ '--c': voice ? 'var(--tool-voice)' : toneOf(hit.kind, hit.fileName) } as CSSProperties}>
        <header className={s.head}>
          <span className={s.mini}><Icon size={16} aria-hidden /></span>
          <span className={s.title}>
            <strong><MiddleName name={voice ? (hit.say ?? hit.fileName) : hit.fileName} terms={[]} /></strong>
            <small className="truncate">{[hit.entryTitle, friendlyDate(hit.entryDate), hit.cut ? tr('일부만 읽었습니다') : ''].filter(Boolean).join(' · ')}</small>
          </span>
          <IconButton icon={X} label={tr('닫기')} onClick={onClose} />
        </header>
        <div className={s.main}>
          {many && !gone && (
            <div className={s.side}>
              <h4 id="peek-places">{tr('맞은 자리')}<small>{tr('{n}곳', { n: num(list.length) })}</small></h4>
              <div ref={rows} role="listbox" aria-labelledby="peek-places" className={s.places}>
                <Glide of={rows} sig={String(at)} to='[aria-selected="true"]' />
                {list.map((p, i) => (
                  <button key={`${p.part}:${p.row}`} type="button" role="option" aria-selected={i === at} tabIndex={i === at ? 0 : -1} onClick={() => setPicked(i)}>
                    <b title={placeLabel(p)}>{placeLabel(p, true)}</b>
                    <span><Marked text={p.snippet} terms={p.terms} /></span>
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className={s.pane}>
            {voice && <p className={s.warn} role="note">{tr('컴퓨터가 받아쓴 글이라 틀린 곳이 있습니다. 숫자, 날짜, 이름은 줄을 눌러 다시 들어 확인하세요.')}</p>}
            {!gone && place && (original || !many) && (
              <div className={s.band}>
                <Spot at={place} kind={hit.kind} name={hit.fileName} />
                <span className={s.excerpt}><Marked text={place.snippet} terms={place.terms} /></span>
                {original && <Segmented label={tr('보는 방법')} value={view} onChange={setView} options={[{ value: 'original', label: tr('원본@@파일') }, { value: 'text', label: tr('읽은 글') }]} />}
              </div>
            )}
            {gone ? (
              <EmptyState icon={FileX} title={tr('지워졌거나 바뀐 파일입니다')}>
                <p>{tr('찾은 뒤에 파일이 달라져 내용을 보여 줄 수 없습니다. 다시 찾으면 지금 있는 파일만 나옵니다.')}</p>
                <Button onClick={onRetry}>{tr('다시 찾기@@찾기')}</Button>
              </EmptyState>
            ) : !hit.url ? (
              <EmptyState icon={FileX} title={tr('파일을 찾을 수 없습니다')} />
            ) : failed ? (
              <EmptyState icon={FileX} title={tr('내용을 불러오지 못했습니다')}>
                <p>{failed.message}</p>
                <Button onClick={retry}>{tr('다시 시도')}</Button>
              </EmptyState>
            ) : (
              <FileView hit={hit} view={shown} place={place} piece={piece.data ?? null} onLine={voice ? go : undefined} />
            )}
          </div>
        </div>
        <footer className={s.foot}>
          <span>{many ? trRich('<kbd>↑↓</kbd> 이동', { kbd: (x) => <kbd>{x}</kbd> }) : null}</span>
          <Button variant="ghost" icon={FolderOpen} disabled={gone} onClick={() => void api.attachments.reveal(hit.attachmentId).catch(toastError)}>{tr('폴더에서 보기')}</Button>
          {!voice && <Button icon={ArrowUpRight} title={hit.entryTitle} onClick={onEntry}>{tr('기록으로 이동')}</Button>}
          <Button ref={primary} variant="primary" disabled={gone} onClick={open}>{voice ? tr('이 자리로 이동') : tr('열기')}</Button>
        </footer>
      </div>
    </Dialog>
  )
}
