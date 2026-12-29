/**
 * 기록이 아닌 항목(할 일, 알림, 첨부, 휴지통, 달력의 날짜)의 우클릭 메뉴. 기록은 menu.tsx의 EntryContext를 쓴다.
 * 메뉴는 창에 하나만 두고 줄에는 듣는 함수만 붙인다. 줄마다 메뉴를 두면 긴 목록을 그리는 시간이 늘어난다.
 */
import { Eye, ExternalLink, FileText, RotateCcw, SquareArrowOutUpRight, Trash2 } from 'lucide-react'
import { useEffect, type MouseEvent, type ReactElement } from 'react'
import { tr } from '../../../../shared/i18n'
import { api } from '../../lib/api'
import type { Spot } from '../../../../shared/spot'
import { useUi } from '../../lib/store'
import { toast, toastError } from '../../lib/toast'
import { ContextMenu, type MenuItem } from '../../ui'
import { isMenuKey, openContextMenu } from './menu'

const HOST = 'item-menu'
let current: () => MenuItem[] = () => []

/** 셸 최상위에 한 번 둔다 */
export function ItemMenuHost(): ReactElement {
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const el = e.target as HTMLElement
      if (e.defaultPrevented || !isMenuKey(e) || !el.closest?.('[data-menu]') || el.matches('input, textarea')) return
      e.preventDefault()
      openContextMenu(el)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])
  return <ContextMenu items={() => current()}><span id={HOST} aria-hidden /></ContextMenu>
}
/** 항목에 펼쳐 넣는다. 안에 다른 항목이나 기록이 있으면 그쪽의 메뉴가 열린다 */
export const itemMenu = (items: () => MenuItem[]): { 'data-menu': ''; onContextMenu: (e: MouseEvent) => void } => ({
  'data-menu': '',
  onContextMenu: (e) => {
    const el = e.target as Element
    const host = document.getElementById(HOST)
    if (!host || el.closest('[data-menu], [data-entry-id]') !== e.currentTarget || el.closest('input, textarea')) return
    e.preventDefault()
    e.stopPropagation()
    current = items
    openContextMenu(host, { x: e.clientX, y: e.clientY })
  }
})

/** 기록을 여는 세 가지. 기록에서 나온 항목(할 일, 검색 결과, 첨부)이 함께 쓴다 */
export const openItems = (id: string, spot?: Spot): MenuItem[] => [
  { label: tr('기록 열기'), icon: FileText, onSelect: () => useUi.getState().openEntry(id, { spot }) },
  { label: tr('새 탭에서 열기'), icon: ExternalLink, onSelect: () => useUi.getState().openEntry(id, { newTab: true, spot }) },
  { label: tr('새 창에서 열기'), icon: SquareArrowOutUpRight, onSelect: () => void api.window.openEntry(id).catch(toastError) }
]
/** 휴지통의 줄. 기록과 파일이 함께 쓴다 */
export const trashItems = (look: (() => void) | null, restore: () => void, purge: () => void): MenuItem[] => [
  ...(look ? [{ label: tr('내용 보기'), icon: Eye, onSelect: look }] : []),
  { label: tr('복원'), icon: RotateCcw, onSelect: restore },
  { label: tr('영구 삭제'), icon: Trash2, danger: true, onSelect: purge }
]
export async function copyWords(text: string): Promise<void> {
  try {
    await api.clipboard.write({ text }).catch(() => navigator.clipboard.writeText(text))
    toast(tr('복사했습니다.'))
  } catch (e) {
    toastError(e)
  }
}
