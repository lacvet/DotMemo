/** 끌거나 Alt+화살표로 순서를 바꾸는 할 일 목록. 할 일 화면에서는 여러 개를 고를 수도 있다 */
import { useLayoutEffect, useRef, useState, type DragEvent, type ReactElement } from 'react'
import { localDate } from '../../lib/format'
import { saveOrder } from './actions'
import { placeTasks, putInOrder, stepTask, type ListTask, type Placed } from './model/task-order'
import { taskItem } from './model/plan'
import { dragPlan } from './planner'
import type { RowTools } from './TaskRow'

const MIME = 'application/x-snotion-task-order'
/** 끌고 있는 할 일. 놓기 전에는 끌어 온 값을 읽을 수 없다 */
let moving: ListTask[] = []

export interface Picking {
  ids: ReadonlySet<string>
  toggle: (id: string, range: boolean) => void
}
interface Props {
  list: readonly ListTask[]
  /** 거르거나 자르기 전의 모든 할 일. 보이지 않는 할 일의 순서도 지킨다 */
  all: readonly ListTask[]
  row: (t: ListTask, tools: RowTools) => ReactElement
  picking?: Picking
}
export function TaskList({ list, all, row, picking }: Props): ReactElement {
  const box = useRef<HTMLDivElement>(null)
  const focus = useRef<string | null>(null)
  // 화면이 다시 그려지기 전에 다음 키를 눌러도 옮긴 자리에서 이어 간다
  const latest = useRef(all)
  useLayoutEffect(() => { latest.current = all }, [all])
  const [drop, setDrop] = useState<{ id: string; after: boolean } | null>(null)
  // 줄이 자리를 옮기며 초점을 잃으면 되찾아, 이어서 옮길 수 있게 한다
  useLayoutEffect(() => {
    if (!focus.current || document.activeElement !== document.body) return
    ;[...box.current!.querySelectorAll<HTMLElement>('[data-task]')].find((x) => x.dataset['task'] === focus.current)?.querySelector<HTMLElement>('button')?.focus()
  })
  const at = (e: DragEvent, t: ListTask): { after: boolean; to: Placed | null } => {
    const r = e.currentTarget.getBoundingClientRect()
    const after = e.clientY > r.top + r.height / 2
    return { after, to: placeTasks(all, moving, t, after, localDate()) }
  }
  const tools = (t: ListTask): RowTools => ({
    pick: picking && { on: picking.ids.has(t.id), toggle: (range) => picking.toggle(t.id, range) },
    onStep: (by) => {
      const p = stepTask(latest.current, t, by, localDate())
      if (!p) return
      latest.current = putInOrder(latest.current, p.order)
      focus.current = t.id
      void saveOrder([t], p)
    },
    drop: drop?.id === t.id ? (drop.after ? 'after' : 'before') : undefined,
    drag: {
      draggable: !t.isDone,
      onDragStart: (e) => {
        moving = picking?.ids.has(t.id) ? all.filter((x) => picking.ids.has(x.id)) : [t]
        if (t.saved) dragPlan(e, taskItem(t.saved))
        e.dataTransfer.setData(MIME, t.id)
        e.dataTransfer.effectAllowed = 'move'
      },
      onDragEnd: () => { moving = []; setDrop(null) },
      onDragOver: (e) => {
        if (!e.dataTransfer.types.includes(MIME)) return
        const { after, to } = at(e, t)
        if (!to) return setDrop(null)
        e.preventDefault()
        e.dataTransfer.dropEffect = 'move'
        if (drop?.id !== t.id || drop.after !== after) setDrop({ id: t.id, after })
      },
      onDragLeave: (e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrop(null) },
      onDrop: (e) => {
        const { to } = at(e, t)
        setDrop(null)
        if (!to) return
        e.preventDefault()
        void saveOrder(moving, to)
      }
    }
  })
  return <div ref={box}>{list.map((t) => row(t, tools(t)))}</div>
}
