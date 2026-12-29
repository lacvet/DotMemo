/** 편집기 공개 표면. 다른 모듈은 이 파일에서만 가져온다. */
import { tr } from '../../../../shared/i18n'
import { CircleAlert } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactElement } from 'react'
import { create } from 'zustand'
import { spotLine } from '../../../../shared/spot'
import type { Entry } from '../../../../shared/types'
import { api } from '../../lib/api'
import { queryClient, useEntry, useSettings, useSnippets } from '../../lib/queries'
import { useCommand } from '../../lib/shortcuts'
import type { OpenTrack } from '../../lib/line-track'
import { useUi } from '../../lib/store'
import { toast, toastError } from '../../lib/toast'
import { Button } from '../../ui'
import { insertMd } from './commands'
import { FindBar, visibleWord } from './FindBar'
import { commandOf, runEditorCommand, type KeyContext } from './input'
import { linkAt } from './commands'
import { LinkPreview } from './LinkPreview'
import { rangeRect } from './Float'
import type { Held } from './hold'
import { Overlays } from './Overlays'
import { Rich } from './rich'
import { flushAll, openSession, type Session } from './session'
import type { Source } from './source'
import type { Track } from './track'
import { createUi } from './ui'
import './prose.css'
import s from './editor.module.css'

export { MarkdownView } from './MarkdownView'

export interface TocItem {
  id: string
  level: number
  text: string
}
export interface EntryEditorProps {
  entryId: string
  /** 분할/별도 창 등 동시에 여러 개가 떠 있을 수 있다 */
  readOnly?: boolean
  autoFocus?: boolean
  /** 이 기록을 열면서 정한 자리로 간다. 나란히 보는 두 번째 칸에서는 끈다 */
  goToSpot?: boolean
  /** 저장 상태가 바뀔 때마다 부른다. 충돌은 저장되지 않은 상태이므로 'error'로 알린다 */
  onSaveState?: (state: 'saved' | 'dirty' | 'saving' | 'error') => void
  /** 본문의 줄을 따라가는 통로를 여는 법. 편집기를 바꿀 때마다 새것을 준다 */
  onTrack?: (open: OpenTrack | null) => void
}

// ── 떠 있는 편집기 ──
interface Live {
  entryId: string
  root: HTMLElement
  headings: () => (TocItem & { pos: number })[]
  jump: (pos: number) => void
  top: (pos: number) => number | null
  insert: (markdown: string) => boolean
  editor: Rich | Source
}
/** 마지막에 쓴 편집기가 맨 뒤에 온다. 명령과 목차는 그 편집기를 따른다 */
const useLive = create<{ list: Live[]; toc: Record<string, { items: TocItem[]; activeId: string | null }> }>()(() => ({ list: [], toc: {} }))
const liveOf = (id: string): Live | undefined => useLive.getState().list.findLast((x) => x.entryId === id)
const EMPTY: { items: TocItem[]; activeId: string | null } = { items: [], activeId: null }

/** 본문 편집기. 자동 저장·초안·첨부 붙여넣기까지 스스로 처리한다. 제목은 셸의 EntryPage가 담당 */
export function EntryEditor({ entryId, readOnly, autoFocus, goToSpot, onSaveState, onTrack }: EntryEditorProps): ReactElement {
  const { data: entry, error, refetch, isFetching } = useEntry(entryId)
  if (error && !entry)
    return (
      <div className={s.failed} role="alert">
        {tr('본문을 불러오지 못했습니다.')} <Button size="sm" onClick={() => void refetch()}>{tr('다시 시도')}</Button>
      </div>
    )
  if (!entry) return <div className={s.loading} aria-busy />
  return <Body key={entryId} entry={entry} readOnly={!!readOnly} autoFocus={!!autoFocus} goToSpot={!!goToSpot && !isFetching} onSaveState={onSaveState} onTrack={onTrack} />
}

// ── 원문 편집기 ──
/** CodeMirror는 크므로 원문으로 볼 때 읽는다 */
let SourceEditor: typeof Source | undefined
/** 지금 그릴 편집기. 원문 편집기를 읽는 동안에는 보던 편집기를 그대로 두고, 처음이면 null */
function useMode(wanted: boolean): 'rich' | 'source' | null {
  const [, loaded] = useState(false)
  const last = useRef<'rich' | 'source' | null>(null)
  const missing = wanted && !SourceEditor
  useEffect(() => {
    if (!missing) return
    let here = true
    import('./source').then(
      (m) => { SourceEditor = m.Source; if (here) loaded(true) },
      () => { useUi.getState().set({ sourceMode: false }); toastError(new Error(tr('원문 편집기를 열지 못했습니다.'))) }
    )
    return () => { here = false }
  }, [missing])
  if (!missing) last.current = wanted ? 'source' : 'rich'
  return last.current
}

