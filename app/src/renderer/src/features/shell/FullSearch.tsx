/** 본문과 첨부 파일까지 찾는 화면. 열 때 불러온다 */
import { useQuery } from '@tanstack/react-query'
import { Clock, FileText, FileClock, FolderSearch, Paperclip, Replace, Star } from 'lucide-react'
import { useEffect, useRef, useState, type ReactElement } from 'react'
import { createPortal } from 'react-dom'
import { tr, trLater, type Msg } from '../../../../shared/i18n'
import { num } from '../../../../shared/i18n/dates'
import { ENTRY_STATUSES, STATUS_LABEL, type EntryStatus, type Project, type SearchQuery } from '../../../../shared/types'
import { api, isMac } from '../../lib/api'
import { addDays, cx, friendlyDate, localDate } from '../../lib/format'
import { useProjects, useSettings, useTags } from '../../lib/queries'
import { trRich } from '../../lib/rich'
import { useUi } from '../../lib/store'
import { toast, toastError } from '../../lib/toast'
import { Menu, type MenuItem } from '../../ui'
import { useFiles } from '../files'
import { openEntry, titleOf } from './actions'
import { wordsOf } from './input'
import { plainSnippet } from './match'
import { projectMenu } from './menus'
import type { VoiceGoto } from '../../../../shared/tools/voice'
import type { OpenEvent } from './actions'
import type { FileHit } from '../../../../shared/types'
import { useNearVoice } from './near-voice'
import { fileItems, Marked, Results, SPACED, toEntry, useDebounced, type BodyProps, type Item } from './PaletteList'
import { parseHistory, pushHistory } from './persist'
import { openReplaceAll } from './many'
import s from './palette.module.css'

