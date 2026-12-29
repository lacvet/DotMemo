/** 화면 요소를 만드는 짧은 도구. 아이콘은 앱과 같은 Lucide다 */
import { createElement, Maximize, Menu, Minimize, Pause, Play, RotateCcw, SkipBack, SkipForward } from 'lucide'

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K, attrs: Readonly<Record<string, string>> = {}, ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const x = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) x.setAttribute(k, v)
  x.append(...children)
  return x
}
const ICONS = { play: Play, pause: Pause, again: RotateCcw, back: SkipBack, next: SkipForward, full: Maximize, small: Minimize, list: Menu } as const
/** 속을 채워 그리는 것 */
const SOLID: ReadonlySet<string> = new Set(['play', 'pause', 'back', 'next'])
export type IconName = keyof typeof ICONS
export function setIcon(button: HTMLElement, name: IconName): void {
  if (button.dataset['icon'] === name) return
  button.dataset['icon'] = name
  button.replaceChildren(createElement(ICONS[name], { width: 20, height: 20, fill: SOLID.has(name) ? 'currentColor' : 'none', 'aria-hidden': 'true' }))
}
export function iconButton(name: IconName, label: string, run: () => void): HTMLButtonElement {
  const b = el('button', { type: 'button', class: 'icon', 'aria-label': label, title: label })
  setIcon(b, name)
  b.addEventListener('click', run)
  return b
}
export function rename(button: HTMLElement, label: string): void {
  if (button.title === label) return
  button.title = label
  button.setAttribute('aria-label', label)
}
