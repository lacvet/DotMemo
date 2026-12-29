/** 기록 한 건의 화면: 머리글, 커버, 제목, 속성, 본문, 하위 기록 */
import { locale, tr, trLater } from '../../../../shared/i18n'
import { useQuery } from '@tanstack/react-query'
import { Archive, BookOpen, ChevronRight, CircleAlert, Code, Ellipsis, FileQuestion, FileText, History, ImagePlus, Lock, LockOpen, MoveHorizontal, Network, PanelRight, Plus, Printer, Smile, Sparkles, Star, Upload, X, FilePenLine } from 'lucide-react'
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactElement, type ReactNode, type RefObject } from 'react'
import { shortcutOf } from '../../../../shared/commands'
import { num } from '../../../../shared/i18n/dates'
import { api, type Entry } from '../../lib/api'
import { cx, friendlyTime } from '../../lib/format'
import { useLang } from '../../lib/lang'
import { queryClient, useAttachments, useEntries, useEntry, useProjectMap, useProjects, useSettings } from '../../lib/queries'
import { canRun, runCommand } from '../../lib/shortcuts'
import type { OpenTrack } from '../../lib/line-track'
import { useUi } from '../../lib/store'
import { toastError } from '../../lib/toast'
import { Button, confirm, EmptyState, IconButton, Input, Menu, Popover, useEnter, type MenuItem } from '../../ui'
import { editorIn, EntryEditor } from '../editor'
import { VoiceDeck, VoiceStart } from '../tools'
import { createEntry, finishBeforeQuit, openEntry, openRoute, registerFlush, restoreEntries, takeTitleFocus, titleOf, toggleFlag, updateLinks } from './actions'
import { CarryOver } from './CarryOver'
import { IconPicker } from './IconPicker'
import { COLORS, entryMenu } from './menus'
import { usePlace } from './place'
import { Properties } from './Properties'
import { MarkIcon } from './route'
import { afterOverlay, togglePanel } from './state'
import s from './page.module.css'

const run = (p: Promise<unknown>): void => void p.catch(toastError)
export type PaneKind = 'main' | 'split' | 'window'
type SaveState = 'saved' | 'dirty' | 'saving' | 'error'

export function EntryPage({ id, pane, scrollKey, readOnly: forced, still, onClose }: { id: string; pane: PaneKind; scrollKey?: string; /** 같은 기록이 다른 쪽에 이미 열려 있을 때 */ readOnly?: boolean; /** 움직이지 않고 바로 보인다 (탭을 오갈 때) */ still?: boolean; onClose?: () => void }): ReactElement {
  const { data: entry, isError, refetch, error } = useEntry(id)
  const root = useRef<HTMLDivElement>(null)
  const [save, setSave] = useState<SaveState>('saved')
  const [track, setOpen] = useState<OpenTrack | null>(null)
  // 함수를 그대로 넘기면 부른 값이 들어간다
  const setTrack = useCallback((open: OpenTrack | null) => setOpen(() => open), [])
  if (isError)
    return (
      <EmptyState bad icon={CircleAlert} title={tr('기록을 불러오지 못했습니다@@하나')}>
        <p>{error instanceof Error ? error.message : ''}</p>
        <Button onClick={() => void refetch()}>{tr('다시 시도')}</Button>
      </EmptyState>
    )
  if (entry === null)
    return (
      <EmptyState icon={FileQuestion} title={tr('기록을 찾을 수 없습니다')}>
        <p>{tr('영구 삭제되었거나 다른 데이터로 바뀌었습니다.')}</p>
        <Button onClick={() => (onClose ? onClose() : useUi.getState().dropEntries([id]))}>{tr('닫기')}</Button>
      </EmptyState>
    )
  if (!entry) return <div />
  return (
    <Paper root={root} pane={pane} still={still}>
      <PageHeader entry={entry} pane={pane} save={save} readOnly={!!forced} onClose={onClose} />
      {entry.deletedAt && <TrashNotice entry={entry} />}
      <VoiceDeck entry={entry} readOnly={!!forced} track={track} />
      <PageBody entry={entry} root={root} scrollKey={scrollKey} goToSpot={pane !== 'split'} readOnly={!!forced || entry.isLocked || !!entry.deletedAt} onSaveState={setSave} onTrack={setTrack} />
    </Paper>
  )
}
/** 기록을 읽어 온 뒤에 나타나므로 들어오는 움직임도 이때 시작한다 */
function Paper({ root, pane, still, children }: { root: RefObject<HTMLDivElement | null>; pane: PaneKind; still?: boolean; children: ReactNode }): ReactElement {
  useEnter(root, pane === 'split' ? '20px 0' : undefined, still)
  return <div ref={root} className={s.page} data-pane={pane}>{children}</div>
}

