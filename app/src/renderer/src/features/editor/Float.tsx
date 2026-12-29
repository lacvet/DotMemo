
import { type Msg, trLater } from '../../../../shared/i18n'
import type { BlockKind } from './commands'
import type { EditorView } from '@tiptap/pm/view'
import { useLayoutEffect, useRef, type ReactElement, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import type { Rich } from './rich'
import type { Anchor, UiStore } from './ui'
import s from './editor.module.css'

export interface OverlayProps {
  rich: Rich
  ui: UiStore
  root: RefObject<HTMLDivElement | null>
  entryId: string
  flush: () => Promise<void>
}
/** 바꿀 수 있는 블록의 종류. 서식 막대와 블록 메뉴가 함께 쓴다 */
export const KINDS: [BlockKind, Msg][] = [['text', trLater('본문')], ['h1', trLater('제목 1')], ['h2', trLater('제목 2')], ['h3', trLater('제목 3')], ['task', trLater('체크리스트')], ['bullet', trLater('글머리 목록')], ['ordered', trLater('번호 목록')], ['toggle', trLater('토글')], ['quote', trLater('인용')], ['callout', trLater('콜아웃')], ['code', trLater('코드 블록')]]
export const keep = (e: { preventDefault: () => void }): void => e.preventDefault()

/** 기준점을 따라다니는 상자. 초점을 뺏지 않는다 */
export function Float({ anchor, place = 'top', children, className, gap = 8 }: { anchor: Anchor; place?: 'top' | 'bottom'; children: ReactNode; className?: string; gap?: number }): ReactElement {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    let frame = 0
    const move = (): void => {
      const el = ref.current
      const a = anchor()
      if (!el || !a) return
      const { offsetWidth: w, offsetHeight: h } = el
      const above = a.top - h - gap
      const below = a.bottom + gap
      const top = place === 'top' ? (above >= 8 ? above : below) : below + h <= innerHeight - 8 || above < 8 ? below : above
      const hidden = a.bottom < 40 || a.top > innerHeight
      el.style.transform = `translate(${Math.round(Math.max(8, Math.min(innerWidth - w - 8, a.left)))}px, ${Math.round(Math.max(8, Math.min(innerHeight - h - 8, top)))}px)`
      el.style.visibility = hidden ? 'hidden' : 'visible'
    }
    const later = (): void => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(move)
    }
    move()
    const size = new ResizeObserver(later)
    size.observe(ref.current!)
    window.addEventListener('scroll', later, true)
    window.addEventListener('resize', later)
    return () => {
      cancelAnimationFrame(frame)
      size.disconnect()
      window.removeEventListener('scroll', later, true)
      window.removeEventListener('resize', later)
    }
  })
  return createPortal(<div ref={ref} className={`${s.float} ${className ?? ''}`} style={{ visibility: 'hidden' }}>{children}</div>, document.body)
}
/** 화면의 한 자리에 붙는 보이지 않는 단추. 공용 메뉴·팝오버의 기준점으로 쓴다 */
export function Ghost({ anchor, ...p }: { anchor: Anchor }): ReactElement {
  const a = anchor() ?? { left: 0, top: 0, right: 0, bottom: 0 }
  return <span aria-hidden {...p} style={{ position: 'fixed', left: a.left, top: a.top, width: Math.max(1, a.right - a.left), height: Math.max(1, a.bottom - a.top), pointerEvents: 'none' }} />
}
export function rangeRect(view: EditorView, from: number, to: number): ReturnType<Anchor> {
  const size = view.state.doc.content.size
  if (from > size || to > size) return null
  const a = view.coordsAtPos(from)
  const b = view.coordsAtPos(to, -1)
  return { left: Math.min(a.left, a.top === b.top ? a.left : b.left), right: Math.max(a.right, b.right), top: Math.min(a.top, b.top), bottom: Math.max(a.bottom, b.bottom) }
}
