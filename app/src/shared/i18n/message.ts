/**
 * 글의 모양. ICU 메시지의 일부만 쓴다.
 *   {name}                                      값
 *   {n, plural, one {# note} other {# notes}}   수에 따라 다른 글. #은 그 수다
 *   <b>…</b>, <br/>                             꾸밈. 화면의 rich만 읽는다
 */
export type Value = string | number
export type Values = Readonly<Record<string, Value>>
export type Part = string | { value: string } | { plural: string; forms: Readonly<Record<string, Part[]>> }

const PLURAL = /^(\w+), plural, ?/

/** at은 여는 괄호의 자리. 짝이 되는 닫는 괄호의 자리를 돌려준다 */
function closing(text: string, at: number): number {
  let deep = 0
  for (let i = at; i < text.length; i++) {
    if (text[i] === '{') deep++
    else if (text[i] === '}' && !--deep) return i
  }
  return -1
}

export function parse(text: string, hash?: string): Part[] {
  const out: Part[] = []
  let plain = ''
  const flush = (): void => { if (plain) out.push(plain); plain = '' }
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!
    const end = c === '{' ? closing(text, i) : -1
    if (c === '#' && hash) {
      flush()
      out.push({ value: hash })
    } else if (end > i + 1) {
      flush()
      out.push(hole(text.slice(i + 1, end)))
      i = end
    } else plain += c
  }
  flush()
  return out
}
function hole(body: string): Part {
  const m = PLURAL.exec(body)
  if (!m) return { value: body }
  const forms: Record<string, Part[]> = {}
  for (let i = m[0].length; i < body.length;) {
    const open = body.indexOf('{', i)
    const end = open < 0 ? -1 : closing(body, open)
    if (end < 0) break
    forms[body.slice(i, open).trim()] = parse(body.slice(open + 1, end), m[1]!)
    i = end + 1
  }
  return { plural: m[1]!, forms }
}

/** '1,234'처럼 이미 적은 수도 받는다 */
const count = (v: Value | undefined): number => (typeof v === 'number' ? v : Number(String(v ?? '').replace(/[^\d]/g, '') || Number.NaN))
export function fill(parts: readonly Part[], values: Values, rules: Intl.PluralRules): string {
  let out = ''
  for (const p of parts) {
    if (typeof p === 'string') out += p
    else if ('value' in p) out += values[p.value] ?? `{${p.value}}`
    else {
      const n = count(values[p.plural])
      out += fill(p.forms[Number.isNaN(n) ? 'other' : rules.select(n)] ?? p.forms['other'] ?? [], values, rules)
    }
  }
  return out
}
/** 글에 끼우는 값의 이름. 검사가 언어끼리 견준다 */
export function valuesOf(parts: readonly Part[]): string[] {
  return [...new Set(parts.flatMap((p) => (typeof p === 'string' ? [] : 'value' in p ? [p.value] : [p.plural, ...Object.values(p.forms).flatMap(valuesOf)])))].sort()
}