function TrashNotice({ entry }: { entry: Entry }): ReactElement {
  const purge = async (): Promise<void> => {
    if (!(await confirm({ title: tr('이 기록을 영구 삭제할까요?'), message: tr('첨부 파일과 버전 기록도 함께 지웁니다. 되돌릴 수 없습니다.'), confirmLabel: tr('영구 삭제'), danger: true }))) return
    await api.entries.purge([entry.id])
    useUi.getState().dropEntries([entry.id])
  }
  return (
    <div className={s.banner}>
      <span>{tr('휴지통에 있는 기록입니다.')}</span>
      <Button size="sm" onClick={() => run(restoreEntries([entry.id]))}>{tr('복원')}</Button>
      <Button size="sm" variant="ghost" onClick={() => run(purge())}>{tr('영구 삭제')}</Button>
    </div>
  )
}

// ── 머리글 ──
const PageHeader = memo(function PageHeader({ entry, pane, save, readOnly, onClose }: { entry: Entry; pane: PaneKind; save: SaveState; readOnly: boolean; onClose?: () => void }): ReactElement {
  useLang()
  const settings = useSettings()
  const { data: projects = [] } = useProjects()
  const project = useProjectMap().get(entry.projectId ?? '')
  const panel = useUi((x) => x.rightPanel)
  const focus = useUi((x) => x.focusMode)
  const reading = useUi((x) => x.readingMode)
  const source = useUi((x) => x.sourceMode)
  const { data: parents = [] } = useQuery({ queryKey: ['entry', 'parents', entry.id, entry.parentId], queryFn: () => loadParents(entry), enabled: !!entry.parentId })
  const width = settings['v5_content_width']
  const more = (): MenuItem[] => {
    const base = entryMenu(entry, projects)
    return [
      ...base.slice(pane === 'main' ? 1 : 2, -2),
      { label: entry.isLocked ? tr('잠금 해제') : tr('편집 잠그기'), icon: entry.isLocked ? LockOpen : Lock, onSelect: () => run(toggleFlag(entry.id, 'isLocked')) },
      { separator: true },
      { label: tr('읽기 모드'), icon: BookOpen, checked: reading, shortcut: shortcutOf('reading_mode', settings), onSelect: () => runCommand('reading_mode') },
      { label: tr('마크다운 원문 편집'), icon: Code, checked: source, shortcut: shortcutOf('source_mode', settings), onSelect: () => runCommand('source_mode') },
      { label: tr('본문 폭'), icon: MoveHorizontal, children: ([['normal', trLater('보통')], ['wide', trLater('넓게')], ['full', trLater('전체@@폭')]] as const).map(([v, label]) => ({ label: tr(label), checked: width === v, onSelect: () => run(api.settings.set('v5_content_width', v)) })) },
      { separator: true },
      { label: tr('버전 기록'), icon: History, onSelect: () => togglePanel('history') },
      ...([['ai', trLater('AI로 정리'), Sparkles], ['export', trLater('내보내기'), Upload], ['company_form', trLater('회사 양식에 채우기…'), FilePenLine], ['print', trLater('인쇄'), Printer], ['mind_map', trLater('마인드맵'), Network]] as const).filter(([c]) => canRun(c)).map(([c, label, icon]) => ({ label: tr(label), icon, shortcut: shortcutOf(c, settings), onSelect: () => void runCommand(c, entry.id) })),
      { separator: true },
      ...base.slice(-1)
    ]
  }
  return (
    <header className={s.header} data-quiet={focus}>
      <nav className={s.crumbs} aria-label={tr('위치')}>
        {project && <button type="button" onClick={(e) => openRoute({ type: 'collection', scope: `project:${project.id}` }, e)}><MarkIcon mark={{ icon: FileText, emoji: project.icon, color: project.color }} size={14} /><span className="truncate">{project.name}</span></button>}
        {project && <ChevronRight size={12} />}
        {parents.map((p) => (
          <span key={p.id} className={s.crumb}>
            <button type="button" onClick={(e) => openEntry(p.id, e)}>{p.icon && <span aria-hidden>{p.icon}</span>}<span className="truncate">{titleOf(p.title)}</span></button>
            <ChevronRight size={12} />
          </span>
        ))}
        <span className={cx(s.here, 'truncate')}>{entry.icon} {titleOf(entry.title)}</span>
        {entry.isArchived && <span className={s.badge}><Archive size={12} />{tr('보관됨')}</span>}
      </nav>
      <div className={s.headTools}>
        <VoiceStart entry={entry} readOnly={readOnly} />
        <WordCount entry={entry} show={settings['show_word_count'] !== 'false'} />
        <SavedAt iso={entry.updatedAt} state={save} />
        {entry.isLocked && <Button size="sm" variant="ghost" icon={Lock} onClick={() => run(toggleFlag(entry.id, 'isLocked'))} title={tr('눌러서 잠금 해제')}>{tr('잠김')}</Button>}
        <IconButton icon={Star} label={entry.isFavorite ? tr('즐겨찾기 해제') : tr('즐겨찾기에 추가')} shortcut={shortcutOf('favorite_toggle', settings)} className={entry.isFavorite ? s.starred : undefined} onClick={() => run(toggleFlag(entry.id, 'isFavorite'))} />
        {pane !== 'split' && !focus && <IconButton icon={PanelRight} label={tr('정보 패널')} shortcut={shortcutOf('right_panel_toggle', settings)} active={!!panel} onClick={() => togglePanel()} />}
        <Menu align="end" trigger={<button type="button" className={s.headButton} aria-label={tr('기록 메뉴')}><Ellipsis size={16} /></button>} items={more} />
        {pane === 'split' && <IconButton icon={X} label={tr('나란히 보기 닫기')} onClick={onClose} />}
      </div>
    </header>
  )
})
async function loadParents(entry: Entry): Promise<Pick<Entry, 'id' | 'title' | 'icon'>[]> {
  const out: Pick<Entry, 'id' | 'title' | 'icon'>[] = []
  let cur = entry.parentId
  while (cur && out.length < 8 && !out.some((p) => p.id === cur)) {
    const p = await api.entries.get(cur)
    if (!p) break
    out.unshift({ id: p.id, title: p.title, icon: p.icon })
    cur = p.parentId
  }
  return out
}
function SavedAt({ iso, state }: { iso: string; state: SaveState }): ReactElement {
  const [, tick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30_000)
    return () => clearInterval(t)
  }, [])
  if (state === 'error') return <span className={s.saved} data-error>{tr('저장하지 못함')}</span>
  if (state !== 'saved') return <span className={s.saved}>{tr('저장 중…')}</span>
  const at = friendlyTime(iso)
  return <span className={s.saved} title={tr('마지막 저장: {time}', { time: new Date(iso).toLocaleString(locale()) })}>{at === tr('방금') ? tr('방금 저장됨') : tr('{time} 저장됨', { time: at })}</span>
}
function WordCount({ entry, show }: { entry: Entry; show: boolean }): ReactElement | null {
  const [open, setOpen] = useState(false)
  const [goal, setGoal] = useState('')
  if (!show && !entry.wordGoal) return null
  const chars = entry.content.replace(/\s/g, '').length
  const ratio = entry.wordGoal ? Math.min(1, entry.wordCount / entry.wordGoal) : 0
  const submit = (v: number | null): void => { run(api.entries.update(entry.id, { wordGoal: v })); setOpen(false) }
  const n = Number(goal)
  return (
    <Popover
      open={open}
      onOpenChange={(o) => { setOpen(o); setGoal(entry.wordGoal ? String(entry.wordGoal) : '') }}
      align="end"
      width={240}
      trigger={
        <button type="button" className={s.count} aria-label={entry.wordGoal ? tr('목표 {goal}단어 중 {n}단어', { goal: entry.wordGoal, n: entry.wordCount }) : tr('글자 수 {n}자', { n: chars })}>
          {entry.wordGoal ? <><span className={s.meter}><i style={{ width: `${ratio * 100}%` }} data-done={ratio >= 1} /></span>{tr('{n} / {goal}단어', { n: num(entry.wordCount), goal: num(entry.wordGoal) })}</> : tr('{n}자', { n: num(chars) })}
        </button>
      }
    >
      <form className={s.goal} onSubmit={(e) => { e.preventDefault(); if (n > 0) submit(Math.round(n)) }}>
        <dl><dt>{tr('글자@@수')}</dt><dd>{tr('{n}자', { n: num(chars) })}</dd><dt>{tr('단어')}</dt><dd>{tr('{n}개', { n: num(entry.wordCount) })}</dd></dl>
        <Input autoFocus inputMode="numeric" value={goal} onChange={(e) => setGoal(e.target.value.replace(/\D/g, ''))} placeholder={tr('목표 단어 수')} aria-label={tr('목표 단어 수')} />
        <div><Button size="sm" type="submit" variant="primary" disabled={!(n > 0)}>{tr('목표 저장')}</Button>{entry.wordGoal && <Button size="sm" variant="ghost" onClick={() => submit(null)}>{tr('목표 없애기')}</Button>}</div>
      </form>
    </Popover>
  )
}

