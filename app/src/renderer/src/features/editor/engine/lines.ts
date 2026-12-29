/** 줄 단위 원문. 개행 문자(CRLF/LF/CR)를 줄마다 그대로 들고 있는다. */
export interface Line {
  t: string
  e: string
}
export function splitLines(src: string): Line[] {
  const out: Line[] = []
  let from = 0
  for (const m of src.matchAll(/\r\n|\n|\r/g)) {
    out.push({ t: src.slice(from, m.index), e: m[0] })
    from = m.index + m[0].length
  }
  if (from < src.length) out.push({ t: src.slice(from), e: '' })
  return out
}
export const joinLines = (lines: readonly Line[]): string => lines.map((l) => l.t + l.e).join('')
/** 마지막 줄의 개행을 뺀 원문 */
export const rawOf = (lines: readonly Line[]): string => lines.map((l, i) => (i === lines.length - 1 ? l.t : l.t + l.e)).join('')
export const isBlank = (t: string): boolean => /^[ \t]*$/.test(t)

/** 앞 공백의 칸 수(탭은 4칸 단위) */
export function indentOf(t: string): number {
  let col = 0
  for (const c of t) {
    if (c === ' ') col++
    else if (c === '\t') col += 4 - (col % 4)
    else break
  }
  return col
}
/** 앞에서 cols칸을 떼어 낸다. 탭 중간이 잘리면 남는 칸은 공백으로 채운다 */
export function stripCols(t: string, cols: number): string {
  let col = 0
  let i = 0
  while (i < t.length && col < cols) {
    if (t[i] === ' ') col++
    else if (t[i] === '\t') col += 4 - (col % 4)
    else break
    i++
  }
  return ' '.repeat(Math.max(0, col - cols)) + t.slice(i)
}
/** 문서에서 더 많이 쓰인 개행. 없으면 LF */
export function dominantEol(src: string): string {
  const crlf = src.match(/\r\n/g)?.length ?? 0
  const lf = (src.match(/\n/g)?.length ?? 0) - crlf
  return crlf > lf ? '\r\n' : '\n'
}
