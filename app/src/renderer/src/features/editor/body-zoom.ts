/** 본문만 확대한다. 화면을 옮기던 관성이 크기를 바꾸지 않게 거르는 일은 부르는 쪽(index.tsx)이 한다 */
import { tr } from '../../../../shared/i18n'
import { api } from '../../lib/api'
import { toastError, useToasts } from '../../lib/toast'

const MIN = 50
const MAX = 300
const keep = (n: number): number => Math.min(MAX, Math.max(MIN, n))

/** 휠 한 번에 바뀐 크기. 마우스 휠은 한 칸에 10%씩, 터치패드와 벌리기는 움직인 만큼 부드럽게 */
export function zoomed(now: number, delta: number): number {
  if (Math.abs(delta) < 50) return keep(now * Math.exp(-delta / 100))
  const step = delta < 0 ? Math.floor(now / 10 + 1e-6) + 1 : Math.ceil(now / 10 - 1e-6) - 1
  return keep(step * 10)
}
/** 적어 둘 값. 100% 가까이에서 놓으면 100%로 맞춘다 */
export const settled = (n: number): number => (Math.abs(n - 100) < 4 ? 100 : Math.round(n))

let live: number | null = null
let frame = 0
let timer = 0
let note = 0

function show(zoom: number): void {
  const { items, push } = useToasts.getState()
  const action = zoom === 100 ? undefined : { label: tr('원래 크기로'), run: () => save(100) }
  const message = tr('본문 {n}%', { n: zoom })
  if (items.some((x) => x.id === note)) {
    useToasts.setState({ items: items.map((x) => (x.id === note ? { ...x, message, action } : x)) })
    return
  }
  push({ kind: 'info', message, action }, 0)
  note = useToasts.getState().items.at(-1)!.id
}
function save(zoom: number): void {
  live = null
  void api.settings.set('v5_body_zoom', String(zoom)).catch(toastError)
}
/** 가리킨 줄이 제자리에 있게 하며 크기를 바꾼다. 적는 것은 휠이 멈춘 뒤에 한 번만 한다 */
export function wheelZoom(e: WheelEvent, box: HTMLElement, base: number, saved: number): void {
  live = zoomed(live ?? saved, e.deltaMode ? Math.sign(e.deltaY) * 100 : e.deltaY)
  const { clientX, clientY } = e
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(() => {
    if (live === null) return
    const zoom = settled(live)
    const line = document.elementFromPoint(clientX, clientY)?.closest('.prose > *, .cm-line')
    const was = line?.getBoundingClientRect()
    for (const el of document.querySelectorAll<HTMLElement>('[data-typewriter]')) el.style.setProperty('--editor-size', `${(base * zoom) / 100}px`)
    if (line && was) {
      const is = line.getBoundingClientRect()
      box.scrollTop += is.top + ((clientY - was.top) / (was.height || 1)) * is.height - clientY
    }
    show(zoom)
  })
  clearTimeout(timer)
  timer = window.setTimeout(() => {
    if (live !== null) save(settled(live))
    timer = window.setTimeout(() => useToasts.getState().dismiss(note), 2500)
  }, 400)
}
