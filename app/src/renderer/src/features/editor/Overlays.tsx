/** 편집기 위에 뜨는 것들: 자동 완성, 서식 막대, 블록 손잡이, 표·이미지 막대, 작은 편집 창 */
import { CalendarSearch,AlignCenter, AlignLeft, AlignRight, Check, Contrast, CopyPlus, ExternalLink, GripVertical, Highlighter,
  Images, Link2, MoveDown, MoveUp, Pencil, Plus, Repeat2, Scaling, Trash2, 
} from 'lucide-react'
import { NodeSelection, TextSelection } from '@tiptap/pm/state'
import type { EditorView } from '@tiptap/pm/view'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent, type ReactElement, } from 'react'
import { api } from '../../lib/api'
import { reallyMoved } from '../../lib/hover'
import { usePeople, } from '../../lib/queries'
import { toast, toastError } from '../../lib/toast'
import { Dot, IconButton, Input, Menu, Popover, type MenuItem } from '../../ui'
import { annotateImage, canAnnotate, editPicture } from '../tools'
import { closest, deleteBlock, duplicateBlock, moveBlock, turnBlock, unitAt, } from './commands'
import { CALLOUTS } from './engine'
import { atItems, blockItems, dueItems, filterSlash, slashItems, tagItems, wikiItems, type Item } from './items'
import { isRemote, languageOf, LANGUAGES, } from './render'
import { KINDS, Float, Ghost, keep, type OverlayProps, } from './Float'
import type { Rich } from './rich'
import { readLine } from './task-words'
import type { SuggestQuery, } from './ui'
import { openFile, setAttrs } from './views'
import s from './editor.module.css'
import { canPlanPicture, ImageMenu, pictureToPlan } from './ImageMenu'
import { named, tr, } from '../../../../shared/i18n'

