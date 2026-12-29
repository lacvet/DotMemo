/**
 * 회의 녹음의 시각을 본문의 줄에 붙여 둔다. 본문에는 아무것도 적지 않으므로, 본문이 바뀔 때마다 앞뒤를 견줘 줄 번호를 고친다.
 * 어느 줄인지 알 수 없으면 짐작하지 않고 비운다. 비운 시각은 물결의 점으로만 보인다. 엉뚱한 줄에 붙은 시각은 없는 것보다 나쁘다.
 */
import { bare, type Pairs, pairLines } from './line-pairs'

export interface VoiceMark {
  /** 녹음의 처음부터 잰 시각(ms) */
  at: number
  kind: 'line' | 'flag'
  /** 본문의 줄 번호. 없으면 물결의 점으로만 보인다 */
  line: number | null
  /**
   * 그 줄의 글을 줄인 수. 그 본문에 하나뿐인 글일 때만 적는다. 없으면 다시 붙이지 않는다.
   * 되풀이되던 글이면 나중에 하나만 남아도 그 줄이라고 할 수 없다
   */
  hash: number | null
  /** 어느 녹음의 시각인지. 한 줄에 하나인 것은 녹음마다 따로 센다 */
  voice?: string
}

export const linesOf = (content: string): string[] => content.split(content.includes('\r') ? /\r\n|\n|\r/ : '\n')

/** 글을 53비트 수로 줄인다(cyrb53). 줄과 본문이 같은지 볼 때만 쓴다. 글은 되살릴 수 없다 */
export function digest(s: string): number {
  let a = 0xdeadbeef
  let b = 0x41c6ce57
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i)
    a = Math.imul(a ^ c, 2654435761)
    b = Math.imul(b ^ c, 1597334677)
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return 4294967296 * (2097151 & b) + (a >>> 0)
}
/** 이 줄의 글을 줄인 수. 글이 없는 줄이면 null */
export function hashOf(line: string | undefined): number | null {
  const t = bare(line ?? '')
  return t ? digest(t) : null
}

/** 한 본문의 줄에 적힌 글. 필요할 때 한 번만 센다 */
export class Texts {
  private map: Map<number, { count: number; line: number }> | null = null
  constructor(readonly lines: readonly string[]) {}

  /** 이 수의 글이 몇 줄 있는지와 처음 나온 자리 */
  find(hash: number): { count: number; line: number } | undefined {
    if (!this.map) {
      const map = (this.map = new Map<number, { count: number; line: number }>())
      this.lines.forEach((l, line) => {
        const h = hashOf(l)
        const had = h === null ? undefined : map.get(h)
        if (had) had.count++
        else if (h !== null) map.set(h, { count: 1, line })
      })
    }
    return this.map.get(hash)
  }
  /** 이 줄에 적어 둘 수. 본문에 하나뿐인 글이 아니면 null */
  own(line: number): number | null {
    const h = hashOf(this.lines[line])
    return h !== null && this.find(h)!.count === 1 ? h : null
  }
}

/**
 * 본문이 before에서 after로 바뀐 뒤의 시각들. marks는 이른 것부터 준다. 바뀌지 않은 시각은 받은 것을 그대로 돌려준다.
 * marks의 줄 번호는 before의 것이어야 한다. 그런지 모르면 settle을 먼저 거친다.
 */
export function follow<M extends VoiceMark>(marks: readonly M[], before: string, after: string): M[] {
  if (before === after || !marks.length) return [...marks]
  const a = linesOf(before)
  const now = new Texts(linesOf(after))
  const pairs = pairLines(a, now.lines)
  const next = marks.map((m): M => {
    if (m.line === null) return m
    const to = m.line < a.length ? pairs.to(m.line) : null
    return to === null ? moved(m, null, m.hash) : moved(m, to, now.own(to))
  })
  return seat(single(next, (_, i) => moved(marks[i]!, null, marks[i]!.hash)), now, pairs)
}
/** 줄마다 간 자리를 아는 때. 한 낱말을 모두 바꿨거나 기록을 합쳤을 때다 */
export function carry<M extends VoiceMark>(marks: readonly M[], after: string, to: (line: number) => number | null): M[] {
  const now = new Texts(linesOf(after))
  return single(marks.map((m) => {
    const line = m.line === null ? null : to(m.line)
    return line === null || line >= now.lines.length ? moved(m, null, m.line === null ? m.hash : null) : moved(m, line, now.own(line))
  }))
}
const moved = <M extends VoiceMark>(m: M, line: number | null, hash: number | null): M => (m.line === line && m.hash === hash ? m : { ...m, line, hash })
/** 녹음마다 따로 센 자리 */
const seatOf = (m: VoiceMark): string => `${m.voice ?? ''} ${m.line}`

/** 한 줄에 줄의 시각은 녹음마다 하나다. 두 줄을 합쳤으면 이른 것이 남는다 */
export function single<M extends VoiceMark>(marks: readonly M[], drop: (m: M, i: number) => M = (m) => moved(m, null, null)): M[] {
  const taken = new Set<string>()
  return marks.map((m, i) => {
    if (m.kind !== 'line' || m.line === null) return m
    if (taken.has(seatOf(m))) return drop(m, i)
    taken.add(seatOf(m))
    return m
  })
}
/** 지웠던 글이 새로 나타났으면 다시 붙인다. 본문에 그 글이 하나뿐이고 아직 시각이 없는 줄일 때만 */
function seat<M extends VoiceMark>(marks: M[], now: Texts, pairs: Pairs): M[] {
  if (!marks.some((m) => m.line === null && m.hash !== null) || !pairs.anyNew) return marks
  const taken = new Set(marks.flatMap((m) => (m.kind === 'line' && m.line !== null ? [seatOf(m)] : [])))
  return marks.map((m) => {
    const at = m.line === null && m.hash !== null ? now.find(m.hash) : undefined
    if (at?.count !== 1 || !pairs.isNew(at.line)) return m
    const back = moved(m, at.line, m.hash)
    if (m.kind === 'line' && taken.has(seatOf(back))) return m
    if (m.kind === 'line') taken.add(seatOf(back))
    return back
  })
}

/**
 * 앞 본문을 모를 때. 예전 버전에서 고쳤거나, 소리 파일에 적힌 시각을 처음 읽은 때다. 본문에 하나뿐인 같은 글에만 붙인다.
 * 줄 번호가 우연히 맞아도 믿지 않는다. 되풀이되는 글이면 어느 줄이었는지 알 수 없다.
 */
export function settle<M extends VoiceMark>(marks: readonly M[], content: string): M[] {
  const now = new Texts(linesOf(content))
  return single(marks.map((m) => {
    const at = m.hash === null ? undefined : now.find(m.hash)
    if (at?.count === 1) return moved(m, at.line, m.hash)
    return moved(m, null, at ? null : m.hash)
  }))
}