// ── 본문 ──
/** 탭과 기록별 스크롤 위치. 앱을 끄면 잊는다. 새 탭이나 다시 켠 앱에서는 place.ts가 보던 줄을 찾는다 */
const scrolls = new Map<string, number>()
function useScrollMemory(ref: RefObject<HTMLDivElement | null>, key: string | undefined, spotOf: string | null): void {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !key) return
    // 갈 자리가 있으면 예전 자리로 되돌리지 않는다
    const want = spotOf && useUi.getState().spots[spotOf] ? 0 : (scrolls.get(key) ?? 0)
    let stop = !want
    let frame = 0
    // 본문은 늦게 그려지므로 높이가 충분해질 때까지 잠시 기다린다. 그 사이 사용자가 움직이면 그만둔다
    const until = performance.now() + 1500
    const tick = (): void => {
      if (stop) return
      el.scrollTop = want
      if (Math.abs(el.scrollTop - want) > 2 && performance.now() < until) frame = requestAnimationFrame(tick)
      else stop = true
    }
    tick()
    const cancel = (): void => { stop = true }
    const onScroll = (): void => { if (stop) scrolls.set(key, el.scrollTop) }
    el.addEventListener('wheel', cancel, { passive: true })
    el.addEventListener('keydown', cancel)
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      el.removeEventListener('wheel', cancel)
      el.removeEventListener('keydown', cancel)
      el.removeEventListener('scroll', onScroll)
    }
  }, [ref, key, spotOf])
}