// ── 자동 완성 ──
const NONE: Item[] = []
const NOBODY: string[] = []
interface Listed {
  items: Item[]
  /** items를 만든 검색어. 빠르게 치면 지금 친 글자보다 늦을 수 있다 */
  shown: string
  /** 기다리지 않고 만들 수 있는 목록이면 지금 만든다 */
  compute: (query: string) => Item[] | null
}
function useItems(q: SuggestQuery | null, { entryId, ui, rich }: Pick<OverlayProps, 'entryId' | 'ui' | 'rich'>): Listed {
  const [loaded, setLoaded] = useState<{ kind?: string; query: string; items: Item[] }>({ query: '', items: NONE })
  const kind = q?.kind
  const query = q?.query ?? ''
  const from = q?.from ?? 0
  // 메뉴가 열릴 때 한 번 만든다
  const slash = useMemo(() => (kind === 'slash' ? slashItems({ entryId, ui }) : []), [kind, entryId, ui])
  const inTask = !!q?.inTask
  const { data: people = NOBODY } = usePeople(inTask)
  const compute = useCallback((text: string): Item[] | null => {
    if (kind === 'slash') return filterSlash(slash, text)
    if (kind === 'due') return dueItems(text, readLine(rich.view.state, from))
    return kind === 'date' ? atItems(text, inTask ? people : NOBODY) : null
  }, [kind, slash, inTask, people, rich, from])
  const ready = useMemo(() => compute(query), [compute, query])
  useEffect(() => {
    if (kind !== 'wiki' && kind !== 'block' && kind !== 'tag') return
    let live = true
    const t = setTimeout(() => {
      const load = kind === 'wiki' ? wikiItems(query, entryId) : kind === 'block' ? blockItems(query) : tagItems(query, entryId)
      load.then((items) => live && setLoaded({ kind, query, items }), () => live && setLoaded({ kind, query, items: NONE }))
    }, 60)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [kind, query, entryId])
  if (ready) return { items: ready, shown: query, compute }
  return loaded.kind === kind ? { items: loaded.items, shown: loaded.query, compute } : { items: NONE, shown: '', compute }
}
function Suggest({ rich, ui, entryId }: OverlayProps): ReactElement | null {
  const q = ui((x) => x.suggest)
  const { items, shown, compute } = useItems(q, { rich, ui, entryId })
  const [index, setIndex] = useState(0)
  const list = useRef<HTMLDivElement>(null)
  const kind = q?.kind
  // 태그와 프로젝트는 정확히 같을 때만 미리 고른다. Enter로 줄을 바꾸려는 입력을 뺏지 않기 위해서다
  const typed = q?.query.toLowerCase()
  useEffect(() => setIndex(kind !== 'tag' ? 0 : items.findIndex((it) => !it.off && (it.exact ? it.exact(typed ?? '') : it.label.toLowerCase() === typed))), [items, kind, typed])
  const accept = (it: Item | undefined): void => {
    const now = ui.getState().suggest
    if (!it || !now) return
    const { view } = rich
    if (now.kind === 'slash') view.dispatch(view.state.tr.delete(now.from, now.to))
    ui.setState({ suggest: null })
    it.run(view, now)
    if (!ui.getState().popup) view.focus()
  }
  const live = useRef({ items, shown, compute, index, accept })
  live.current = { items, shown, compute, index, accept }
  useEffect(() => {
    if (!kind) return
    const onKey = (e: KeyboardEvent): boolean => {
      let { items: all, index: i } = live.current
      const now = ui.getState().suggest
      if (now && now.query !== live.current.shown) {
        // 화면이 아직 옛 검색어의 목록이면 그것을 고르지 않는다
        all = live.current.compute(now.query) ?? NONE
        i = 0
      }
      const go = live.current.accept
      if (!all.length) return false
      // 고를 수 없는 줄은 건너뛴다
      const usable = all.flatMap((it, n) => (it.off ? [] : [n]))
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && usable.length) {
        setIndex(e.key === 'ArrowDown' ? (usable.find((n) => n > i) ?? usable[0]!) : (usable.findLast((n) => n < i) ?? usable.at(-1)!))
        return true
      }
      // '#' 목록의 Tab은 고른 것이 없으면 첫 줄이다
      const at = i < 0 && e.key === 'Tab' && ui.getState().suggest?.kind === 'tag' ? usable[0] : i
      if ((e.key === 'Enter' || e.key === 'Tab') && !e.shiftKey && !e.metaKey && !e.ctrlKey && at !== undefined && all[at] && !all[at]!.off) {
        go(all[at])
        return true
      }
      return false
    }
    ui.setState({ onKey })
    return () => ui.setState({ onKey: null })
  }, [kind, ui])
  // scrollIntoView가 Promise를 돌려주므로 결과를 반환하지 않는다
  // biome-ignore lint/correctness/useExhaustiveDependencies: 고른 항목이 바뀔 때마다 따라간다
  useEffect(() => {
    void list.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' })
  }, [index])
  if (!q || !items.length) return null
  const at = q.from
  let group: string | undefined
  return (
    <Float place="bottom" gap={6} anchor={() => (at <= rich.view.state.doc.content.size ? rich.view.coordsAtPos(at) : null)} className={s.suggest}>
      <div ref={list} role="listbox" aria-label={kind === 'slash' ? tr('블록 넣기') : tr('자동 완성')} className={s.options} onMouseDown={keep}>
        {items.map((it, i) => {
          const head = it.group && it.group !== group ? it.group : null
          group = it.group
          const Icon = it.icon
          return (
            <div key={it.id} role="presentation">
              {head && <div className={s.group}>{head}</div>}
              {/* biome-ignore lint/a11y/useKeyWithClickEvents: 초점은 본문에 있고 키는 편집기가 처리한다 */}
              <div role="option" tabIndex={-1} aria-selected={i === index} aria-disabled={!!it.off} title={it.off} className={s.option} onMouseMove={(e) => { if (i !== index && !it.off && reallyMoved(e)) setIndex(i) }} onClick={() => { if (!it.off) accept(it) }}>
                <span className={s.optionIcon}>{it.color ? <Dot color={it.color} /> : it.emoji ? it.emoji : Icon && <Icon size={16} />}</span>
                <span className={s.optionLabel}>{it.label}</span>
                {it.keys ? <kbd className={s.optionKeys}>{it.keys}</kbd> : it.note && <span className={s.optionNote}>{it.note}</span>}
              </div>
            </div>
          )
        })}
      </div>
    </Float>
  )
}

