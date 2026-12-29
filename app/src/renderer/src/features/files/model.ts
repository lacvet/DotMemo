/** 파일 줄과 보기 창이 함께 쓰는 셈 */
import { highlight } from '../../lib/highlight'
import type { FileKind } from '../../lib/api'

/** 파일 종류의 색 */
export function toneOf(kind: FileKind, name: string): string {
  if (kind === 'xlsx' || /\.csv$/i.test(name)) return 'var(--success)'
  if (kind === 'pdf' || kind === 'pptx') return 'var(--danger)'
  return kind === 'image' ? 'var(--text-2)' : 'var(--info)'
}

export interface Piece { text: string; hit: boolean }

/** 긴 이름은 가운데를 줄인다. 확장자와 '_v3' 같은 끝이 늘 보이게 끝 글자는 따로 둔다 */
const TAIL = 10
export function splitName(name: string, terms: readonly string[]): { head: Piece[]; tail: Piece[] } {
  const parts = highlight(name, terms)
  const chars = [...name]
  if (chars.length <= TAIL + 4) return { head: parts, tail: [] }
  let left = chars.slice(0, -TAIL).join('').length
  const head: Piece[] = []
  const tail: Piece[] = []
  for (const p of parts) {
    if (left >= p.text.length) head.push(p)
    else if (left <= 0) tail.push(p)
    else {
      head.push({ text: p.text.slice(0, left), hit: p.hit })
      tail.push({ text: p.text.slice(left), hit: p.hit })
    }
    left -= p.text.length
  }
  return { head, tail }
}
