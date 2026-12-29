/** 의미가 같은지 비교하기 위한 표준형. 원문 표기(sid, raw, 구분자 모양)는 무시한다. */
import type { Mark, Node as PMNode } from '@tiptap/pm/model'

const IGNORED = new Set(['sid', 'raw', 'd', 'tail', 'form', 'marker', 'close', 'open'])
const attrs = (a: Record<string, unknown>): string =>
  JSON.stringify(Object.entries(a).filter(([k, v]) => !IGNORED.has(k) && v !== null && v !== ''))
const markKey = (m: Mark): string => (m.type.name === 'link' ? `link:${m.attrs['href']}` : m.type.name === 'html' ? `html:${m.attrs['open']}` : m.type.name)

export function canonInline(nodes: readonly PMNode[]): string {
  const parts: [string, string][] = []
  const push = (key: string, t: string): void => {
    const last = parts.at(-1)
    if (last?.[0] === key) last[1] += t
    else parts.push([key, t])
  }
  for (const n of nodes) {
    const marks = n.marks.filter((m) => m.type.name !== 'src')
    const key = marks.map(markKey).sort().join(',')
    if (n.isText) {
      if (marks.some((m) => m.type.name === 'code')) push(key, n.text!)
      // 공백에 걸린 서식은 Markdown으로 표현할 수 없으므로 비교하지 않는다
      else for (const t of n.text!.split(/(\s+)/)) if (t) push(t.trim() ? key : '', t.replace(/\u00a0/g, ' '))
    } else if (n.type.name === 'hardBreak') {
      const last = parts.at(-1)
      if (last?.[0] === '') last[1] = last[1].replace(/ {2,}$/, '')
      push('', '\n')
    } else push(`${key}#`, `<${n.type.name}${attrs(n.attrs)}>`)
  }
  return JSON.stringify(parts.filter(([, t]) => t))
}
export function canon(n: PMNode): string {
  if (n.isTextblock) return `${n.type.name}${n.type.name === 'paragraph' ? '' : attrs(n.attrs)}(${canonInline(Array.from({ length: n.childCount }, (_, i) => n.child(i)))})`
  const out: string[] = []
  n.forEach((c) => void out.push(canon(c)))
  return `${n.type.name}${attrs(n.attrs)}[${out.join(',')}]`
}
