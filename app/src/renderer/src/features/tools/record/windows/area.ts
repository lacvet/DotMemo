/** 모니터를 덮고 찍을 곳을 고르는 화면. 빨리 떠야 해서 React 없이 그린다. 글쇠는 막대가 받아 여기로 자리를 보낸다 */
import type { AreaState, Box } from '../../../../../../shared/tools/record'
import { api } from '../../../../lib/api'
import { loadAppFont } from '../../../../lib/app-font'
import { boxBetween, even, LEAST, moved } from '../geometry'
import s from './area.module.css'
import { tr } from '../../../../../../shared/i18n'

interface Point { x: number; y: number }
/** 크기를 바꾸는 손잡이. 가로와 세로로 어느 변을 옮기는지 */
const GRIPS = [[0, 0], [0.5, 0], [1, 0], [1, 0.5], [1, 1], [0.5, 1], [0, 1], [0, 0.5]] as const
const el = (name: string, parent: Element): HTMLElement => {
  const x = document.createElement('div')
  x.className = s[name]!
  parent.append(x)
  return x
}
const at = (e: PointerEvent): Point => ({ x: e.clientX / innerWidth, y: e.clientY / innerHeight })

export function mount(root: HTMLElement): void {
  document.title = tr('찍을 곳 고르기')
  document.documentElement.classList.add(s['clear']!)
  root.className = s['root']!
  loadAppFont()
  const hole = el('hole', root)
  const label = el('label', root)
  const count = el('count', root)
  const grips = GRIPS.map(([x, y]) => {
    const g = el('grip', hole)
    g.style.cssText = `left:${x * 100}%;top:${y * 100}%;cursor:${x === 0.5 ? 'ns' : y === 0.5 ? 'ew' : x === y ? 'nwse' : 'nesw'}-resize`
    return g
  })

  /** 남은 초. 0이면 보이지 않는다. 숫자를 새로 넣어 바뀔 때마다 나타나게 한다 */
  let shown = 0
  const tick = (left: number): void => {
    if (left === shown) return
    shown = left
    count.replaceChildren()
    if (!left) return
    const b = document.createElement('b')
    b.textContent = String(left)
    const gems = [3, 2, 1].map((n) => {
      const i = document.createElement('i')
      i.toggleAttribute('data-on', left <= n)
      return i
    })
    count.append(b, ...gems)
  }

  let now: AreaState | null = null
  /** 끄는 동안의 자리 */
  let draft: Box | null = null
  const draw = (): void => {
    if (!now) return
    const box = draft ?? now.box
    const { dataset } = root
    dataset['what'] = now.what
    dataset['phase'] = now.phase
    hole.hidden = label.hidden = !box
    root.toggleAttribute('data-empty', !box)
    tick(now.phase === 'count' && box ? now.count : 0)
    if (!box) return
    Object.assign(hole.style, { left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.w * 100}%`, height: `${box.h * 100}%` })
    count.style.left = `${(box.x + box.w / 2) * 100}%`
    count.style.top = `${(box.y + box.h / 2) * 100}%`
    label.textContent = `${even(box.w * now.width)} × ${even(box.h * now.height)}`
    // 위에 자리가 없으면 안쪽에 적는다
    const above = box.y * innerHeight > 32
    Object.assign(label.style, { left: `${box.x * 100}%`, top: `calc(${box.y * 100}% ${above ? '- 30px' : '+ 8px'})` })
  }
  const read = (): void => void api.record.area().then((x) => {
    now = x
    draw()
  }, () => {})
  const send = (box: Box): void => void api.record.setBox(box).then(read, () => {})

  /** 끄는 동안 자리를 만드는 함수. 놓으면 비운다 */
  let drag: ((p: Point) => Box) | null = null
  addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || now?.phase !== 'pick') return
    if (now.what === 'screen') return send({ x: 0, y: 0, w: 1, h: 1 })
    const from = at(e)
    const { box } = now
    const grip = GRIPS[grips.indexOf(e.target as HTMLElement)]
    if (box && grip) {
      const [gx, gy] = grip
      // 잡은 손잡이의 맞은편을 그대로 둔다. 가운데 손잡이는 한쪽 길이만 바꾼다
      drag = (p) => {
        const free = boxBetween({ x: gx === 0 ? box.x + box.w : box.x, y: gy === 0 ? box.y + box.h : box.y }, p)
        return { ...(gx === 0.5 ? { x: box.x, w: box.w } : { x: free.x, w: free.w }), ...(gy === 0.5 ? { y: box.y, h: box.h } : { y: free.y, h: free.h }) }
      }
    } else if (box && e.target === hole) drag = (p) => moved(box, p.x - from.x, p.y - from.y)
    else drag = (p) => boxBetween(from, p)
    root.setPointerCapture(e.pointerId)
  })
  addEventListener('pointermove', (e) => {
    if (!drag) return
    draft = drag(at(e))
    root.toggleAttribute('data-busy', true)
    draw()
  })
  const end = (): void => {
    drag = null
    root.removeAttribute('data-busy')
    const box = draft
    draft = null
    // 누르기만 했거나 너무 작으면 쓰던 자리를 그대로 둔다
    if (box && box.w * innerWidth >= LEAST && box.h * innerHeight >= LEAST) {
      if (now) now.box = box
      send(box)
    }
    draw()
  }
  addEventListener('pointerup', end)
  addEventListener('pointercancel', () => {
    draft = null
    end()
  })
  addEventListener('contextmenu', (e) => e.preventDefault())
  api.on('tool:changed', read)
  read()
}