function Body({ entry, readOnly, autoFocus, goToSpot, onSaveState, onTrack }: { entry: Entry; readOnly: boolean; autoFocus: boolean; goToSpot: boolean } & Pick<EntryEditorProps, 'onSaveState' | 'onTrack'>): ReactElement {
  const entryId = entry.id
  const settings = useSettings()
  const { data: snippets = {} } = useSnippets()
  const { readingMode, sourceMode, typewriter, paragraphFocus } = useUi()
  const mode = useMode(sourceMode)
  const fixed = entry.isLocked || !!entry.deletedAt
  const editable = !readOnly && !readingMode && !fixed
  const wrap = settings['editor_word_wrap'] !== 'false'
  const spellcheck = settings['v5_spellcheck'] === 'true'
  const tabSize = Number(settings['editor_tab_size']) || 4

  const root = useRef<HTMLDivElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const [ui] = useState(createUi)
  const [session, setSession] = useState<Session | null>(null)
  const [rich, setRich] = useState<Rich | null>(null)
  const [source, setSource] = useState<Source | null>(null)
  const place = useRef<{ line: number; focus: boolean } | null>(null)
  const active = useLive((x) => x.list.at(-1)?.root === root.current && !!root.current)

  // 편집기 안에서 늘 최신 값을 읽게 한다
  const now = useRef({ settings, snippets, fixed, readOnly, readingMode, paragraphFocus, editable, command: (_id: string): boolean => false })
  Object.assign(now.current, { settings, snippets, fixed, readOnly, readingMode, paragraphFocus, editable })

  const tellTrack = useRef(onTrack)
  tellTrack.current = onTrack
  const flush = useCallback(async (): Promise<void> => {
    await session?.save()
  }, [session])

  // ── 화면 만들기 ──
  // biome-ignore lint/correctness/useExhaustiveDependencies: entry.content는 처음 한 번만 쓴다. 이후의 변화는 아래 incoming이 받는다
  useLayoutEffect(() => {
    if (!mode) return
    const el = host.current!
    const fresh = queryClient.getQueryData<Entry | null>(['entry', entryId])
    const sess = openSession(entryId, fresh?.content ?? entry.content)
    const keys: KeyContext = { settings: () => now.current.settings, snippets: () => now.current.snippets, command: (id) => now.current.command(id) }
    const text = sess.content
    const onChange = (): void => sess.changed()
    const onBlur = (): void => void sess.save().catch(() => {})
    const saved = (): boolean => sess.settled
    const box = root.current!
    /** 열기 전에는 없다. 연 때의 본문에서 시작하므로 그 전의 일은 몰라도 된다 */
    let track: Track | undefined
    let open: OpenTrack
    let kill: () => void
    let live: Live
    let line: () => number
    let focused: () => boolean
    if (mode === 'source') {
      const src = new SourceEditor!({ element: el, editable: now.current.editable, wrap: now.current.settings['editor_word_wrap'] !== 'false', tabSize: Number(now.current.settings['editor_tab_size']) || 4, spellcheck: false, keys, onChange, onBlur }, text)
      open = () => import('./track-source').then((m) => (track ??= new m.SourceTrack(src, box, saved)))
      sess.attach({ read: () => src.text(), write: (t) => { src.load(t); track?.loaded(t) }, composing: () => src.view.composing, taken: (t) => track?.taken(t), stored: (t) => track?.stored(t) })
      live = {
        entryId, root: root.current!, headings: () => src.headings(),
        jump: (pos) => { src.toLine(pos); src.view.focus() },
        top: (pos) => src.view.coordsAtPos(src.view.state.doc.line(Math.min(pos + 1, src.view.state.doc.lines)).from)?.top ?? null,
        insert: (md) => { src.insert(md); return true },
        editor: src
      }
      line = () => src.line()
      focused = () => src.view.hasFocus
      kill = () => { src.destroy(); setSource(null) }
      if (place.current) src.toLine(place.current.line)
      if (place.current?.focus) src.view.focus()
      setSource(src)
    } else {
      let ready = false
      const r = new Rich({
        element: el, ui, entryId, editable: now.current.editable, keys,
        canToggle: () => !now.current.fixed && (!now.current.readOnly || now.current.readingMode),
        paragraphFocus: () => now.current.paragraphFocus,
        onChange: () => ready && onChange(), onBlur
      }, text)
      ready = true
      open = () => import('./track').then((m) => (track ??= new m.RichTrack(r, box, saved)))
      sess.attach({
        read: () => r.markdown(), write: (t) => { ready = false; r.load(t); ready = true; track?.loaded(t) }, composing: () => r.view.composing, taken: (t) => track?.taken(t), stored: (t) => track?.stored(t)
      })
      live = {
        entryId, root: root.current!, headings: () => r.headings(), jump: (pos) => r.jump(pos),
        top: (pos) => { const n = r.view.nodeDOM(pos); return n instanceof HTMLElement ? n.getBoundingClientRect().top : null },
        insert: (md) => { insertMd(r.view, md); r.view.focus(); return true },
        editor: r
      }
      line = () => r.line()
      focused = () => r.view.hasFocus()
      kill = () => { r.destroy(); setRich(null) }
      if (place.current) r.toLine(place.current.line)
      if (place.current?.focus) r.view.focus()
      setRich(r)
    }
    setSession(sess)
    tellTrack.current?.(open)
    // 이미 쓰고 있는 편집기보다 앞에 두지 않는다
    useLive.setState((x) => ({ list: document.activeElement && x.list.some((l) => l.root.contains(document.activeElement)) ? [live, ...x.list] : [...x.list, live] }))
    const compositionend = (): void => void setTimeout(() => sess.composed())
    el.addEventListener('compositionend', compositionend)
    return () => {
      place.current = { line: line(), focus: focused() }
      el.removeEventListener('compositionend', compositionend)
      useLive.setState((x) => ({ list: x.list.filter((l) => l !== live) }))
      tellTrack.current?.(null)
      sess.detach()
      kill()
    }
  }, [entryId, mode, ui])

  useEffect(() => session?.incoming(entry.content), [session, entry.content])
  const tellState = useRef(onSaveState)
  tellState.current = onSaveState
  useEffect(() => {
    if (!session) return
    let last = ''
    const tell = (): void => {
      const { status } = session.store.getState()
      const state = status === 'conflict' ? 'error' : status
      if (state === last) return
      last = state
      tellState.current?.(state)
    }
    tell()
    return session.store.subscribe(tell)
  }, [session])
  useEffect(() => {
    if (rich) {
      rich.editor.setEditable(editable, false)
      rich.view.dispatch(rich.view.state.tr)
    }
    source?.configure({ editable, wrap, tabSize, spellcheck })
  }, [rich, source, editable, wrap, tabSize, spellcheck])
  // biome-ignore lint/correctness/useExhaustiveDependencies: 단락 포커스를 켜고 끌 때 장식을 다시 그린다
  useEffect(() => { rich?.view.dispatch(rich.view.state.tr) }, [rich, paragraphFocus])
  // biome-ignore lint/correctness/useExhaustiveDependencies: 처음 뜰 때만 초점을 준다
  useEffect(() => {
    if (autoFocus && editable) rich?.view.focus()
  }, [rich])

  // ── 찾은 자리로 가기 ──
  const spot = useUi((x) => (goToSpot ? x.spots[entryId] : undefined))
  useEffect(() => {
    if (!spot || !(rich || source)) return
    useUi.getState().aim(entryId)
    const seed = spot.kind === 'find' && visibleWord(rich, source, spot.words)
    if (seed) return ui.setState({ find: { replace: false, seed, at: Date.now(), first: true } })
    // 콜아웃 제목이나 링크 주소처럼 찾기 막대가 찾지 못하는 곳은 그 줄로 간다
    const line = spotLine(rich ? rich.markdown() : source!.text(), spot)
    if (line !== null) return (rich ?? source)!.showLine(line)
    scroller(root.current)?.scrollTo({ top: 0 })
  }, [spot, rich, source, entryId, ui])

  // ── 지금 쓰는 편집기 ──
  useEffect(() => {
    const el = root.current!
    const front = (): void => {
      const { list } = useLive.getState()
      const me = list.find((l) => l.root === el)
      if (me && list.at(-1) !== me) useLive.setState({ list: [...list.filter((l) => l !== me), me] })
    }
    el.addEventListener('focusin', front)
    el.addEventListener('pointerdown', front)
    return () => {
      el.removeEventListener('focusin', front)
      el.removeEventListener('pointerdown', front)
    }
  }, [])

  // ── 명령 ──
  const openFind = (replace: boolean): boolean => {
    const sel = rich ? rich.view.state.doc.textBetween(rich.view.state.selection.from, rich.view.state.selection.to, '\n') : (source?.view.state.sliceDoc(source.view.state.selection.main.from, source.view.state.selection.main.to) ?? '')
    ui.setState({ find: { replace, seed: sel.includes('\n') || sel.length > 200 ? '' : sel, at: Date.now() } })
    return true
  }
  const command = (id: string): boolean => {
    if (id === 'find' || id === 'replace') return openFind(id === 'replace')
    if (!editable) return false
    if (rich) {
      if (id !== 'link') return runEditorCommand(rich.view, id)
      const { from, to, empty } = rich.view.state.selection
      // 고른 글자가 없으면 다른 곳에서 쓸 수 있게 넘긴다
      if (empty || rich.view.state.selection.$from.parent.type.spec.code) return false
      ui.setState({ popup: { type: 'link', from, to, href: linkAt(rich.view.state)?.href ?? '', anchor: () => rangeRect(rich.view, from, to) } })
      return true
    }
    if (!source) return false
    const mark = { bold: '**', italic: '*', strikethrough: '~~', code: '`' }[id]
    if (mark) source.wrapWith(mark)
    else if (id === 'link' && !source.view.state.selection.main.empty) {
      const { from, to } = source.view.state.selection.main
      const label = source.view.state.sliceDoc(from, to)
      source.view.dispatch({ changes: { from, to, insert: `[${label}](https://)` }, selection: { anchor: from + label.length + 3, head: from + label.length + 11 } })
    } else return false
    return true
  }
  now.current.command = command
  const by = (id: string) => (): void => {
    const view = rich?.view ?? source?.view
    view?.focus()
    if (id === 'undo' || id === 'redo') {
      if (rich) runEditorCommand(rich.view, id)
      else source?.history(id)
    } else command(id)
  }
  useCommand('save', async () => {
    await flushAll()
    toast(tr('저장했습니다.'))
  }, active)
  useCommand('find', by('find'), active)
  useCommand('replace', by('replace'), active)
  useCommand('bold', by('bold'), active && editable)
  useCommand('italic', by('italic'), active && editable)
  useCommand('strikethrough', by('strikethrough'), active && editable)
  useCommand('code', by('code'), active && editable)
  useCommand('link', by('link'), active && editable)
  useCommand('undo', by('undo'), active && editable)
  useCommand('redo', by('redo'), active && editable)
  useCommand('typewriter_mode', () => useUi.getState().set({ typewriter: !typewriter }), active)
  useCommand('paragraph_focus', () => useUi.getState().set({ paragraphFocus: !paragraphFocus }), active)
  useCommand('word_wrap', async () => {
    await api.settings.set('editor_word_wrap', String(!wrap))
    toast(wrap ? tr('자동 줄바꿈을 껐습니다. 원문 편집과 코드 블록에 적용됩니다.') : tr('자동 줄바꿈을 켰습니다.'))
  }, active)
  // 본문 밖에 초점이 있어도 찾기는 열린다
  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.defaultPrevented || e.isComposing || (e.target instanceof Element && e.target.closest('[role=dialog], .prose, .cm-editor'))) return
      const id = commandOf(e, now.current.settings)
      if (id !== 'find' && id !== 'replace') return
      e.preventDefault()
      now.current.command(id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active])

  useToc_(rich, source, entryId, ui, root)
  useTypewriter(rich, source, typewriter && editable, ui, root)

  const size = Number(settings['editor_font_size']) || 14
  const zoom = Number(settings['v5_body_zoom']) || 100
  useWheelZoom(root, size, zoom)
  const style = useMemo(() => {
    const font = settings['editor_font']?.trim()
    return { '--editor-font': font && font !== 'Segoe UI' ? `"${font.replace(/["\\;]/g, '')}", var(--font-ui)` : 'var(--font-ui)', '--editor-size': `${(size * zoom) / 100}px`, '--tab': tabSize } as CSSProperties
  }, [settings, tabSize, size, zoom])
  return (
    <div ref={root} className={s.root} style={style} spellCheck={spellcheck} data-wrap={wrap} data-reading={!editable} data-typewriter={typewriter && editable} data-focus={paragraphFocus && editable}>
      {session && <Notice session={session} />}
      <FindBar rich={rich} source={source} ui={ui} editable={editable} />
      <div ref={host} className={mode === 'source' ? s.source : s.host} />
      {rich && <Overlays rich={rich} ui={ui} root={root} entryId={entryId} flush={flush} />}
      <LinkPreview root={root} entryId={entryId} />
    </div>
  )
}

