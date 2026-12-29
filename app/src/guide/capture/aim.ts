/** 장면 파일이 가리킨 것을 실제 화면에서 찾아 자리를 얻는다 */
import type { Locator, Page } from '@playwright/test'
import type { Rect } from '../format'
import type { Spot, Target } from '../script'
import type { Point } from '../view'

export function find(page: Page, t: Target): Locator {
  const root = t.inside ? find(page, t.inside) : page
  const exact = !t.part
  const ways: Record<Target['by'], () => Locator> = {
    role: () => root.getByRole(t.role as Parameters<Page['getByRole']>[0], { name: t.name, exact }),
    label: () => root.getByLabel(t.name, { exact }),
    text: () => root.getByText(t.name, { exact }),
    css: () => root.locator(t.name)
  }
  return ways[t.by]().filter({ visible: true }).nth(t.nth ?? 0)
}

export async function boxOf(page: Page, t: Target): Promise<Rect> {
  const l = find(page, t)
  await l.scrollIntoViewIfNeeded({ timeout: 5000 }).catch(() => { throw new Error(`화면에서 찾지 못했습니다: ${JSON.stringify(t)}`) })
  const b = await l.boundingBox()
  if (!b) throw new Error(`자리를 얻지 못했습니다: ${JSON.stringify(t)}`)
  const round = (n: number): number => Math.round(n * 10) / 10
  return [round(b.x), round(b.y), round(b.width), round(b.height)]
}

export const spotIn = ([x, y, w, h]: Rect, s: Spot = {}): Point =>
  [Math.round(x + (s.dx ?? w * (s.x ?? 0.5))), Math.round(y + (s.dy ?? h * (s.y ?? 0.5)))]

/** 누를 때 두르는 테두리. 요소에서 떨어진 빈자리를 누르면 그 자리에 두른다 */
export function outline([x, y, w, h]: Rect, [px, py]: Point): Rect {
  const inside = px >= x && px <= x + w && py >= y && py <= y + h
  return inside ? [x, y, w, h] : [px - 20, py - 14, 40, 28]
}

/** 글자를 넣을 자리의 막대. 화면 안에서 돈다. 글을 고르고 있거나 넣을 곳이 없으면 null */
export function caret(): Rect | null {
  const el = document.activeElement
  if (!(el instanceof HTMLElement)) return null
  const style = getComputedStyle(el)
  const size = parseFloat(style.fontSize)
  const tall = size * 1.25
  if (style.caretColor === 'rgba(0, 0, 0, 0)' || style.textAlign === 'center') return null
  const round = (x: number, y: number, h: number): Rect => [Math.round(x * 2) / 2, Math.round(y * 2) / 2, 1.5, Math.round(h * 2) / 2]

  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    if (el.selectionStart === null || el.selectionStart !== el.selectionEnd) return null
    const lines = el.value.slice(0, el.selectionStart).split('\n')
    const pen = document.createElement('canvas').getContext('2d')!
    pen.font = style.font
    pen.letterSpacing = style.letterSpacing
    const text = el.type === 'password' ? '•'.repeat(lines[0]!.length) : lines.at(-1)!
    const box = el.getBoundingClientRect()
    const x = box.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft) + pen.measureText(text).width - el.scrollLeft
    if (el instanceof HTMLInputElement) return round(x, box.top + (box.height - tall) / 2, tall)
    const line = parseFloat(style.lineHeight) || size * 1.5
    return round(x, box.top + parseFloat(style.paddingTop) + line * (lines.length - 1) + (line - tall) / 2 - el.scrollTop, tall)
  }
  const selection = getSelection()
  if (!el.isContentEditable || !selection?.isCollapsed || !selection.anchorNode) return null
  const at = selection.getRangeAt(0).getClientRects()[0]
  if (at) return round(at.left, at.top, at.height)
  // 빈 줄에는 글자의 자리가 없다. 줄의 자리를 쓴다
  const node = selection.anchorNode
  const block = node instanceof HTMLElement ? node : node.parentElement!
  const b = block.getBoundingClientRect()
  const own = getComputedStyle(block)
  const h = parseFloat(own.fontSize) * 1.25
  return round(b.left + parseFloat(own.paddingLeft), b.top + parseFloat(own.paddingTop) + ((parseFloat(own.lineHeight) || h) - h) / 2, h)
}
