/** 첨부 파일 속 글을 찾는 규칙. 색인에는 두 글자 조각만 넣고, 원문에서 실제로 적힌 자리를 확인한다 */
import { squeeze } from './spacing'

const letters = (text: string): string[] => [...text.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')]

/** 글자와 숫자만 남겨 겹치는 두 글자로 자른다: '견적서 v2' → '견적 적서 서v v2 2' */
export function grams(text: string): string {
  const s = letters(text)
  return s.map((c, i) => c + (s[i + 1] ?? '')).join(' ')
}

/** 찾을 말 → FTS5 구문. 글자나 숫자가 없으면 null */
export function phrase(term: string): string | null {
  const s = letters(term)
  if (!s.length) return null
  // 한 글자는 그 글자로 시작하는 조각을 모두 받는다
  if (s.length === 1) return `"${s[0]}"*`
  return `"${s.slice(0, -1).map((c, i) => c + s[i + 1]!).join(' ')}"`
}

export interface Located {
  at: number
  /** 글에 적힌 모양 그대로 */
  written: string
  /** 띄어쓰기만 다르다 */
  spaced: boolean
}

const plain = (c: string): string => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const find = (text: string, pattern: string, spaced: boolean): Located | null => {
  const m = new RegExp(pattern, 'iu').exec(text)
  return m && { at: m.index, written: m[0], spaced }
}

/** 글에서 그 말이 적힌 자리. 글은 NFC다. exact면 띄어쓰기를 다르게 쓴 것은 받지 않는다 */
export function locate(text: string, term: string, exact: boolean): Located | null {
  const word = term.normalize('NFC')
  if (!word) return null
  const as = find(text, plain(word), false)
  if (as) return as
  // 숫자는 쉼표를 빼고 견준다: 1234000과 1,234,000
  const digits = word.replaceAll(',', '')
  if (/^\d+$/.test(digits)) return find(text, [...digits].join(',?'), false)
  const chars = [...word]
  if (chars.length >= 3) {
    // PDF는 낱말 가운데에서 줄이 바뀐다. 빈칸이 줄 바꿈이 되기도 한다
    const wrapped = chars.map((c, i) => (c === ' ' ? '(?: |\\r?\\n)' : plain(c) + (i < chars.length - 1 && chars[i + 1] !== ' ' ? '(?:\\r?\\n)?' : ''))).join('')
    const found = find(text, wrapped, false)
    if (found) return found
  }
  const s = exact ? null : squeeze(word)
  return s ? find(text, [...s].map(plain).join(' *'), true) : null
}
