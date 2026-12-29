/** 고른 글이나 커서를 따라 뜨는 막대: 서식, 링크, 표 */
import {
  ALargeSmall, AlignCenter, AlignLeft, AlignRight, ArrowDownAZ, ArrowDownToLine, ArrowLeftToLine, ArrowRightToLine, ArrowUpAZ, ArrowUpToLine, Baseline, Bold, ChevronDown, Code, Copy, ExternalLink, FolderOpen, Highlighter,Italic, Link, Link2Off, Pencil, RemoveFormatting, Strikethrough, Sheet, Table2, Trash2, Underline, Sparkles
} from 'lucide-react'
import { NodeSelection, TextSelection } from '@tiptap/pm/state'
import { CellSelection } from '@tiptap/pm/tables'
import type { EditorView } from '@tiptap/pm/view'
import { type KeyboardEvent as KeyEvent, type RefObject, useEffect, useRef, useState, type ReactElement } from 'react'
import { useQuery } from '@tanstack/react-query'
import { shortcutOf } from '../../../../shared/commands'
import { isFileLink } from '../../../../shared/file-link'
import { api } from '../../lib/api'
import { copyPlace, openFileLink, placeText } from '../../lib/file-link'
import { useSettings } from '../../lib/queries'
import { runCommand } from '../../lib/shortcuts'
import { toast, toastError } from '../../lib/toast'
import { IconButton, Menu, type MenuItem } from '../../ui'
import { allText, applyMark, applyStyle, clearMarks, closest, htmlMark, kindOf, linkAt, setLink, sizeOf, tableOps, turnInto, } from './commands'
import { Float, KINDS, keep, type OverlayProps, rangeRect } from './Float'
import { textBlocks } from './turn-many'
import type { Anchor, } from './ui'
import s from './editor.module.css'
import { type Msg, named, tr, trLater } from '../../../../shared/i18n'

