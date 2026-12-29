/**
 * 끝냄을 누르면 체크가 그려지고 줄이 그어질 때까지 그 줄을 제자리에 둔다. 저장은 바로 한다.
 * 이어서 다른 줄을 끝내면 그때부터 다시 재므로, 차례로 누르는 동안 줄이 밀리지 않는다.
 */
import { useLayoutEffect, useMemo, useRef } from 'react'
import { create } from 'zustand'
import { byHand, motion, TIME } from '../../lib/motion'
import { keepPlace } from './model/held'
import type { ListTask } from './model/task-order'

/** 체크와 줄긋기가 끝나고 한숨 뒤 */
const HOLD = TIME.long + TIME.small
const useHeld = create<{ rows: ReadonlyMap<string, ListTask> }>()(() => ({ rows: new Map() }))
let timer = 0

/** 마우스로 끝냈을 때만 붙들어 둔다. 키보드로 끝내면 바로 다음 줄로 넘어간다 */
export function hold(t: ListTask): void {
  if (motion() === 'off' || !byHand()) return
  useHeld.setState(({ rows }) => ({ rows: new Map(rows).set(t.id, { ...t, ending: true }) }))
  clearTimeout(timer)
  timer = window.setTimeout(() => useHeld.setState({ rows: new Map() }), HOLD)
}
/** 붙들어 둔 동안 다시 누르면 되돌린다 */
export const release = (id: string): void => useHeld.setState(({ rows }) => (rows.has(id) ? { rows: new Map([...rows].filter(([k]) => k !== id)) } : { rows }))

/** 제자리에 붙들어 둔 줄 */
export const useHeldIds = (): ReadonlyMap<string, ListTask> => useHeld((x) => x.rows)

/** 키보드로 끝내서 줄이 옮겨 가면 초점을 다음 할 일에 준다. 이어서 Space로 끝낼 수 있다. 그사이 다른 곳을 고르면 그만둔다 */
export function passFocus(box: HTMLInputElement): void {
  if (byHand()) return
  const open = [...document.querySelectorAll<HTMLInputElement>('main [data-task] input[type="checkbox"]')].filter((x) => x === box || !x.checked)
  const at = open.indexOf(box)
  const next = open[at + 1] ?? open[at - 1]
  const until = performance.now() + 1000
  const look = (): void => {
    if (document.activeElement === document.body) next?.focus()
    else if (document.activeElement === box && performance.now() < until) requestAnimationFrame(look)
  }
  if (next) requestAnimationFrame(look)
}

/** 붙들어 둔 줄을 제자리에 넣은 목록 */
export function useHeldRows(rows: readonly ListTask[]): readonly ListTask[] {
  const held = useHeld((x) => x.rows)
  const prev = useRef<readonly ListTask[]>([])
  const out = useMemo(() => keepPlace(prev.current, rows, held), [rows, held])
  useLayoutEffect(() => { prev.current = out }, [out])
  return out
}