async function annotate(view: EditorView, pos: number, entryId: string): Promise<void> {
  const dest = view.state.doc.nodeAt(pos)!.attrs['dest'] as string
  const nth = nthOf(view, pos)
  const got = await annotateImage(dest, entryId, (marks) => editPicture(dest, entryId, nth, marks))
  const now = view.isDestroyed ? shown.get(entryId) : view
  now?.focus()
  if (!got || got === 'replaced') return
  let at = -1
  now?.state.doc.descendants((n, p) => {
    if (n.type.name === 'image' && n.attrs['dest'] === dest && (at < 0 || Math.abs(p - pos) < Math.abs(at - pos))) at = p
  })
  if (!now || at < 0) toast(tr('그림이 본문에서 빠져 바꾸지 못했습니다. 주석을 단 그림은 첨부에 있습니다.'))
  else setAttrs(now, at, { dest: got.ref, raw: null })
}
/** 적은 모양이 달라도 같은 그림이면 같은 말로 */
function plainDest(dest: string): string {
  const raw = dest.trim().replace(/^<|>$/g, '').replace(/#snotion-width=\d+$/i, '').replace(/\s+=\d+x\d*$/, '').normalize('NFC')
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}
/** 같은 그림이 여럿이면 몇 번째인지 */
function nthOf(view: EditorView, pos: number): number {
  const same = plainDest(view.state.doc.nodeAt(pos)!.attrs['dest'] as string)
  let nth = 0
  view.state.doc.nodesBetween(0, pos, (n, p) => {
    if (p < pos && n.type.name === 'image' && plainDest(n.attrs['dest'] as string) === same) nth++
  })
  return nth
}
/** 그림 편집 창에서 연다. 저장하면 본문은 주 프로세스가 바꾼다 */
const openPicture = (view: EditorView, pos: number, entryId: string): Promise<void> =>
  editPicture(view.state.doc.nodeAt(pos)!.attrs['dest'] as string, entryId, nthOf(view, pos))
/** 기록마다 지금 떠 있는 편집기. 주석을 다는 동안 앱이 잠겼다 풀리면 편집기가 새로 열린다 */
const shown = new Map<string, EditorView>()
function ImageBar({ rich, ui, entryId, flush }: OverlayProps): ReactElement | null {
  ui((x) => x.tick)
  const popup = ui((x) => x.popup)
  const { view } = rich
  useEffect(() => {
    shown.set(entryId, view)
    return () => { if (shown.get(entryId) === view) shown.delete(entryId) }
  }, [view, entryId])
  const sel = view.state.selection
  const [alt, setAlt] = useState<string | null>(null)
  const pos = sel instanceof NodeSelection && sel.node.type.name === 'image' ? sel.from : -1
  // biome-ignore lint/correctness/useExhaustiveDependencies: 다른 이미지를 고르면 설명 입력을 닫는다
  useEffect(() => setAlt(null), [pos])
  // 고른 그림에서 Tab을 누르면 막대로 간다. 표 안에서는 다음 칸으로 가는 키라 그대로 둔다
  const bar = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const { dom } = view
    const on = (e: KeyboardEvent): void => {
      const { selection } = view.state
      if (e.key !== 'Tab' || e.shiftKey || !bar.current || closest(selection.$from, 'tableCell', 'tableHeader')) return
      e.preventDefault()
      e.stopPropagation()
      bar.current.querySelector<HTMLElement>('button:not(:disabled)')?.focus()
    }
    dom.addEventListener('keydown', on, true)
    return () => dom.removeEventListener('keydown', on, true)
  }, [view])
  if (pos < 0 || !view.editable || popup || !(sel instanceof NodeSelection)) return null
  const a = sel.node.attrs
  const el = view.nodeDOM(pos)
  if (!(el instanceof HTMLElement)) return null
  const set = (patch: Record<string, unknown>): void => {
    const tr = view.state.tr.setNodeMarkup(pos, null, { ...a, ...patch, raw: null })
    view.dispatch(tr.setSelection(NodeSelection.create(tr.doc, pos)))
  }
  return (
    <Float anchor={() => (el.isConnected ? (el.querySelector('img') ?? el).getBoundingClientRect() : null)} gap={6} className={s.bar}>
      <div
        ref={bar} role="toolbar" aria-label={tr('이미지')} className={s.barRow}
        onMouseDown={(e) => (e.target as Element).localName !== 'input' && e.preventDefault()}
        onKeyDown={(e) => { if (e.key === 'Escape' && alt === null) view.focus() }}
      >
        {alt === null ? (
          <>
            <IconButton icon={AlignLeft} label={tr('왼쪽')} active={!a['align']} onClick={() => set({ align: null })} />
            <IconButton icon={AlignCenter} label={tr('가운데')} active={a['align'] === 'center'} onClick={() => set({ align: 'center' })} />
            <IconButton icon={AlignRight} label={tr('오른쪽')} active={a['align'] === 'right'} onClick={() => set({ align: 'right' })} />
            <i className={s.barSep} />
            <IconButton icon={Scaling} label={tr('원래 크기')} disabled={!a['width'] && !a['height']} onClick={() => set({ width: null, height: null })} />
            <IconButton icon={Contrast} label={tr('어두운 화면에서 색 뒤집기')} active={!!a['invert']} onClick={() => set({ invert: !a['invert'] })} />
            <IconButton
              icon={Highlighter} label={canAnnotate(a['dest'] as string) ? tr('주석') : tr('주석 (PNG, JPG, WebP 첨부만)')} disabled={!canAnnotate(a['dest'] as string)}
              onClick={() => void annotate(view, pos, entryId).catch(toastError)}
            />
            <IconButton icon={Images} label={tr('그림 편집')} disabled={!canAnnotate(a['dest'] as string)} onClick={() => void openPicture(view, pos, entryId).catch(toastError)} />
            {canPlanPicture(a['dest'] as string) && (
              <IconButton icon={CalendarSearch} label={tr('일정으로')} onClick={() => void flush().then(() => pictureToPlan(a['dest'] as string, entryId)).catch(toastError)} />
            )}
            <IconButton icon={Pencil} label={tr('설명 바꾸기')} onClick={() => setAlt(a['alt'] as string)} />
            <IconButton icon={ExternalLink} label={tr('열기')} onClick={() => void (isRemote(a['dest'] as string) ? api.app.openExternal(a['dest'] as string) : openFile(a['dest'] as string)).catch(toastError)} />
            <IconButton icon={Trash2} label={tr('본문에서 빼기')} onClick={() => { view.dispatch(view.state.tr.deleteSelection()); view.focus() }} />
          </>
        ) : (
          <form className={s.inlineForm} onSubmit={(e) => { e.preventDefault(); set({ alt: alt.replace(/[[\]|\n]/g, ' ').trim() }); setAlt(null); view.focus() }}>
            <Input autoFocus value={alt} onChange={(e) => setAlt(e.target.value)} placeholder={tr('이미지 설명')} aria-label={tr('이미지 설명')} onKeyDown={(e) => { if (e.key === 'Escape') { setAlt(null); view.focus() } }} />
            <IconButton icon={Check} label={tr('적용')} type="submit" />
          </form>
        )}
      </div>
    </Float>
  )
}

