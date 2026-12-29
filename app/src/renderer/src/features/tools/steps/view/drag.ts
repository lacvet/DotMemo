/** 줄 끌기: 끄는 줄은 들려 손을 따라오고, 다른 줄은 비키며, 놓으면 손을 뗀 자리에서 줄 자리로 간다 */
import { flushSync } from 'react-dom'
import { flip, spotsIn } from '../../../../lib/motion'
import { moveTo } from '../model'
import { editDoc, useSheet } from '../store'

/** 이만큼 움직이면 끌기다 */
const START = 4
/** 목록의 위아래 끝에서 이 안에 들면 밀어 올리거나 내린다 */
const EDGE = 28

export function dragRow(e: React.PointerEvent, id: string, box: HTMLElement): void {
  const from = e.clientY
  let slots: HTMLElement[] = []
  let mids: number[] = []
  let held = 0
  let gap = 0
  let at: number | null = null
  /** 목록 안의 자리. 밀어 올려도 달라지지 않는다 */
  const inside = (y: number): number => y - box.getBoundingClientRect().top + box.scrollTop
  const lift = (): void => {
    slots = [...box.querySelectorAll<HTMLElement>('[data-flip]')]
    held = slots.findIndex((x) => x.dataset['flip'] === id)
    mids = slots.map((x) => inside(x.getBoundingClientRect().top) + x.offsetHeight / 2)
    gap = mids.length > 1 ? mids[1]! - mids[0]! : 0
    box.dataset['dragging'] = 'true'
    slots[held]!.dataset['lift'] = 'true'
  }
  const clear = (): void => {
    delete box.dataset['dragging']
    for (const x of slots) {
      delete x.dataset['lift']
      x.style.translate = ''
    }
  }
  const move = (ev: PointerEvent): void => {
    if (at === null) {
      if (Math.abs(ev.clientY - from) <= START) return
      lift()
    }
    const r = box.getBoundingClientRect()
    if (ev.clientY < r.top + EDGE) box.scrollTop -= 8
    else if (ev.clientY > r.bottom - EDGE) box.scrollTop += 8
    const y = inside(ev.clientY)
    const i = mids.findIndex((m) => y < m)
    at = i < 0 ? mids.length : i
    slots.forEach((x, n) => {
      const by = n === held ? Math.min(Math.max(y, mids[0]!), mids.at(-1)!) - mids[held]! : n > held && n < at! ? -gap : n < held && n >= at! ? gap : 0
      x.style.translate = by ? `0 ${by}px` : ''
    })
  }
  const end = (ev: PointerEvent): void => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', end)
    window.removeEventListener('pointercancel', end)
    if (at === null) return
    const before = spotsIn(box)
    clear()
    if (ev.type === 'pointerup') {
      const { picked } = useSheet.getState()
      flushSync(() => editDoc((d) => moveTo(d, picked.includes(id) ? picked : [id], at!), { outside: true }))
    }
    flip(box, before)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', end)
  window.addEventListener('pointercancel', end)
}
