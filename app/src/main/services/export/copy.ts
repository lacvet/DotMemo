/** HTML 트리 → 클립보드에 함께 넣을 서식 있는 글과 일반 글. 색과 글꼴은 넣지 않아 붙여 넣는 쪽의 모양을 따른다. */
import { toHtml } from 'hast-util-to-html'
import { el, type HNode, type HRoot, isEl, textOf } from './hast'
import { tr } from '../../../shared/i18n'
import { toText } from './text'

/** 남길 속성. 나머지(class, style, id…)는 뺀다 */
const KEEP: Record<string, readonly string[]> = { a: ['href'], ol: ['start'], td: ['colSpan', 'rowSpan', 'align'], th: ['colSpan', 'rowSpan', 'align'] }

function plain(n: HNode): HNode[] {
  if (!isEl(n)) return n.type === 'text' ? [n] : []
  if (n.tagName === 'img') return [{ type: 'text', value: tr('[이미지{x}]', { x: n.properties['alt'] ? `: ${String(n.properties['alt'])}` : '' }) }]
  if (n.tagName === 'input') return [{ type: 'text', value: n.properties['checked'] ? '☑' : '☐' }]
  const children = n.children.flatMap(plain)
  if (n.tagName === 'span' || n.tagName === 'font') return children
  const props = Object.fromEntries((KEEP[n.tagName] ?? []).flatMap((k) => (n.properties[k] === undefined ? [] : [[k, n.properties[k]]])))
  // 표의 선은 속성으로 적어야 메일과 문서에서 보인다
  return [el(n.tagName, n.tagName === 'table' ? { border: 1, cellSpacing: 0, cellPadding: 4 } : props, children)]
}
/** 일반 글에서는 제목의 단계가 모두 '■'로 보이므로 작은 제목은 '□'로 적는다 */
const levels = (n: HNode): HNode => (isEl(n) && /^h[3-6]$/.test(n.tagName) ? el('p', {}, [`□ ${textOf(n)}`]) : n)

export const toCopy = (root: HRoot): { html: string; text: string } => ({
  html: toHtml({ type: 'root', children: root.children.flatMap(plain) } as never),
  text: `${toText({ type: 'root', children: root.children.map(levels) })}\n`
})