// ── 작은 편집 창 ──
/** 가끔 여는 것이라 열 때 읽는다 */
const EditForm = lazy(() => import('./EditForms'))
function PopupHost({ rich, ui, flush, entryId }: OverlayProps): ReactElement | null {
  const popup = ui((x) => x.popup)
  if (!popup) return null
  const { view } = rich
  const close = (): void => {
    ui.setState({ popup: null })
    setTimeout(() => !ui.getState().popup && !view.isDestroyed && view.focus())
  }
  const onOpenChange = (o: boolean): void => void (!o && close())
  const ghost = <Ghost anchor={popup.anchor} />
  const form = <Suspense><EditForm p={popup} rich={rich} close={close} /></Suspense>
  if (popup.type === 'link') return <Popover open onOpenChange={onOpenChange} trigger={ghost} width={340}>{form}</Popover>
  if (popup.type === 'math') return <Popover key={popup.pos} open onOpenChange={onOpenChange} trigger={ghost} width={420}>{form}</Popover>
  if (popup.type === 'source') return <Popover open onOpenChange={onOpenChange} trigger={ghost} width={380}>{form}</Popover>
  if (popup.type === 'language') {
    const cur = languageOf((view.state.doc.nodeAt(popup.pos)?.attrs['info'] as string | undefined) ?? '')
    return <Menu open onOpenChange={onOpenChange} trigger={ghost} align="end" items={named(LANGUAGES.map(([id, label]) => ({ label, checked: id === cur, onSelect: () => setAttrs(view, popup.pos, { info: id }) })))} />
  }
  if (popup.type === 'callout') return <Menu open onOpenChange={onOpenChange} trigger={ghost} items={calloutItems(view, popup.pos)} />
  return <Menu open onOpenChange={onOpenChange} trigger={ghost} side="left" items={blockItemsMenu(rich, popup.pos, entryId, flush)} />
}
const calloutItems = (view: EditorView, pos: number): MenuItem[] =>
  Object.entries(CALLOUTS).map(([kind, c]) => ({ label: `${c.emoji}  ${tr(c.label)}`, checked: view.state.doc.nodeAt(pos)?.attrs['kind'] === kind, onSelect: () => setAttrs(view, pos, { kind }) }))

