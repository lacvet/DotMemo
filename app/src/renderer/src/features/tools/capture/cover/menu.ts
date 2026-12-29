/** 팔레트의 펼침. 고를 것의 목록과, 필요하면 그 밑에 넣는 칸 */
import s from './cover.module.css'
import { h } from './dom'

export interface Option {
  label: string
  on: boolean
  run(): void
}
let current: { el: HTMLElement; anchor: HTMLElement } | null = null
export const menuOpen = (): boolean => !!current
export function closeMenu(refocus = false): void {
  if (!current) return
  const { el, anchor } = current
  current = null
  el.remove()
  anchor.setAttribute('aria-expanded', 'false')
  if (refocus) anchor.focus()
}
export function openMenu(root: HTMLElement, anchor: HTMLElement, label: string, options: readonly Option[], extra?: HTMLElement): void {
  const again = current?.anchor === anchor
  closeMenu(again)
  if (again) return
  const items = options.map((o) => {
    const b = h('button', { type: 'button', role: 'menuitemradio', 'aria-checked': String(o.on), tabindex: -1 }, o.label)
    b.addEventListener('click', () => {
      closeMenu(true)
      o.run()
    })
    return b
  })
  const el = h('div', { class: s['menu']!, 'data-ui': true }, h('div', { role: 'menu', 'aria-label': label }, ...items), extra)
  root.append(el)
  anchor.setAttribute('aria-expanded', 'true')
  current = { el, anchor }
  const a = anchor.parentElement!.getBoundingClientRect()
  const { width, height } = el.getBoundingClientRect()
  const x = Math.min(Math.max(8, a.left + a.width / 2 - width / 2), innerWidth - width - 8)
  const up = a.top - height - 12
  Object.assign(el.style, { left: `${x}px`, top: `${up >= 8 ? up : a.bottom + 12}px` })
  ;(items.find((_, i) => options[i]!.on) ?? items[0])?.focus()
}
/** 펼침 안의 키. 펼치지 않았으면 false */
export function menuKey(e: KeyboardEvent): boolean {
  if (!current) return false
  const items = [...current.el.querySelectorAll<HTMLElement>('[role="menuitemradio"]')]
  const at = items.indexOf(document.activeElement as HTMLElement)
  const go = (i: number): void => items[(i + items.length) % items.length]?.focus()
  if (e.key === 'Escape') closeMenu(true)
  else if (e.key === 'ArrowDown') go(at + 1)
  else if (e.key === 'ArrowUp') go(at < 0 ? items.length - 1 : at - 1)
  else if (e.key === 'Home' && at >= 0) go(0)
  else if (e.key === 'End' && at >= 0) go(items.length - 1)
  else return false
  return true
}