const PageBody = memo(function PageBody({ entry, root, scrollKey, goToSpot, readOnly, onSaveState, onTrack }: {
  entry: Entry; root: RefObject<HTMLDivElement | null>; scrollKey?: string; goToSpot: boolean; readOnly: boolean; onSaveState: (s: SaveState) => void; onTrack: (open: OpenTrack | null) => void
}): ReactElement {
  useLang()
  const width = useSettings()['v5_content_width']
  const reading = useUi((x) => x.readingMode)
  const scroller = useRef<HTMLDivElement>(null)
  const key = `${scrollKey}:${entry.id}`
  useScrollMemory(scroller, scrollKey && key, goToSpot ? entry.id : null)
  usePlace(scroller, entry, () => {
    if (scrolls.has(key)) return false
    // 이 탭으로 돌아오면 지금처럼 이 탭에서 보던 높이로 간다
    scrolls.set(key, 0)
    return !(goToSpot && useUi.getState().spots[entry.id])
  })
  const fixed = readOnly || reading
  const focusBody = (): void => root.current?.querySelector<HTMLElement>('[data-body] [contenteditable="true"], [data-body] .cm-content')?.focus()
  return (
    <div ref={scroller} className={`${s.scroll} edge`} data-width={width}>
      {entry.cover && <Cover entry={entry} readOnly={fixed} />}
      <div className={s.column} data-cover={!!entry.cover} data-icon={!!entry.icon}>
        <TitleArea key={entry.id} entry={entry} readOnly={fixed} onEnter={() => {
          const live = root.current && editorIn(root.current)
          if (live) live.enter()
          else focusBody()
        }} />
        <Properties entry={entry} readOnly={fixed} />
        <CarryOver entry={entry} readOnly={readOnly} />
        <div data-body className={s.editor}><EntryEditor key={entry.id} entryId={entry.id} readOnly={fixed} goToSpot={goToSpot} onSaveState={onSaveState} onTrack={onTrack} /></div>
        {/* 본문 아래 빈 곳을 눌러도 이어서 쓸 수 있다 */}
        {!fixed && <div className={s.tail} aria-hidden onMouseDown={(e) => { e.preventDefault(); focusBody() }} />}
        <Children entry={entry} readOnly={fixed} />
      </div>
    </div>
  )
})