/** 저장 실패와 충돌을 알린다 */
function Notice({ session }: { session: Session }): ReactElement | null {
  const { status, error, draftFailed } = session.store()
  const [busy, setBusy] = useState(false)
  const run = (f: () => Promise<void>) => (): void => {
    setBusy(true)
    f().catch(toastError).finally(() => setBusy(false))
  }
  if (status === 'error')
    return (
      <div className={s.notice} role="alert" data-kind="error">
        <CircleAlert size={16} />
        <span>{draftFailed ? tr('저장하지 못했습니다. 초안도 남기지 못했으니 앱을 끄기 전에 본문을 복사해 두세요.') : tr('저장하지 못했습니다. 쓴 내용은 초안으로 남겨 두었습니다.')}<small>{error}</small></span>
        <Button size="sm" variant="ghost" onClick={run(async () => { await api.clipboard.write({ text: session.content }).catch(() => navigator.clipboard.writeText(session.content)); toast(tr('본문을 복사했습니다.')) })}>{tr('본문 복사')}</Button>
        <Button size="sm" disabled={busy} onClick={run(() => session.save())}>{tr('다시 저장')}</Button>
      </div>
    )
  if (status !== 'conflict') return null
  return (
    <div className={s.notice} role="alert" data-kind="conflict">
      <CircleAlert size={16} />
      <span>{tr('이 기록이 다른 곳에서도 바뀌었습니다.')}<small>{tr('고르지 않은 쪽은 버전 기록에 남습니다.')}</small></span>
      <Button size="sm" disabled={busy} onClick={run(() => session.resolve('theirs'))}>{tr('바뀐 본문 불러오기')}</Button>
      <Button size="sm" variant="primary" disabled={busy} onClick={run(() => session.resolve('mine'))}>{tr('내 편집 저장')}</Button>
    </div>
  )
}

