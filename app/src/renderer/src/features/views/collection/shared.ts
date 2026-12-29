/** 여러 보기가 함께 쓰는 작은 계산 */
import { useCallback, useRef, type KeyboardEvent, type MouseEvent } from 'react'
import { isMac, type ViewType } from '../../../lib/api'
import { trash } from '../actions'
import { isMenuKey, openContextMenu } from '../menu'
import type { Field } from '../model/fields'
import type { Coll } from './state'

const DEFAULT_PROPS: Record<ViewType, string[]> = {
  list: ['preview', 'tasks', 'tags', 'status', 'project', 'entryDate'],
  table: ['status', 'priority', 'project', 'tags', 'entryDate', 'tasks', 'updatedAt'],
  board: ['priority', 'tags', 'project', 'tasks', 'entryDate'],
  calendar: ['status'],
  gallery: ['preview', 'tags', 'entryDate'],
  timeline: ['status', 'project']
}
/** 표시할 속성(순서 포함). 정하지 않았으면 종류별 기본값 + (표) 사용자 속성 전부 */
export function visibleKeys(c: Pick<Coll, 'view' | 'cfg' | 'fields' | 'map' | 'groupField'>): string[] {
  const keys = c.cfg.visibleProps ?? [...DEFAULT_PROPS[c.view.type].filter((k) => c.view.type === 'table' || k !== c.groupField?.key || (k === 'entryDate' && c.view.type === 'list' && c.cfg.dateUnit !== 'day')), ...(c.view.type === 'table' ? c.fields.filter((f) => f.prop).map((f) => f.key) : [])]
  return keys.filter((k) => k !== 'title' && c.map.has(k))
}
export const visibleFields = (c: Coll): Field[] => visibleKeys(c).map((k) => c.map.get(k)!)

/**
 * 목록형 보기의 공통 선택·이동 동작.
 * 클릭 = 열기, ⌘/Ctrl+클릭 = 새 탭, Shift+클릭 = 범위 선택, Space = 선택, Delete = 휴지통, Esc = 선택 해제
 */
export function useRowActions(c: Coll, order: readonly string[]): {
  toggle: (id: string, range?: boolean) => void
  onClick: (id: string, e: MouseEvent) => void
  onKey: (id: string, e: KeyboardEvent) => boolean
} {
  const anchor = useRef<string | null>(null)
  const ref = useRef({ c, order })
  ref.current = { c, order }
  const toggle = useCallback((id: string, range?: boolean) => {
    const { c, order } = ref.current
    const next = new Set(c.selected)
    const a = range && anchor.current ? order.indexOf(anchor.current) : -1
    const b = order.indexOf(id)
    if (a >= 0 && b >= 0) for (const x of order.slice(Math.min(a, b), Math.max(a, b) + 1)) next.add(x)
    else if (next.has(id)) next.delete(id)
    else next.add(id)
    anchor.current = id
    c.setSelected(next)
  }, [])
  const onClick = useCallback((id: string, e: MouseEvent) => {
    if (e.shiftKey) return toggle(id, true)
    ref.current.c.open(id, e)
  }, [toggle])
  const onKey = useCallback((id: string, e: KeyboardEvent): boolean => {
    const { c, order } = ref.current
    const mod = isMac ? e.metaKey : e.ctrlKey
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) c.open(id, e)
    else if (e.key === ' ') toggle(id, e.shiftKey)
    else if (mod && e.code === 'KeyA') c.setSelected(new Set(order))
    else if (e.key === 'Escape' && c.selected.size) c.setSelected(new Set())
    else if (e.key === 'Delete' || (e.key === 'Backspace' && mod)) void trash(c.targetsOf(id) ?? [])
    else if (isMenuKey(e)) openContextMenu(e.currentTarget)
    else return false
    e.preventDefault()
    e.stopPropagation()
    return true
  }, [toggle])
  return { toggle, onClick, onKey }
}