function TitleArea({ entry, readOnly, onEnter }: { entry: Entry; readOnly: boolean; onEnter: () => void }): ReactElement {
  const [draft, setDraft] = useState<string | null>(null)
  const latest = useRef({ draft, saved: entry.title })
  latest.current = { draft, saved: entry.title }
  /** 편집을 시작할 때의 제목. 링크 갱신의 기준이 된다 */
  const before = useRef<string | null>(null)
  const timer = useRef(0)
  const input = useRef<HTMLTextAreaElement>(null)

  const flush = useRef(async (): Promise<void> => {
    clearTimeout(timer.current)
    const { draft: d, saved } = latest.current
    if (d === null || d === saved) return
    const e = await api.entries.update(entry.id, { title: d })
    queryClient.setQueryData<Entry | null>(['entry', entry.id], (old) => (old ? { ...old, title: e.title, updatedAt: e.updatedAt } : old))
  }).current
  const settle = useRef(async (): Promise<void> => {
    const from = before.current
    const to = latest.current.draft
    before.current = null
    await flush()
    // 저장하는 사이 다시 입력했으면 그 값을 지우지 않는다
    setDraft((cur) => (cur === to ? null : cur))
    if (from !== null && to !== null && from !== to) await updateLinks(entry.id, from, to)
  }).current
  // 제목을 바꾸고 바로 앱을 끝내도 다른 기록의 링크까지 고친 뒤에 끝낸다
  const finish = useRef((): Promise<void> => finishBeforeQuit(settle())).current

  useEffect(() => {
    const off = registerFlush(() => (latest.current.draft === null ? undefined : flush()))
    const now = (): void => run(flush())
    window.addEventListener('beforeunload', now)
    return () => {
      off()
      window.removeEventListener('beforeunload', now)
      run(finish())
    }
  }, [flush, finish])
  useEffect(() => {
    if (!takeTitleFocus(entry.id)) return
    input.current?.focus()
    afterOverlay(() => {
      // 느린 컴퓨터에서는 그사이 Enter로 본문에 넘어가 적고 있을 수 있다
      if (!input.current?.closest(`.${s.column}`)?.querySelector('[data-body]')?.contains(document.activeElement)) input.current?.focus()
    })
  }, [entry.id])

  const change = (v: string): void => {
    if (before.current === null) before.current = entry.title
    setDraft(v.replace(/\s*\r?\n\s*/g, ' '))
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => run(flush()), 400)
  }
  const update = (patch: { icon?: string | null; cover?: string | null }): void => run(api.entries.update(entry.id, patch))
  return (
    <div className={s.titleArea}>
      {entry.icon && (
        <IconPicker value={entry.icon} onPick={(icon) => update({ icon })} trigger={<button type="button" disabled={readOnly} className={s.bigIcon} aria-label={tr('아이콘 바꾸기')}>{entry.icon}</button>} />
      )}
      {!readOnly && (
        <div className={s.adders}>
          {!entry.icon && <IconPicker value={null} onPick={(icon) => update({ icon })} trigger={<button type="button"><Smile size={14} />{tr('아이콘 추가')}</button>} />}
          {!entry.cover && <CoverPicker entry={entry} trigger={<button type="button"><ImagePlus size={14} />{tr('커버 추가')}</button>} />}
        </div>
      )}
      <textarea
        ref={input}
        className={s.title}
        rows={1}
        value={draft ?? entry.title}
        placeholder={tr('제목 없음')}
        aria-label={tr('제목')}
        readOnly={readOnly}
        spellCheck={false}
        onChange={(e) => change(e.target.value)}
        onBlur={() => run(finish())}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return
          const el = e.currentTarget
          if (e.key === 'Enter' || (e.key === 'ArrowDown' && el.selectionStart === el.value.length)) {
            e.preventDefault()
            run(finish())
            onEnter()
          } else if (e.key === 'Escape') el.blur()
        }}
      />
    </div>
  )
}

