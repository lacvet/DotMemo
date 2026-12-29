/**
 * 비슷한 글자 찾기. 받아쓴 글은 틀릴 수 있어 적은 그대로와 함께 소리가 비슷한 줄도 찾는다(계획 7절).
 * 0단계를 잴 때 쓴 기준과 같다: NFC, 소문자, 빈칸과 부호를 뺀다. 세 글자부터는 자모로 풀어
 * 줄의 어느 부분과든 편집 거리가 자모 수의 4분의 1 아래거나 같으면 맞는다.
 */

export const plain = (text: string): string => text.normalize('NFC').toLowerCase().replace(/[^0-9a-z가-힣]/g, '')
const NEAR_FROM = 3
const PART = 0.25
/** 비트 셈에 담는 길이 */
const BITS = 31

/** 글의 어느 부분과든 q와의 편집 거리가 가장 작은 값. 짧은 q는 Myers의 비트 셈으로 한다 */
function closest(q: string, masks: ReadonlyMap<number, number>, text: string): number {
  const m = q.length
  if (m <= BITS) {
    let pv = -1
    let mv = 0
    let score = m
    let best = m
    const top = 1 << (m - 1)
    for (let i = 0; i < text.length; i++) {
      const eq = masks.get(text.charCodeAt(i)) ?? 0
      const xh = (((eq & pv) + pv) ^ pv) | eq
      let ph = mv | ~(xh | pv)
      let mh = pv & xh
      if (ph & top) score++
      else if (mh & top) score--
      if (score < best) best = score
      // 줄의 어디에서나 시작할 수 있으므로 첫 칸은 늘 0이다
      ph <<= 1
      mh <<= 1
      pv = mh | ~((eq | mv) | ph)
      mv = ph & (eq | mv)
    }
    return best
  }
  let column = Int32Array.from({ length: m + 1 }, (_, i) => i)
  let next = new Int32Array(m + 1)
  let best = m
  for (let j = 0; j < text.length; j++) {
    next[0] = 0
    for (let i = 1; i <= m; i++) next[i] = Math.min(column[i]! + 1, next[i - 1]! + 1, column[i - 1]! + (q[i - 1] === text[j] ? 0 : 1))
    best = Math.min(best, next[m]!)
    ;[column, next] = [next, column]
  }
  return best
}

export interface Matcher {
  /** 적은 그대로. 띄어쓰기는 보지 않는다 */
  exact(line: string): boolean
  /** 비슷한 글자까지 */
  near(line: string): boolean
}

/** 찾는 말에 남는 글자가 없으면 null */
export function matcher(query: string): Matcher | null {
  const word = plain(query)
  if (!word) return null
  const exact = (line: string): boolean => plain(line).includes(word)
  if ([...word].length < NEAR_FROM) return { exact, near: exact }
  const q = word.normalize('NFD')
  const most = Math.floor(q.length * PART)
  const masks = new Map<number, number>()
  if (q.length <= BITS) for (let i = 0; i < q.length; i++) masks.set(q.charCodeAt(i), (masks.get(q.charCodeAt(i)) ?? 0) | (1 << i))
  return { exact, near: (line) => closest(q, masks, plain(line).normalize('NFD')) <= most }
}

/** 빈칸과 부호를 뺀 글자(jamo면 자모)와, 그것이 온 원래 글자의 번호 */
function flat(line: string, jamo: boolean): { out: string; from: number[] } {
  let out = ''
  const from: number[] = []
  let i = 0
  for (const ch of line) {
    const kept = plain(ch)
    for (const x of jamo ? kept.normalize('NFD') : kept) {
      out += x
      from.push(i)
    }
    i++
  }
  return { out, from }
}
/** q와 편집 거리가 most 아래거나 같은 가장 가까운 토막 [처음, 끝). 시작한 자리를 함께 셈한다 */
function stretch(q: string, text: string, most: number): [number, number] | null {
  const m = q.length
  let column = Array.from({ length: m + 1 }, (_, i) => i)
  let began = new Array<number>(m + 1).fill(0)
  let best: [number, number, number] | null = null
  for (let j = 1; j <= text.length; j++) {
    const next = [0]
    const starts = [j]
    for (let i = 1; i <= m; i++) {
      let cost = column[i - 1]! + (q[i - 1] === text[j - 1] ? 0 : 1)
      let start = began[i - 1]!
      if (column[i]! + 1 < cost) [cost, start] = [column[i]! + 1, began[i]!]
      if (next[i - 1]! + 1 < cost) [cost, start] = [next[i - 1]! + 1, starts[i - 1]!]
      next.push(cost)
      starts.push(start)
    }
    ;[column, began] = [next, starts]
    if (column[m]! <= most && (!best || column[m]! < best[0])) best = [column[m]!, began[m]!, j]
  }
  return best && [best[1], best[2]]
}
/** 맞은 줄에서 표시할 자리 [처음, 끝). 글자는 NFC 글의 코드 포인트로 센다. matcher가 맞다고 하지 않는 줄은 null */
export function spanOf(query: string): ((line: string) => [number, number] | null) | null {
  const word = plain(query)
  if (!word) return null
  const fuzzy = [...word].length >= NEAR_FROM
  return (line) => {
    const whole = flat(line, false)
    const at = whole.out.indexOf(word)
    if (at >= 0) return [whole.from[at]!, whole.from[at + word.length - 1]! + 1]
    if (!fuzzy) return null
    const q = word.normalize('NFD')
    const split = flat(line, true)
    const hit = stretch(q, split.out, Math.floor(q.length * PART))
    return hit && [split.from[hit[0]] ?? 0, split.from[hit[1] - 1]! + 1]
  }
}