// ── 블록 손잡이 ──
function blockItemsMenu(rich: Rich, pos: number, entryId: string, flush: () => Promise<void>): MenuItem[] {
  const { view } = rich
  const node = view.state.doc.nodeAt(pos)
  if (!node) return []
  const name = node.type.name
  const convertible = ['paragraph', 'heading', 'listItem', 'blockquote', 'callout', 'codeBlock'].includes(name)
  const select = (): void => view.dispatch(view.state.tr.setSelection(TextSelection.near(view.state.doc.resolve(pos + 1))))
  return [
    ...(convertible ? [{ label: tr('바꾸기@@종류'), icon: Repeat2, children: KINDS.map(([k, label]) => ({ label: tr(label), onSelect: () => turnBlock(view, pos, k) })) }] : []),
    ...(name === 'callout' ? [{ label: tr('콜아웃 종류'), icon: Pencil, children: calloutItems(view, pos) }] : []),
    { label: tr('복제'), icon: CopyPlus, onSelect: () => duplicateBlock(view, pos) },
    { label: tr('블록 링크 복사'), icon: Link2, onSelect: () => void copyBlockLink(rich, pos, entryId, flush).catch(toastError) },
    { separator: true },
    { label: tr('위로 옮기기'), icon: MoveUp, shortcut: 'Alt+↑', onSelect: () => { select(); moveBlock(view, -1) } },
    { label: tr('아래로 옮기기'), icon: MoveDown, shortcut: 'Alt+↓', onSelect: () => { select(); moveBlock(view, 1) } },
    { separator: true },
    { label: tr('삭제'), icon: Trash2, danger: true, onSelect: () => deleteBlock(view, pos) }
  ]
}
/** ((id))를 복사한다. id는 저장된 본문에서 빈 줄로 나뉜 문단의 지문이다 (구버전과 같은 규칙) */
async function copyBlockLink(rich: Rich, pos: number, entryId: string, flush: () => Promise<void>): Promise<void> {
  await flush()
  const { doc } = rich.view.state
  const lines = rich.markdown().split('\n').map((l) => l.replace(/\r+$/, ''))
  let line = rich.lineAt(doc.resolve(pos).index(0))
  while (line < lines.length && !lines[line]!.trim()) line++
  let from = line
  while (from > 0 && lines[from - 1]!.trim()) from--
  let to = line
  while (to < lines.length && lines[to]!.trim()) to++
  const text = lines.slice(from, to).join('\n').trim()
  if (!text) throw new Error(tr('빈 블록에는 링크를 만들 수 없습니다.'))
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))
  const id = [...hash.slice(0, 3)].map((b) => b.toString(16).padStart(2, '0')).join('')
  if (!(await api.links.resolveBlock(id))) throw new Error(tr('블록 링크를 만들지 못했습니다. ({entryId})', { entryId: entryId.slice(0, 8) }))
  await api.clipboard.write({ text: `((${id}))` })
  toast(tr('블록 링크를 복사했습니다. 다른 기록에 붙여 넣으세요.'))
}
function BlockHandle({ rich, ui, root }: OverlayProps): ReactElement | null {
  const [at, setAt] = useState<{ pos: number; top: number } | null>(null)
  const menu = ui((x) => x.popup?.type === 'block')
  const grip = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const el = root.current!
    const { view } = rich
    let frame = 0
    const find = (y: number): void => {
      if (!view.editable || ui.getState().popup || view.dragging) return
      const box = view.dom.getBoundingClientRect()
      const pad = Number.parseFloat(getComputedStyle(view.dom).paddingRight) || 0
      // 블록은 모두 오른쪽 끝까지 닿으므로 그쪽에서 재면 가장 안쪽 블록이 잡힌다
      const hit = document.elementFromPoint(Math.min(box.right - pad - 3, innerWidth - 2), y)
      if (!hit || hit === view.dom || !view.dom.contains(hit)) return
      const u = unitAt(view.state.doc, view.posAtDOM(hit, 0))
      const dom = u && view.nodeDOM(u.pos)
      if (!u || !(dom instanceof HTMLElement)) return
      const first = dom.querySelector('p, h1, h2, h3, h4, h5, h6, pre, summary') ?? dom
      const line = Number.parseFloat(getComputedStyle(first).lineHeight) || 24
      const top = (dom.localName === 'li' || /^(?:p|h\d)$/.test(dom.localName) ? first.getBoundingClientRect().top + line / 2 : dom.getBoundingClientRect().top + 14) - 12 - el.getBoundingClientRect().top
      setAt((c) => (c?.pos === u.pos && Math.abs(c.top - top) < 1 ? c : { pos: u.pos, top }))
    }
    const move = (e: MouseEvent): void => {
      if (e.buttons || (grip.current?.parentElement?.contains(e.target as Node) ?? false)) return
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => find(e.clientY))
    }
    const hide = (): void => {
      if (!ui.getState().popup) setAt(null)
    }
    el.addEventListener('mousemove', move)
    el.addEventListener('mouseleave', hide)
    el.addEventListener('keydown', hide)
    return () => {
      cancelAnimationFrame(frame)
      el.removeEventListener('mousemove', move)
      el.removeEventListener('mouseleave', hide)
      el.removeEventListener('keydown', hide)
    }
  }, [rich, ui, root])
  if (!at || !rich.view.editable) return null
  const { view } = rich
  const node = view.state.doc.nodeAt(at.pos)
  if (!node) return null
  const add = (): void => {
    const empty = node.type.name === 'paragraph' && !node.content.size
    const { nodes } = view.state.schema
    const tr = view.state.tr
    let cursor = at.pos + 1
    if (!empty) {
      const end = at.pos + node.nodeSize
      const li = node.type.name === 'listItem'
      tr.insert(end, li ? nodes['listItem']!.create({ checked: node.attrs['checked'] === null ? null : ' ' }, nodes['paragraph']!.create()) : nodes['paragraph']!.create())
      cursor = end + (li ? 2 : 1)
    }
    view.dispatch(tr.setSelection(TextSelection.create(tr.doc, cursor)).scrollIntoView())
    view.focus()
    if (node.type.name !== 'listItem') view.dispatch(view.state.tr.insertText('/'))
  }
  const start = (e: DragEvent): void => {
    const sel = NodeSelection.create(view.state.doc, at.pos)
    view.dispatch(view.state.tr.setSelection(sel))
    const slice = sel.content()
    const { dom, text } = view.serializeForClipboard(slice)
    e.dataTransfer.clearData()
    e.dataTransfer.setData('text/html', dom.innerHTML)
    e.dataTransfer.setData('text/plain', text)
    e.dataTransfer.effectAllowed = 'copyMove'
    const el = view.nodeDOM(at.pos)
    if (el instanceof HTMLElement) e.dataTransfer.setDragImage(el, 0, 0)
    // ProseMirror가 놓을 때 원래 자리를 지우게 한다
    view.dragging = { slice, move: true, node: sel } as unknown as typeof view.dragging
  }
  const open = (): void => {
    view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, at.pos)))
    ui.setState({ popup: { type: 'block', pos: at.pos, anchor: () => grip.current?.getBoundingClientRect() ?? null } })
  }
  return (
    <div className={s.handle} data-open={menu} style={{ '--y': `${at.top}px` } as CSSProperties} contentEditable={false}>
      <button type="button" className={s.handleButton} aria-label={tr('아래에 블록 추가')} title={tr('아래에 추가')} onMouseDown={keep} onClick={add}><Plus size={16} /></button>
      <button ref={grip} type="button" className={s.handleButton} data-grip aria-label={tr('블록 메뉴')} title={tr('끌어서 옮기기 · 눌러서 메뉴')} draggable onClick={open} onDragStart={start} onDragEnd={() => { view.dragging = null; setAt(null) }}><GripVertical size={16} /></button>
    </div>
  )
}

/** 첫 화면을 늦추지 않게 편집기가 뜬 뒤에 읽는다 */
const Bars = lazy(() => import('./Bars'))
export function Overlays(p: OverlayProps): ReactElement {
  return (
    <>
      <BlockHandle {...p} />
      <Suggest {...p} />
      <Suspense><Bars {...p} /></Suspense>
      <ImageBar {...p} />
      <ImageMenu view={p.rich.view} entryId={p.entryId} flush={p.flush} />
      <PopupHost {...p} />
    </>
  )
}