// ── 서식 막대 ──
/** 구버전 화면과 같은 색을 쓴다. 본문에 저장되는 값이라 테마 변수를 쓰지 않는다 */
const COLORS: [Msg, string][] = [[trLater('빨강'), '#e04040'], [trLater('주황'), '#d97706'], [trLater('초록'), '#38b260'], [trLater('파랑'), '#389af0'], [trLater('보라'), '#a050d0'], [trLater('회색'), '#8c99a8']]
/** 본문 크기에 곱하는 값. 본문을 확대하면 함께 커진다 */
const SIZES = ['0.85em', '1.25em', '1.5em', '2em']
const sized = (v: string): string => (v.endsWith('em') ? `${Math.round(parseFloat(v) * 100)}%` : v)
function colorItems(view: EditorView): MenuItem[] {
  const after = (f: () => void) => (): void => {
    f()
    view.focus()
  }
  return [
    { heading: tr('글자 색') },
    { label: tr('기본'), onSelect: after(() => applyStyle(view, 'color', null)) },
    ...COLORS.map(([label, c]) => ({ label: tr(label), color: c, onSelect: after(() => applyStyle(view, 'color', c)) })),
    { separator: true as const },
    { heading: tr('배경 색') },
    { label: tr('없음'), onSelect: after(() => applyStyle(view, 'background-color', null)) },
    ...COLORS.map(([label, c]) => ({ label: tr(label), color: c, onSelect: after(() => applyStyle(view, 'background-color', `${c}40`)) }))
  ]
}
/** 글을 고르고 Alt+F10을 누르면 막대로 들어간다. 화살표로 옮기고 Esc로 본문에 돌아온다 */
function useBarKeys(view: EditorView, menu: boolean): {
  inside: boolean; bar: RefObject<HTMLDivElement | null>; onKeyDown: (e: KeyEvent) => void; onBlur: (e: { relatedTarget: EventTarget | null }) => void
} {
  const bar = useRef<HTMLDivElement>(null)
  const [inside, setInside] = useState(false)
  const open = useRef(menu)
  open.current = menu
  useEffect(() => {
    const { dom } = view
    const enter = (e: KeyboardEvent): void => {
      if (e.key !== 'F10' || !e.altKey || !bar.current) return
      e.preventDefault()
      // 본문이 초점을 잃으면 막대가 사라지므로 먼저 적는다
      setInside(true)
      bar.current.querySelector('button')?.focus()
    }
    const back = (): void => setInside(false)
    dom.addEventListener('keydown', enter)
    dom.addEventListener('focus', back)
    return () => {
      dom.removeEventListener('keydown', enter)
      dom.removeEventListener('focus', back)
    }
  }, [view])
  return {
    inside, bar,
    onKeyDown(e) {
      // 펼친 메뉴의 키도 여기로 올라온다
      if (open.current || !bar.current?.contains(e.target as Node)) return
      const list = [...bar.current.querySelectorAll<HTMLElement>('button:enabled')]
      const at = list.indexOf(e.target as HTMLElement)
      const to = e.key === 'ArrowRight' ? at + 1 : e.key === 'ArrowLeft' ? at - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? list.length - 1 : null
      if (e.key !== 'Escape' && to === null) return
      e.preventDefault()
      e.stopPropagation()
      if (to === null) view.focus()
      else list.at(to % list.length)!.focus()
    },
    onBlur(e) { if (!open.current && !bar.current?.contains(e.relatedTarget as Node | null)) setInside(false) }
  }
}
/** AI 서버를 이어 두었을 때만 보인다 */
function AiButton({ entryId }: { entryId: string }): ReactElement | null {
  const { data } = useQuery({ queryKey: ['ai'], queryFn: () => api.ai.state() })
  return data?.on ? <><i className={s.barSep} /><IconButton icon={Sparkles} label={tr('AI로 정리')} onClick={() => runCommand('ai', entryId)} /></> : null
}
function FormatBar({ rich, ui, entryId }: OverlayProps): ReactElement | null {
  ui((x) => x.tick)
  const { focused, selecting, popup, suggest } = ui()
  const settings = useSettings()
  const [menu, setMenu] = useState(false)
  const { view } = rich
  const { inside, ...keys } = useBarKeys(view, menu)
  const { state } = view
  const { selection } = state
  const { from, to, empty } = selection
  if (!view.editable || (!focused && !menu && !inside) || selecting || popup || suggest) return null
  if (empty || selection instanceof NodeSelection || !state.doc.textBetween(from, to, ' ').trim()) return null
  // 코드만 골랐으면 바꿀 서식이 없다
  const bare = allText(state, () => true) === null
  const kinds = new Set(textBlocks(state).map(kindOf))
  if (bare && kinds.size < 2) return null
  const on = (name: string): boolean => !!allText(state, (n) => !!state.schema.marks[name]!.isInSet(n.marks))
  const kind = kinds.size > 1 ? null : kindOf(selection.$from)
  const size = sizeOf(state)
  const sc = (id: string): string => shortcutOf(id, settings)
  const underline = (): void => void applyMark(view, 'html', htmlMark(state.schema, 'u'))
  const link = (): void => ui.setState({ popup: { type: 'link', from, to, href: linkAt(view.state)?.href ?? '', anchor: () => rangeRect(view, from, to) } })
  return (
    <Float anchor={() => rangeRect(view, from, to)} className={s.bar}>
      <div ref={keys.bar} role="toolbar" aria-label={tr('서식')} className={s.barRow} onMouseDown={keep} onKeyDown={keys.onKeyDown} onBlur={keys.onBlur}>
        <Menu
          onOpenChange={setMenu}
          trigger={<button type="button" className={s.kind} aria-label={tr('블록 종류')}>{tr(kinds.size > 1 ? trLater('여러 종류') : (KINDS.find(([k]) => k === kind)?.[1] ?? trLater('본문')))}<ChevronDown size={13} /></button>}
          items={named(KINDS.map(([k, label]) => ({ label, checked: k === kind, onSelect: () => { turnInto(view, k); setTimeout(() => view.focus()) } })))}
        />
        <i className={s.barSep} />
        <IconButton icon={Bold} label={tr('굵게')} shortcut={sc('bold')} active={on('bold')} onClick={() => applyMark(view, 'bold')} />
        <IconButton icon={Italic} label={tr('기울임')} shortcut={sc('italic')} active={on('italic')} onClick={() => applyMark(view, 'italic')} />
        <IconButton icon={Underline} label={tr('밑줄')} shortcut="Ctrl+U" onClick={underline} />
        <IconButton icon={Strikethrough} label={tr('취소선')} shortcut={sc('strikethrough')} active={on('strike')} onClick={() => applyMark(view, 'strike')} />
        <IconButton icon={Highlighter} label={tr('강조')} active={on('highlight')} onClick={() => applyMark(view, 'highlight')} />
        <IconButton icon={Code} label={tr('인라인 코드')} shortcut={sc('code')} active={on('code')} onClick={() => applyMark(view, 'code')} />
        <IconButton icon={Link} label={tr('링크')} shortcut={sc('link')} active={on('link')} onClick={link} />
        <Menu
          onOpenChange={setMenu}
          trigger={<button type="button" className={s.kind} aria-label={tr('글자 크기')}><ALargeSmall size={18} />{size && sized(size)}<ChevronDown size={13} /></button>}
          items={['', ...SIZES].map((v) => ({ label: v ? sized(v) : tr('기본'), checked: v === size, onSelect: () => { applyStyle(view, 'font-size', v || null); setTimeout(() => view.focus()) } }))}
        />
        <Menu onOpenChange={setMenu} trigger={<button type="button" className={s.kind} aria-label={tr('색')}><Baseline size={16} /><ChevronDown size={13} /></button>} items={() => colorItems(view)} />
        <IconButton icon={RemoveFormatting} label={tr('서식 지우기')} onClick={() => clearMarks(view)} />
        <AiButton entryId={entryId} />
      </div>
    </Float>
  )
}
/** 커서가 링크 안에 있을 때 주소를 보여 준다 */
function LinkBubble({ rich, ui }: OverlayProps): ReactElement | null {
  ui((x) => x.tick)
  const { focused, selecting, popup, suggest } = ui()
  const { view } = rich
  if (!focused || !view.editable || selecting || popup || suggest || !view.state.selection.empty) return null
  const l = linkAt(view.state)
  if (!l) return null
  const anchor = (): ReturnType<Anchor> => rangeRect(view, l.from, l.to)
  const file = isFileLink(l.href)
  const shown = file ? placeText(l.href) : l.href
  return (
    <Float anchor={anchor} place="bottom" gap={4} className={s.bar}>
      <div role="toolbar" aria-label={tr('링크')} className={s.barRow} onMouseDown={keep}>
        <span className={s.url} title={shown}>{shown}</span>
        {file && <IconButton icon={ExternalLink} label={tr('열기')} onClick={() => void openFileLink(l.href).catch(toastError)} />}
        {file && <IconButton icon={FolderOpen} label={tr('폴더에서 보기')} onClick={() => void openFileLink(l.href, true).catch(toastError)} />}
        {/^(?:https?:|mailto:)/i.test(l.href) && <IconButton icon={ExternalLink} label={tr('브라우저로 열기')} onClick={() => void api.app.openExternal(l.href).catch(toastError)} />}
        <IconButton icon={Copy} label={tr('주소 복사')} onClick={() => file ? copyPlace(l.href) : void api.clipboard.write({ text: l.href }).then(() => toast(tr('주소를 복사했습니다.')), toastError)} />
        <IconButton icon={Pencil} label={tr('주소 바꾸기')} onClick={() => ui.setState({ popup: { type: 'link', from: l.from, to: l.to, href: shown, anchor } })} />
        <IconButton icon={Link2Off} label={tr('링크 해제')} onClick={() => setLink(view, l.from, l.to, '')} />
      </div>
    </Float>
  )
}