function Cover({ entry, readOnly }: { entry: Entry; readOnly: boolean }): ReactElement {
  const cover = entry.cover!
  const color = cover.startsWith('#')
  const { data: url, isSuccess } = useQuery({ queryKey: ['attachments', 'cover', entry.id, cover], queryFn: async () => (await api.attachments.resolve([cover], entry.id))[cover] ?? null, enabled: !color })
  return (
    <div className={s.cover} data-color={color} style={color ? { background: `color-mix(in srgb, ${cover} 42%, var(--bg))` } : undefined}>
      {url && <img src={url} alt="" />}
      {!color && isSuccess && !url && <span className={s.coverMissing}>{tr('커버 이미지를 찾을 수 없습니다')}</span>}
      {!readOnly && (
        <div className={s.coverTools}>
          <CoverPicker entry={entry} trigger={<button type="button">{tr('커버 바꾸기')}</button>} />
          <button type="button" onClick={() => run(api.entries.update(entry.id, { cover: null }))}>{tr('제거')}</button>
        </div>
      )}
    </div>
  )
}
function CoverPicker({ entry, trigger }: { entry: Entry; trigger: ReactElement }): ReactElement {
  const [open, setOpen] = useState(false)
  return (
    <Popover trigger={trigger} open={open} onOpenChange={setOpen} width={296} className={s.coverPop}>
      {open && <CoverPanel entry={entry} onDone={() => setOpen(false)} />}
    </Popover>
  )
}
const IMAGES = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'avif']
function CoverPanel({ entry, onDone }: { entry: Entry; onDone: () => void }): ReactElement {
  const { data: files = [] } = useAttachments(entry.id)
  const pick = (cover: string): void => { run(api.entries.update(entry.id, { cover })); onDone() }
  const upload = async (): Promise<void> => {
    const paths = await api.app.pickFile({ title: tr('커버 이미지 선택'), extensions: IMAGES })
    if (!paths.length) return
    const [a] = await api.attachments.addFiles(entry.id, paths.slice(0, 1))
    if (a) pick(a.ref)
  }
  const images = files.filter((f) => f.isImage && f.url)
  return (
    <>
      <h4>{tr('색')}</h4>
      <div className={s.coverColors}>{COLORS.map((c) => <button key={c.value} type="button" aria-label={tr('{color} 커버', { color: tr(c.label) })} aria-pressed={entry.cover === c.value} style={{ background: `color-mix(in srgb, ${c.value} 42%, var(--bg))` }} onClick={() => pick(c.value)} />)}</div>
      {images.length > 0 && <><h4>{tr('첨부한 이미지')}</h4><div className={s.coverImages}>{images.slice(0, 9).map((f) => <button key={f.id} type="button" aria-label={f.fileName} title={f.fileName} onClick={() => pick(f.ref)}><img src={f.url!} alt="" loading="lazy" /></button>)}</div></>}
      <Button size="sm" icon={ImagePlus} onClick={() => run(upload())}>{tr('이미지 파일 선택')}</Button>
    </>
  )
}

function Children({ entry, readOnly }: { entry: Entry; readOnly: boolean }): ReactElement | null {
  const { data } = useEntries({ parentId: entry.id, sort: 'manual', archived: 'include' })
  if (!data?.length || data.some((c) => c.parentId !== entry.id)) return null
  return (
    <section className={s.children} aria-label={tr('하위 기록')}>
      <h2>{tr('하위 기록')}</h2>
      {data.map((c) => (
        <button key={c.id} type="button" onClick={(e) => openEntry(c.id, e)} onAuxClick={(e) => { if (e.button === 1) openEntry(c.id, e) }}>
          <MarkIcon mark={{ icon: FileText, emoji: c.icon }} />
          <span className="truncate">{titleOf(c.title)}</span>
          {c.taskTotal > 0 && <small>{c.taskDone}/{c.taskTotal}</small>}
        </button>
      ))}
      {!readOnly && <button type="button" className={s.faint} onClick={() => run(createEntry({ parentId: entry.id, projectId: entry.projectId }))}><Plus size={15} /><span>{tr('하위 기록 추가')}</span></button>}
    </section>
  )
}
