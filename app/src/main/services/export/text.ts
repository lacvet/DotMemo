/** HTML 트리 → 읽기 쉬운 일반 텍스트 */
import { readFileLink } from '../../../shared/file-link'
import { classes, type HEl, type HNode, type HRoot, isEl, textOf } from './hast'
import { tr } from '../../../shared/i18n'

const BLOCK = new Set(['p', 'div', 'section', 'article', 'details', 'summary', 'blockquote', 'figure', 'figcaption', 'header', 'footer', 'main', 'aside', 'nav', 'center', 'dl', 'dt', 'dd', 'caption'])

function inline(n: HNode): string {
  if (n.type === 'text') return n.value.replace(/\s*\n\s*/g, ' ')
  if (!isEl(n)) return ''
  if (n.tagName === 'br') return '\n'
  if (n.tagName === 'img') return tr('[이미지{x}]', { x: n.properties['alt'] ? `: ${String(n.properties['alt'])}` : '' })
  if (n.tagName === 'input') return n.properties['checked'] ? '[x]' : '[ ]'
  if (classes(n).includes('math')) return String(n.properties['dataTex'] ?? textOf(n))
  if ('dataFootnoteBackref' in n.properties) return ''
  const body = n.children.map(inline).join('')
  if ('dataFootnoteRef' in n.properties) return `[${body}]`
  const href = n.tagName === 'a' ? String(n.properties['href'] ?? '') : ''
  const to = readFileLink(href)?.path ?? (/^(https?|mailto):/i.test(href) ? href : '')
  return to && !to.endsWith(body) ? `${body} (${to})` : body
}
const isBlock = (n: HNode): n is HEl => isEl(n) && (BLOCK.has(n.tagName) || /^(h[1-6]|ul|ol|pre|table|hr)$/.test(n.tagName))
const indent = (s: string, pad: string, first = pad): string => s.split('\n').map((l, i) => ((i ? pad : first) + l).trimEnd()).join('\n')

function blocks(children: HNode[]): string[] {
  const out: string[] = []
  let run = ''
  const flush = (): void => {
    if (run.trim()) out.push(run.trim())
    run = ''
  }
  for (const c of children) {
    if (!isBlock(c)) {
      run += inline(c)
      continue
    }
    flush()
    const s = block(c)
    if (s.trim()) out.push(s)
  }
  flush()
  return out
}
function block(e: HEl): string {
  if (/^h[1-6]$/.test(e.tagName)) return e.tagName === 'h1' ? `${inline(e)}\n${'='.repeat(Math.min(60, [...inline(e)].reduce((n, c) => n + (c > '\u1100' ? 2 : 1), 0)))}` : `■ ${inline(e)}`
  if (classes(e).includes('math')) return inline(e)
  if (e.tagName === 'hr') return '-'.repeat(40)
  if (e.tagName === 'pre') return indent(textOf(e).replace(/\n$/, ''), '    ')
  if (e.tagName === 'blockquote') return indent(blocks(e.children).join('\n\n'), '> ')
  if (e.tagName === 'ul' || e.tagName === 'ol') {
    let no = Number(e.properties['start'] ?? 1)
    return e.children.filter((c) => isEl(c, 'li')).map((li) => {
      const task = classes(li as HEl).includes('task-list-item')
      const mark = e.tagName === 'ol' ? `${no++}. ` : task ? '' : '- '
      return indent(blocks((li as HEl).children).join('\n'), ' '.repeat(mark.length || 2), mark)
    }).join('\n')
  }
  if (e.tagName === 'table') {
    const rows: string[] = []
    const visit = (n: HEl): void => {
      for (const c of n.children) if (isEl(c, 'tr')) rows.push(c.children.filter((x) => isEl(x)).map((x) => inline(x).replace(/\s*\n\s*/g, ' / ').trim()).join('\t'))
        else if (isEl(c)) visit(c)
    }
    visit(e)
    return rows.join('\n')
  }
  return blocks(e.children).join(e.tagName === 'p' ? '\n' : '\n\n')
}
export const toText = (root: HRoot): string => blocks(root.children).join('\n\n')