function scroller(el: HTMLElement | null): HTMLElement | null {
  for (let p = el?.parentElement; p; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY)) return p
  return null
}
/** Ctrl(맥은 ⌘)을 누른 채 휠을 굴리면 본문만 커지고 작아진다. 터치패드로 벌리는 것도 Ctrl을 누른 휠로 온다 */
function useWheelZoom(root: { current: HTMLElement | null }, size: number, zoom: number): void {
  const now = useRef({ size, zoom })
  now.current = { size, zoom }
  useEffect(() => {
    const box = scroller(root.current)
    if (!box) return
    let moved = -1000
    const on = (e: WheelEvent): void => {
      // 화면을 옮기던 관성이 남아 있을 때 키를 누르면 크기까지 바뀐다. 멈춘 뒤에 굴린 것만 받는다
      const plain = !e.ctrlKey && !e.metaKey
      const rolling = e.timeStamp - moved < 120
      if (plain || rolling) moved = e.timeStamp
      if (plain || e.defaultPrevented) return
      e.preventDefault()
      if (!rolling) void import('./body-zoom').then((m) => m.wheelZoom(e, box, now.current.size, now.current.zoom))
    }
    box.addEventListener('wheel', on, { passive: false })
    return () => box.removeEventListener('wheel', on)
  }, [root])
}
function useToc_(rich: Rich | null, source: Source | null, entryId: string, ui: ReturnType<typeof createUi>, root: { current: HTMLElement | null }): void {
  useEffect(() => {
    const me = useLive.getState().list.find((l) => l.root === root.current)
    if (!me) return
    let heads: (TocItem & { pos: number })[] = []
    let timer = 0
    let frame = 0
    let doc: unknown
    const box = scroller(root.current)
    const publish = (): void => {
      if (liveOf(entryId) !== me) return
      const line = (box?.getBoundingClientRect().top ?? 0) + 96
      // 화면 위쪽 기준선을 지난 마지막 제목
      let lo = 0
      let hi = heads.length
      while (lo < hi) {
        const mid = (lo + hi) >> 1
        if ((me.top(heads[mid]!.pos) ?? Infinity) <= line) lo = mid + 1
        else hi = mid
      }
      const activeId = heads[lo - 1]?.id ?? heads[0]?.id ?? null
      const cur = useLive.getState().toc[entryId]
      const same = cur?.items.length === heads.length && cur.items.every((x, i) => x.text === heads[i]!.text && x.level === heads[i]!.level)
      if (same && cur.activeId === activeId) return
      useLive.setState((x) => ({ toc: { ...x.toc, [entryId]: { items: same ? cur.items : heads.map(({ id, level, text }) => ({ id, level, text })), activeId } } }))
    }
    const read = (): void => {
      heads = me.headings()
      publish()
    }
    const later = (): void => {
      const d = rich?.view.state.doc ?? source?.view.state.doc
      if (d === doc) return
      doc = d
      clearTimeout(timer)
      timer = window.setTimeout(read, 250)
    }
    const onScroll = (): void => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(publish)
    }
    doc = rich?.view.state.doc ?? source?.view.state.doc
    read()
    const off = ui.subscribe(later)
    const poll = source ? window.setInterval(later, 500) : 0
    box?.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      off()
      clearInterval(poll)
      clearTimeout(timer)
      cancelAnimationFrame(frame)
      box?.removeEventListener('scroll', onScroll)
      if (!liveOf(entryId)) useLive.setState((x) => ({ toc: Object.fromEntries(Object.entries(x.toc).filter(([k]) => k !== entryId)) }))
    }
  }, [rich, source, entryId, ui, root])
}
/** 커서 줄을 화면 가운데쯤에 둔다 */
function useTypewriter(rich: Rich | null, source: Source | null, on: boolean, ui: ReturnType<typeof createUi>, root: { current: HTMLElement | null }): void {
  useEffect(() => {
    if (!on) return
    const box = scroller(root.current)
    let frame = 0
    let head = -1
    const center = (): void => {
      const at = rich ? rich.view.state.selection.head : (source?.view.state.selection.main.head ?? 0)
      if (!box || ui.getState().selecting || (head === at && rich)) return
      head = at
      const c = rich ? rich.view.coordsAtPos(at) : source?.view.coordsAtPos(at)
      const r = box.getBoundingClientRect()
      if (c) box.scrollTop += c.top - (r.top + r.height * 0.42)
    }
    const later = (): void => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(center)
    }
    later()
    const off = ui.subscribe(later)
    const el = root.current
    el?.addEventListener('keyup', later)
    return () => {
      off()
      cancelAnimationFrame(frame)
      el?.removeEventListener('keyup', later)
    }
  }, [rich, source, on, ui, root])
}