type Period = 'all' | 'today' | 'week' | 'month' | 'year'
const PERIODS: readonly { value: Period; label: Msg }[] = [{ value: 'all', label: trLater('전체 기간') }, { value: 'today', label: trLater('오늘') }, { value: 'week', label: trLater('최근 7일') }, { value: 'month', label: trLater('최근 30일') }, { value: 'year', label: trLater('올해') }]
function rangeOf(p: Period): { after?: string; before?: string } {
  const t = localDate()
  if (p === 'today') return { after: t, before: t }
  if (p === 'week') return { after: addDays(t, -6) }
  if (p === 'month') return { after: addDays(t, -29) }
  return p === 'year' ? { after: `${t.slice(0, 4)}-01-01` } : {}
}
const OPERATORS: readonly (readonly [Msg, Msg])[] = [
  [trLater('프로젝트:"이름"'), trLater('프로젝트')], [trLater('태그:업무'), trLater('태그와 하위 태그')], [trLater('부터:2026-01-01'), trLater('이 날짜부터')], [trLater('까지:2026-12-31'), trLater('이 날짜까지')],
  [trLater('제목:회의'), trLater('제목에서만')], [trLater('상태:완료'), trLater('진행·대기·완료·보류')], [trLater('표시:즐겨찾기'), trLater('즐겨찾기')], [trLater('포함:첨부'), trLater('첨부가 있는 기록')], [trLater('"정확한 문구"'), trLater('띄어쓰기까지 그대로')], [trLater('-단어'), trLater('이 말이 있으면 빼기')]
]
export default function FullSearch({ query, setQuery, close, input, onPeek, slot }: BodyProps & { slot: HTMLElement | null }): ReactElement {
  const settings = useSettings()
  const { data: projects = [] } = useProjects()
  const { data: tags = [] } = useTags()
  const [project, setProject] = useState<Project | null>(null)
  const [tag, setTag] = useState<string | null>(null)
  const [period, setPeriod] = useState<Period>('all')
  const [status, setStatus] = useState<EntryStatus | null>(null)
  const [favorite, setFavorite] = useState(false)
  const [archived, setArchived] = useState(false)
  const [filesOnly, setFilesOnly] = useState(false)
  /** 파일이 처음 나올 때만 옅게 나타난다 */
  const appeared = useRef(false)
  const text = useDebounced(query.trim(), 120)
  const filtered = !!(project || tag || status || favorite || period !== 'all')
  const active = !!text || filtered
  const request: SearchQuery = { text, projectId: project?.id, tag: tag ?? undefined, status: status ?? undefined, favoriteOnly: favorite || undefined, archiveMode: archived ? 'all' : 'active', ...rangeOf(period), limit: 100 }
  const { data, isError, error, isFetching, isPlaceholderData } = useQuery({ queryKey: ['search', request], queryFn: () => api.search.query(request), enabled: active, placeholderData: (p) => p, gcTime: 30_000 })
  const files = useFiles(request, active && !!text)
  useEffect(() => { if (files.hits.length) appeared.current = true }, [files.hits.length])
  const remember = (): void => { if (text) void api.settings.set('search_history', pushHistory(settings['search_history'], text)).catch(toastError) }

  const records: Item[] = active
    ? (data ?? []).map((h) => ({
        key: h.entryId, group: h.spaced ? tr(SPACED) : undefined, mark: { icon: FileText, emoji: h.icon }, tint: projects.find((p) => p.id === h.projectId)?.color, title: <Marked text={titleOf(h.title)} terms={h.titleTerms} />, detail: h.snippet ? <Marked text={plainSnippet(h.snippet, h.terms)} terms={h.terms} /> : undefined,
        note: <>{h.isFavorite && <Star size={12} aria-label={tr('즐겨찾기')} />}{h.isArchived && tr('보관됨')}{h.projectName}<time>{friendlyDate(h.entryDate)}</time></>,
        run: (e) => { remember(); close(); openEntry(h.entryId, e, { kind: 'find', words: h.terms }) }
      }))
    : []
  const openFile = (e: OpenEvent, hit: FileHit, said: string): void => {
    remember()
    if (!toEntry(e)) {
      onPeek(hit, said)
      return
    }
    // 녹음의 글에서 바로 기록으로 가면 띠가 판을 열고 그 자리를 고른다. 소리는 내지 않는다
    if (hit.at.row !== null && hit.say) {
      sessionStorage.setItem('sntn:voice-goto', JSON.stringify({ entry: hit.entryId, attachment: hit.attachmentId, at: hit.at.row * 1000 } satisfies VoiceGoto))
      dispatchEvent(new Event('sntn:voice-goto'))
    }
    close()
    openEntry(hit.entryId, e)
  }
  const found = fileItems(files, tr('첨부 파일@@묶음'), !appeared.current, (e, hit) => openFile(e, hit, text))
  const near = useNearVoice(request, active && !!text, openFile)
  const listed: Item[] = active
    ? [...(filesOnly ? [] : records), ...found, ...near]
    : parseHistory(settings['search_history']).slice(0, 8).map((h) => ({ key: `h:${h}`, group: tr('최근 검색'), mark: { icon: Clock }, title: h, run: () => setQuery(h) }))
  // 친 글을 아직 묻지 않았거나 앞 물음의 답이면, 보이는 줄은 지금 말의 것이 아니다
  const behind = text !== query.trim()
  const items = behind || isPlaceholderData ? listed.map((it) => (behind || !it.file ? { ...it, stale: true } : it)) : listed

  const chip = (label: string, on: boolean, menu: MenuItem[] | null, toggle?: () => void): ReactElement => {
    const button = <button type="button" className={s.chip} aria-pressed={on} onClick={toggle}><span className="truncate">{label}</span></button>
    return menu ? <Menu trigger={button} items={menu} /> : button
  }
  const saveAs = (): void => {
    const range = rangeOf(period)
    // 늦게 따라오는 검색어로 저장하면 빨리 치고 누른 사람의 폴더에 앞 글자만 남는다
    const typed = query.trim()
    useUi.getState().showDialog('smartFolder', { name: typed, filterKeyword: typed || null, filterProject: project?.name ?? null, filterTags: tag, filterStatus: status, filterDateFrom: range.after ?? null, filterDateTo: range.before ?? null })
  }
  const clearHistory = (): void => {
    const before = settings['search_history'] ?? ''
    void api.settings.set('search_history', '').then(() => toast(tr('검색 기록을 지웠습니다.'), { label: tr('실행 취소'), run: () => void api.settings.set('search_history', before) })).catch(toastError)
  }
  const shown = data?.length ?? 0
  const counts = [
    !filesOnly && data && shown ? (shown >= 100 ? tr('기록 100개 이상') : tr('기록 {n}개', { n: num(shown) })) : '',
    files.on && text && (files.total || filesOnly) ? tr('파일 {n}개', { n: num(files.total) }) : ''
  ].filter(Boolean).join(' · ')
  const hold = !items.length && (behind || (active && !isError && (isFetching || files.pending)))
  const empty = isError ? <p className={s.empty}>{tr('검색하지 못했습니다.')}{' '}{error instanceof Error ? error.message : ''}</p>
    : active && data && !isFetching && !hold ? <p className={s.empty}>{filesOnly ? tr('맞는 파일이 없습니다.') : files.on && text ? tr('맞는 기록과 파일이 없습니다. 낱말을 줄이거나 조건을 풀어 보세요.') : tr('맞는 기록이 없습니다. 낱말을 줄이거나 조건을 풀어 보세요.')}</p> : null
  // 바꾸기에도 늦게 따라오는 검색어가 아니라 지금 친 글을 넘긴다
  const find = wordsOf(query.trim())
  const unread = active && !!text && files.on && files.left.docs + files.left.images > 0 && !files.pending
  return (
    <>
      {slot && files.on && text && (files.total > 0 || filesOnly) && createPortal(
        <button type="button" className={cx(s.chip, s.filesChip)} aria-pressed={filesOnly} title={tr('파일만 보기')} onClick={() => { setFilesOnly(!filesOnly); input.current?.focus() }}>
          <Paperclip size={13} />{tr('파일 {n}개', { n: num(files.total) })}
        </button>, slot)}
      {/* 두 답이 모두 온 뒤 한 번만 읽어 준다 */}
      <p className={s.sr} role="status">{!isFetching && !files.pending && !files.stale ? counts : ''}</p>
      <fieldset className={s.filters} aria-label={tr('검색 조건')}>
        {chip(project?.name ?? tr('프로젝트'), !!project, projectMenu(projects, project?.id ?? null, setProject, tr('모든 프로젝트')))}
        {tags.length > 0 && chip(tag ? `#${tag}` : tr('태그'), !!tag, [{ label: tr('모든 태그'), checked: !tag, onSelect: () => setTag(null) }, ...tags.map((t) => ({ label: t.name, color: t.color, checked: t.name === tag, onSelect: () => setTag(t.name) }))])}
        {chip(tr(PERIODS.find((p) => p.value === period)!.label), period !== 'all', PERIODS.map((p) => ({ label: tr(p.label), checked: p.value === period, onSelect: () => setPeriod(p.value) })))}
        {chip(status ? tr(STATUS_LABEL[status]) : tr('상태'), !!status, [{ label: tr('모든 상태'), checked: !status, onSelect: () => setStatus(null) }, ...ENTRY_STATUSES.map((v) => ({ label: tr(STATUS_LABEL[v]), checked: v === status, onSelect: () => setStatus(v) }))])}
        {chip(tr('즐겨찾기'), favorite, null, () => setFavorite(!favorite))}
        {chip(tr('보관 포함'), archived, null, () => setArchived(!archived))}
        {find && <button type="button" className={cx(s.chip, s.action, s.push)} onClick={() => void openReplaceAll({ find, projectId: project?.id }).catch(toastError)}><Replace size={13} />{tr('바꾸기')}</button>}
        {active && <button type="button" className={cx(s.chip, s.action, !find && s.push)} onClick={saveAs}><FolderSearch size={13} />{tr('스마트 폴더로 저장')}</button>}
      </fieldset>
      <Results
        items={items}
        input={input}
        resetKey={JSON.stringify([request, filesOnly])}
        hold={hold}
        empty={empty}
        extra={!active ? (
          <section className={s.help} aria-label={tr('검색 연산자')}>
            <h4>{tr('조건을 직접 입력할 수도 있습니다')}</h4>
            <div>{OPERATORS.map(([op, note]) => <button key={tr(op)} type="button" onClick={() => setQuery(`${query.trim()} ${tr(op)}`.trimStart())}><code>{tr(op)}</code><span>{tr(note)}</span></button>)}</div>
          </section>
        ) : unread && (
          <p className={s.unread} role="status"><FileClock size={14} aria-hidden />{tr('아직 읽지 않은 첨부가 {n}개 있습니다. 다 읽으면 더 나올 수 있습니다.', { n: num(files.left.docs + files.left.images) })}</p>
        )}
        footer={(current) => (active ? (
          <>
            <span className={s.counts} title={counts}>
              {counts}
              {unread && files.left.docs > 0 && <><FileClock size={13} aria-hidden /><span className="truncate">{tr('읽지 않은 문서 {n}개', { n: num(files.left.docs) })}</span></>}
            </span>
            {current?.file ? (
              <>
                <span className={s.push}>{trRich('<kbd>Enter</kbd> 미리보기', { kbd: (x) => <kbd>{x}</kbd> })}</span>
                <span><kbd>{isMac ? '⌘' : 'Ctrl+'}Enter</kbd>{' '}{tr('기록을 새 탭으로')}</span>
              </>
            ) : (
              <>
                <span className={s.push}>{trRich('<kbd>Enter</kbd> 열기', { kbd: (x) => <kbd>{x}</kbd> })}</span>
                <span><kbd>{isMac ? '⌘' : 'Ctrl+'}Enter</kbd>{' '}{tr('새 탭')}</span>
              </>
            )}
          </>
        ) : parseHistory(settings['search_history']).length ? <button type="button" onClick={clearHistory}>{tr('검색 기록 지우기')}</button> : <span>{tr('낱말을 여러 개 쓰면 모두 들어 있는 기록을 찾습니다')}</span>)}
      />
    </>
  )
}