// ── 표 · 이미지 ──
function TableBar({ rich, ui, entryId }: OverlayProps): ReactElement | null {
  ui((x) => x.tick)
  const { focused, popup, suggest, selecting } = ui()
  const [menu, setMenu] = useState(false)
  const { view } = rich
  if ((!focused && !menu) || !view.editable || popup || suggest || selecting) return null
  const sel = view.state.selection
  const t = closest(sel instanceof CellSelection ? sel.$headCell : sel.$from, 'table')
  if (!t || (sel instanceof TextSelection && !sel.empty)) return null
  const el = view.nodeDOM(t.pos)
  if (!(el instanceof HTMLElement)) return null
  const back = (f: (v: EditorView) => unknown) => (): void => {
    f(view)
    setTimeout(() => view.focus())
  }
  const more = (): MenuItem[] => [
    { label: tr('위에 행 추가'), icon: ArrowUpToLine, onSelect: back(tableOps.rowBefore) },
    { label: tr('왼쪽에 열 추가'), icon: ArrowLeftToLine, onSelect: back(tableOps.colBefore) },
    { separator: true },
    { label: tr('오름차순 정렬'), icon: ArrowDownAZ, onSelect: back((v) => tableOps.sort(v, 1)) },
    { label: tr('내림차순 정렬'), icon: ArrowUpAZ, onSelect: back((v) => tableOps.sort(v, -1)) },
    { separator: true },
    { label: tr('Excel로 저장'), icon: Sheet, onSelect: () => void import('./save-table').then((m) => m.saveTable(t.node, entryId)).catch(toastError) },
    { separator: true },
    { label: tr('행 삭제'), icon: Trash2, onSelect: back(tableOps.rowDelete) },
    { label: tr('열 삭제'), icon: Trash2, onSelect: back(tableOps.colDelete) },
    { label: tr('표 삭제'), icon: Trash2, danger: true, onSelect: back(tableOps.remove) }
  ]
  return (
    <Float anchor={() => (el.isConnected ? (el.querySelector('table') ?? el).getBoundingClientRect() : null)} gap={6} className={s.bar}>
      <div role="toolbar" aria-label={tr('표')} className={s.barRow} onMouseDown={keep}>
        <IconButton icon={ArrowDownToLine} label={tr('아래에 행 추가')} onClick={() => tableOps.rowAfter(view)} />
        <IconButton icon={ArrowRightToLine} label={tr('오른쪽에 열 추가')} onClick={() => tableOps.colAfter(view)} />
        <i className={s.barSep} />
        <IconButton icon={AlignLeft} label={tr('왼쪽 정렬')} onClick={() => tableOps.align(view, null)} />
        <IconButton icon={AlignCenter} label={tr('가운데 정렬')} onClick={() => tableOps.align(view, 'center')} />
        <IconButton icon={AlignRight} label={tr('오른쪽 정렬')} onClick={() => tableOps.align(view, 'right')} />
        <i className={s.barSep} />
        <Menu onOpenChange={setMenu} align="end" trigger={<button type="button" className={s.kind} aria-label={tr('표 메뉴')}><Table2 size={16} /><ChevronDown size={13} /></button>} items={more} />
      </div>
    </Float>
  )
}
/** 주석을 단 그림을 본문에 넣는다. 그사이 본문이 바뀌었을 수 있어 가장 가까운 같은 그림을 찾는다 */
export default function Bars(p: OverlayProps): ReactElement {
  return (
    <>
      <FormatBar {...p} />
      <LinkBubble {...p} />
      <TableBar {...p} />
    </>
  )
}