/** 저장되지 않은 변경을 즉시 저장. 탭 닫기·창 닫기·내보내기 전에 호출. 저장하지 못하면 reject */
export const flushEditors = (): Promise<void> => flushAll()
/** 활성 편집기의 목차 */
export function useToc(entryId: string): { items: TocItem[]; activeId: string | null; jump: (id: string) => void } {
  const { items, activeId } = useLive((x) => x.toc[entryId] ?? EMPTY)
  const jump = useCallback((id: string): void => {
    const me = liveOf(entryId)
    const h = me?.headings().find((x) => x.id === id)
    if (me && h) me.jump(h.pos)
  }, [entryId])
  return { items, activeId, jump }
}
/** 이 상자 안의 편집기. 아직 뜨지 않았으면 undefined. 보던 자리를 남기고 되찾을 때 쓴다 */
export const editorIn = (box: HTMLElement): Live['editor'] | undefined => useLive.getState().list.find((l) => box.contains(l.root))?.editor
export { attachFailed, attachPaths } from './clipboard'
/** 고른 글을 쥐고 있다가 그 자리에 넣는다. 편집기가 떠 있지 않으면 null */
export async function holdEditor(entryId: string): Promise<Held | null> {
  const e = liveOf(entryId)?.editor
  if (!e) return null
  const m = await import('./hold')
  return e instanceof Rich ? m.holdRich(e) : m.holdSource(e)
}
export type { Held, PutWhere } from './hold'
/** 활성 편집기에 Markdown 삽입 */
export function insertMarkdown(entryId: string, markdown: string): boolean {
  return liveOf(entryId)?.insert(markdown) ?? false
}
