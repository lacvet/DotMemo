/**
 * 두 본문의 줄을 짝짓는다. 보통의 비교 도구와 달리, 어느 쪽인지 알 수 없는 줄은 짝을 짓지 않는다.
 * '확인' 두 줄 가운데 하나를 지웠으면 무엇이 남았는지 글만 보고는 알 수 없다.
 */
const MARKS = /^(?:[ \t]+|>|(?:[-*+]|\d{1,9}[.)]|\[[ xX]\]|#{1,6})(?=[ \t]|$))+/
/** 표시는 줄의 맨 앞에만 있다. 표시만 수백만 번 이어진 줄에서 정규식이 쌓을 자리가 모자라 멈추지 않게 한다 */
const HEAD = 1000
/** 들여쓰기, 목록과 제목의 표시, 체크 상자를 뗀 글. 이것만 바뀐 줄은 같은 줄이다 */
export const bare = (line: string): string => (line.length > HEAD ? line.slice(0, HEAD).replace(MARKS, '') + line.slice(HEAD) : line.replace(MARKS, '')).trimEnd()

export interface Pairs {
  /** 앞 본문의 줄이 간 자리. 없어졌거나 알 수 없으면 null */
  to(line: number): number | null
  /** 뒤 본문에서 새로 나타난 줄 */
  isNew(line: number): boolean
  readonly anyNew: boolean
}
const NONE = -1
/** 글을 고친 줄로 볼 비슷함. 긴 쪽의 반이 같거나, 짧은 쪽이 거의 다 남아 있다(이어 쓰거나 줄인 줄) */
const HALF = 0.5
const MOST = 0.6
/** 비슷한 줄을 서로 다 견줄 때 읽는 글자 수. 10ms쯤이다. 이보다 크면 같은 차례의 줄만 본다 */
const WIDE = 250_000
/** 큰 묶음에서 옆 줄이 더 비슷한지 볼 자리의 수 */
const PROBES = 64

export function pairLines(a: readonly string[], b: readonly string[]): Pairs {
  let head = 0
  while (head < a.length && head < b.length && a[head] === b[head]) head++
  let tail = 0
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++
  const w = new Work(a, b, head, tail)
  w.run()
  return w
}

class Work implements Pairs {
  /** 가운데(앞뒤의 같은 줄을 뺀 곳)의 짝. 줄 번호는 본문의 것이다 */
  private readonly ab: Int32Array
  private readonly ba: Int32Array
  /** 어느 줄인지 알 수 없는 앞 본문의 줄 */
  private readonly unsure = new Set<number>()
  /** 차례가 바뀐, 옮긴 줄 */
  private readonly hopped = new Set<number>()
  private readonly cut: { a: number; b: number }

  constructor(private a: readonly string[], private b: readonly string[], private head: number, tail: number) {
    this.cut = { a: a.length - tail, b: b.length - tail }
    this.ab = new Int32Array(this.cut.a - head).fill(NONE)
    this.ba = new Int32Array(this.cut.b - head).fill(NONE)
  }
  // ── 결과 ──
  private raw(i: number): number {
    return i < this.head ? i : i >= this.cut.a ? i - this.cut.a + this.cut.b : this.ab[i - this.head]!
  }
  private back(j: number): number {
    return j < this.head ? j : j >= this.cut.b ? j - this.cut.b + this.cut.a : this.ba[j - this.head]!
  }
  to(i: number): number | null {
    const j = this.unsure.has(i) ? NONE : this.raw(i)
    return j === NONE ? null : j
  }
  isNew = (j: number): boolean => this.back(j) === NONE
  get anyNew(): boolean {
    return this.ba.includes(NONE)
  }

  // ── 짝짓기 ──
  private join(i: number, j: number): void {
    this.ab[i - this.head] = j
    this.ba[j - this.head] = i
  }
  run(): void {
    const { head, cut } = this
    if (cut.a > head && cut.b > head) {
      const chain = this.anchors()
      this.gaps(chain)
    }
    this.slides()
  }
  /** 두 본문에 하나씩만 있는 같은 줄을 짝짓고 옆으로 넓힌다. 차례가 바뀌지 않은 짝을 돌려준다 */
  private anchors(): [number, number][] {
    const { a, b, head, cut } = this
    if (cut.a - head === 1 && cut.b - head === 1) return []
    const pair = (x: Map<string, number>, y: Map<string, number>): void => {
      for (const [t, i] of x) {
        const j = y.get(t)
        if (!t || i < head || i >= cut.a || j === undefined || j < head || j >= cut.b) continue
        if (this.raw(i) === NONE && this.back(j) === NONE) this.join(i, j)
      }
    }
    const [x, y] = [once(a, (s) => s), once(b, (s) => s)]
    pair(x, y)
    // 표시만 바뀐 줄. 글 그대로도 되풀이되는 줄은 표시를 떼어도 되풀이된다
    const left = (m: Map<string, number>, from: number, to: number, at: (n: number) => number): boolean => [...m.values()].some((n) => n >= from && n < to && at(n) === NONE)
    if (left(x, head, cut.a, (i) => this.raw(i)) && left(y, head, cut.b, (j) => this.back(j))) pair(once(a, bare), once(b, bare))
    // 차례가 그대로인 것부터 넓힌다. 옮긴 줄의 옆은 원래 이웃이 아닐 수 있다
    const steady = new Set(this.chain().map(([i]) => i))
    const all = [...this.pairs()]
    for (const [i, j] of [...all.filter(([i]) => steady.has(i)), ...all.filter(([i]) => !steady.has(i))]) {
      this.widen(i, j, 1)
      this.widen(i, j, -1)
    }
    const chain = this.chain()
    const kept = new Set(chain.map(([i]) => i))
    for (const [i] of this.pairs()) if (!kept.has(i)) this.hopped.add(i)
    return chain
  }
  private *pairs(): Generator<[number, number]> {
    for (let k = 0; k < this.ab.length; k++) if (this.ab[k] !== NONE) yield [k + this.head, this.ab[k]!]
  }
  private widen(i: number, j: number, by: 1 | -1): void {
    const { a, b, head, cut } = this
    for (;;) {
      i += by
      j += by
      if (i < head || i >= cut.a || j < head || j >= cut.b || a[i] !== b[j] || this.raw(i) !== NONE || this.back(j) !== NONE) return
      this.join(i, j)
    }
  }
  /** 차례가 바뀌지 않은 가장 긴 짝들 */
  private chain(): [number, number][] {
    const list = [...this.pairs()]
    const ends: number[] = []
    const from = new Int32Array(list.length).fill(NONE)
    list.forEach(([, j], k) => {
      let [lo, hi] = [0, ends.length]
      while (lo < hi) {
        const mid = (lo + hi) >> 1
        if (list[ends[mid]!]![1] < j) lo = mid + 1
        else hi = mid
      }
      if (lo) from[k] = ends[lo - 1]!
      ends[lo] = k
    })
    const out: [number, number][] = []
    for (let k = ends.at(-1) ?? NONE; k !== NONE; k = from[k]!) out.push(list[k]!)
    return out.reverse()
  }
  /** 짝과 짝 사이에 남은 줄에서 글을 고친 줄을 찾는다 */
  private gaps(chain: readonly [number, number][]): void {
    let [i, j] = [this.head, this.head]
    for (const [x, y] of [...chain, [this.cut.a, this.cut.b] as const]) {
      const left = range(i, x).filter((k) => this.raw(k) === NONE)
      const right = range(j, y).filter((k) => this.back(k) === NONE)
      if (left.length && right.length) this.edited(left, right)
      ;[i, j] = [x + 1, y + 1]
    }
  }
  private edited(left: readonly number[], right: readonly number[]): void {
    const { a, b } = this
    const x = left.map((i) => plain(a[i]!))
    const y = right.map((j) => plain(b[j]!))
    const [inLeft, inRight] = [new Set(left.map((i) => a[i]!)), new Set(right.map((j) => b[j]!))]
    // 같은 줄이 저쪽의 다른 자리에 있으면 옮긴 것일 수 있다
    const stays = (k: number): boolean => a[left[k]!] === b[right[k]!] || (!inRight.has(a[left[k]!]!) && !inLeft.has(b[right[k]!]!) && likeness(x[k]!, y[k]!) > 0)
    const long = (l: readonly string[]): number => l.reduce((n, t) => n + t.length, 0)
    const small = long(x) * y.length + long(y) * x.length <= WIDE
    if (left.length === right.length && left.every((_, k) => stays(k)) && inOrder(x, y, small)) {
      left.forEach((i, k) => { this.join(i, right[k]!) })
      return
    }
    if (!small) return
    // 저쪽에 똑같은 글이 있으면 고친 줄이 아니라 옮겼거나 되풀이되는 줄이다
    const [bareLeft, bareRight] = [new Set(x), new Set(y)]
    const [free, open] = [x.map((t) => !bareRight.has(t)), y.map((t) => !bareLeft.has(t))]
    this.torn(left, right, x, y, free, open)
    const score = x.map((t, k) => y.map((u, n) => (free[k] && open[n] ? likeness(t, u) : 0)))
    const found: [number, number][] = []
    score.forEach((row, k) => {
      const n = row.findIndex((v) => v > 0)
      // 조금이라도 비슷한 줄이 둘이면 어느 쪽인지 알 수 없다. 더 비슷한 쪽이 새로 쓴 줄일 수 있다
      if (n >= 0 && row.every((v, m) => m === n || !v) && score.every((r, m) => m === k || !r[n]!)) found.push([k, n])
    })
    // 줄 수가 같으면 그 자리에서 고친 것이다. 다른 자리의 비슷한 줄은 우연이다
    const level = left.length === right.length
    for (const [k, n] of found) if ((!level || k === n) && found.every(([m, p]) => m === k || m < k === p < n)) this.join(left[k]!, right[n]!)
  }
  /** 한 줄을 둘로 나누었으면 앞줄로 가고, 두 줄을 합쳤으면 둘 다 그 줄로 간다 */
  private torn(left: readonly number[], right: readonly number[], x: string[], y: string[], free: boolean[], open: boolean[]): void {
    const [p, q] = [x.map(squash), y.map(squash)]
    for (let k = 0; k < left.length; k++)
      for (let n = 0; n < right.length; n++) {
        if (!free[k] || !open[n] || !p[k] || !q[n]) continue
        if (right[n + 1] === right[n]! + 1 && open[n + 1] && q[n + 1] && p[k] === q[n]! + q[n + 1]!) {
          free[k] = open[n] = open[n + 1] = false
          this.join(left[k]!, right[n]!)
        } else if (left[k + 1] === left[k]! + 1 && free[k + 1] && p[k + 1] && q[n] === p[k]! + p[k + 1]!) {
          free[k] = free[k + 1] = open[n] = false
          this.join(left[k]!, right[n]!)
          this.ab[left[k + 1]! - this.head] = right[n]!
        }
      }
  }

  // ── 알 수 없는 줄 ──
  /** 차례대로 이어지는 짝과 짝 사이를 하나씩 본다 */
  private slides(): void {
    let [i, j] = [this.head, this.head]
    for (let k = this.head; k <= this.cut.a; k++) {
      const to = k === this.cut.a ? this.cut.b : this.hopped.has(k) ? NONE : this.raw(k)
      if (to === NONE) continue
      if (k > i || to > j) this.doubt(i, k, j, to)
      ;[i, j] = [k + 1, to + 1]
    }
  }
  /**
   * 앞 본문의 [i, x)가 없어지고 뒤 본문의 [j, y)가 생겼다.
   * 이 묶음이 위아래로 미끄러져도 결과가 같으면 그 안의 줄은 어느 것이 남았는지 알 수 없다.
   * [가 나 가 나]에서 두 줄을 지우면 [가 나]가 남지만, 앞의 둘일 수도 뒤의 둘일 수도 있다. 옮긴 줄도 지우고 넣은 것으로 본다.
   */
  private doubt(i: number, x: number, j: number, y: number): void {
    const { a, b } = this
    const say = (n: number): void => { if (n !== NONE) this.unsure.add(n) }
    if (j >= y) {
      for (let k = 1; i - k >= 0 && a[i - k] === a[x - k]; k++) say(i - k)
      for (let k = 0; x + k < a.length && a[i + k] === a[x + k]; k++) say(x + k)
    } else if (i >= x) {
      for (let k = 1; j - k >= 0 && b[j - k] === b[y - k]; k++) say(this.back(j - k))
      for (let k = 0; y + k < b.length && b[j + k] === b[y + k]; k++) say(this.back(y + k))
    } else {
      const lost = new Set(a.slice(i, x))
      const born = b.slice(j, y)
      // 겹치는 글 없이 줄 수가 같으면 그 자리에서 다시 쓴 것이라 이웃은 흔들리지 않는다
      if (x - i === y - j && !born.some((t) => lost.has(t))) return
      for (const t of born) lost.add(t)
      for (let n = i - 1; n >= 0 && lost.has(a[n]!); n--) say(n)
      for (let n = x; n < a.length && lost.has(a[n]!); n++) say(n)
    }
  }
}

const range = (from: number, to: number): number[] => Array.from({ length: Math.max(0, to - from) }, (_, k) => from + k)
/** 한 번만 나오는 글과 그 줄 */
function once(lines: readonly string[], text: (s: string) => string): Map<string, number> {
  const seen = new Map<string, number>()
  lines.forEach((l, i) => {
    const t = text(l)
    seen.set(t, seen.has(t) ? NONE : i)
  })
  for (const [t, i] of seen) if (i === NONE) seen.delete(t)
  return seen
}
/** 한글을 낱자로 푼다. 조합하던 'ㄱ'과 다 쓴 '가격'의 앞이 같아진다 */
const plain = (line: string): string => bare(line).normalize('NFKD')
/** 나누거나 합친 줄을 견줄 때는 띄어쓰기와, 줄 머리에 오면 표시가 되는 글자를 보지 않는다 */
const squash = (s: string): string => s.replace(/\d{1,9}[.)]|[\s\-*+>#[\]xX]/g, '')
/** 같은 차례의 줄보다 더 비슷한 다른 줄이 없는지. 있으면 앞이나 뒤로 밀렸거나 자리를 바꾼 것이다 */
function inOrder(x: readonly string[], y: readonly string[], small: boolean): boolean {
  const all = range(0, x.length)
  const look = small ? all : range(0, PROBES).map((n) => Math.floor((n * x.length) / PROBES))
  return look.every((k) => {
    const own = likeness(x[k]!, y[k]!)
    return (small ? all : [k - 1, k + 1]).every((n) => n === k || y[n] === undefined || (likeness(x[k]!, y[n]!) <= own && likeness(x[n]!, y[k]!) <= own))
  })
}
/** 얼마나 같은 글인지. 글을 고친 같은 줄로 보기에 모자라면 0 */
function likeness(x: string, y: string): number {
  const [short, long] = [Math.min(x.length, y.length), Math.max(x.length, y.length)]
  if (!short) return 0
  let same = 0
  while (same < short && x[same] === y[same]) same++
  let end = 0
  while (end < short - same && x[x.length - 1 - end] === y[y.length - 1 - end]) end++
  const near = enough(same + end, short, long)
  // 가운데 여러 곳을 고친 줄. 이웃한 두 글자가 얼마나 남았는지 본다
  return near || (short > 2 ? enough(shared(x, y), short - 1, long - 1) : 0)
}
const enough = (n: number, short: number, long: number): number => (n >= long * HALF || n >= short * MOST ? n / long : 0)
function shared(x: string, y: string): number {
  const seen = new Map<string, number>()
  for (let i = 1; i < x.length; i++) {
    const t = x.slice(i - 1, i + 1)
    seen.set(t, (seen.get(t) ?? 0) + 1)
  }
  let n = 0
  for (let i = 1; i < y.length; i++) {
    const t = y.slice(i - 1, i + 1)
    const left = seen.get(t) ?? 0
    if (!left) continue
    seen.set(t, left - 1)
    n++
  }
  return n
}
