/**
 * 버전 비교와 3방향 합치기. DB와 파일을 모르는 순수 함수만 둔다.
 * 두 컴퓨터가 서로 상의하지 않고 같은 결과를 내야 하므로, 모든 판단은 입력 값만으로 정해진다.
 */

/** 컴퓨터별로 몇 번째 수정까지 담고 있는지 */
export type Version = Record<string, number>

export function compare(a: Version, b: Version): 'same' | 'older' | 'newer' | 'apart' {
  let less = false
  let more = false
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const d = (a[k] ?? 0) - (b[k] ?? 0)
    if (d < 0) less = true
    else if (d > 0) more = true
  }
  return less && more ? 'apart' : less ? 'older' : more ? 'newer' : 'same'
}
/** 둘을 모두 담은 버전 */
export function join(a: Version, b: Version): Version {
  const out = { ...a }
  for (const [k, n] of Object.entries(b)) out[k] = Math.max(out[k] ?? 0, n)
  return out
}
/** 둘이 함께 알고 있는 마지막 지점 */
export function common(a: Version, b: Version): Version {
  const out: Version = {}
  for (const [k, n] of Object.entries(a)) if (b[k]) out[k] = Math.min(n, b[k])
  return out
}

// ── 본문 ──
interface Hunk { from: number; to: number; lines: string[] }
/** 차이가 이보다 많으면 줄 단위로 합치지 않는다 */
const MAX_EDITS = 2000

/** base를 next로 바꾸는 변경 목록 (Myers). 차이가 너무 많으면 null */
function hunks(base: string[], next: string[]): Hunk[] | null {
  let head = 0
  while (head < base.length && head < next.length && base[head] === next[head]) head++
  let tail = 0
  while (tail < base.length - head && tail < next.length - head && base[base.length - 1 - tail] === next[next.length - 1 - tail]) tail++
  const n = base.length - head - tail
  const m = next.length - head - tail
  if (!n && !m) return []
  const whole = (): Hunk[] => [{ from: head, to: head + n, lines: next.slice(head, head + m) }]
  if (!n || !m) return whole()

  const limit = Math.min(n + m, MAX_EDITS)
  const at = (v: Int32Array, d: number, k: number): number => v[k + d + 1]!
  const trace: Int32Array[] = []
  let prev = new Int32Array(3)
  let steps = -1
  search: for (let d = 0; d <= limit; d++) {
    const v = new Int32Array(2 * d + 5).fill(-1)
    for (let k = -d; k <= d; k += 2) {
      let x = 0
      if (d) {
        const down = k === -d || (k !== d && at(prev, d - 1, k - 1) < at(prev, d - 1, k + 1))
        x = down ? at(prev, d - 1, k + 1) : at(prev, d - 1, k - 1) + 1
      }
      while (x < n && x - k < m && base[head + x] === next[head + x - k]) x++
      v[k + d + 1] = x
      if (x >= n && x - k >= m) {
        trace.push(v)
        steps = d
        break search
      }
    }
    trace.push(v)
    prev = v
  }
  if (steps < 0) return null

  const out: Hunk[] = []
  let x = n
  let y = m
  for (let d = steps; d > 0; d--) {
    const v = trace[d - 1]!
    const k = x - y
    const down = k === -d || (k !== d && at(v, d - 1, k - 1) < at(v, d - 1, k + 1))
    const px = at(v, d - 1, down ? k + 1 : k - 1)
    const py = px - (down ? k + 1 : k - 1)
    // (px, py)에서 한 칸 움직인 뒤 같은 줄을 따라왔다
    const from = head + px
    const last = out[0]
    const edit: Hunk = down ? { from, to: from, lines: [next[head + py]!] } : { from, to: from + 1, lines: [] }
    if (last && last.from === edit.to) {
      last.from = edit.from
      last.lines = [...edit.lines, ...last.lines]
    } else out.unshift(edit)
    x = px
    y = py
  }
  return out
}

const sameLines = (a: string[], b: string[]): boolean => a.length === b.length && a.every((x, i) => x === b[i])

/**
 * 양쪽의 변경을 모두 담은 본문. 같은 곳을 서로 다르게 고쳤으면 null.
 * 같은 자리에 각자 줄을 추가한 경우에는 a의 줄, b의 줄 순서로 모두 남긴다.
 */
export function mergeText(base: string, a: string, b: string): string | null {
  if (a === b || b === base) return a
  if (a === base) return b
  const lines = base.split('\n')
  const ha = hunks(lines, a.split('\n'))
  const hb = hunks(lines, b.split('\n'))
  if (!ha || !hb) return null
  const out: string[] = []
  let pos = 0
  let i = 0
  let j = 0
  const take = (h: Hunk): void => {
    out.push(...lines.slice(pos, h.from), ...h.lines)
    pos = h.to
  }
  while (i < ha.length || j < hb.length) {
    const p = ha[i]
    const q = hb[j]
    if (!p || !q) {
      take((p ?? q)!)
      if (p) i++
      else j++
      continue
    }
    const insertP = p.from === p.to
    const insertQ = q.from === q.to
    const apart = insertP && insertQ ? p.from !== q.from : p.to <= q.from || q.to <= p.from
    if (apart) {
      if (p.from < q.from || (p.from === q.from && p.to <= q.from)) { take(p); i++ }
      else { take(q); j++ }
      continue
    }
    const from = Math.min(p.from, q.from)
    const to = Math.max(p.to, q.to)
    if (p.from === q.from && p.to === q.to && sameLines(p.lines, q.lines)) take(p)
    // 빈 줄 자리에 각자 쓴 글은 겹치는 수정이 아니다
    else if (lines.slice(from, to).every((x) => !x.trim()) && (ha[i + 1]?.from ?? Number.POSITIVE_INFINITY) >= to && (hb[j + 1]?.from ?? Number.POSITIVE_INFINITY) >= to)
      take({ from, to, lines: [...p.lines, ...q.lines] })
    else return null
    i++
    j++
  }
  out.push(...lines.slice(pos))
  return out.join('\n')
}

// ── 속성 ──
export type Value = string | number | boolean | null | Value[] | { [k: string]: Value }
export type Fields = Record<string, Value>
/** 열쇠 순서와 관계없이 같은 값이면 같은 글자 */
export function stable(v: Value | undefined): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}`
  return JSON.stringify(v ?? null)
}
const isMap = (v: Value | undefined): v is Fields => !!v && typeof v === 'object' && !Array.isArray(v)

/** 항목마다 바뀐 쪽을 고른다. 양쪽이 다르게 바꿨으면 late의 값을 쓴다. base를 모르면 비어 있던 것으로 본다. */
export function mergeFields(base: Fields | null, early: Fields, late: Fields): Fields {
  const out: Fields = {}
  for (const k of [...new Set([...Object.keys(early), ...Object.keys(late)])].sort()) {
    const o = base?.[k]
    const a = early[k]
    const b = late[k]
    // 태그처럼 순서 없는 목록: 어느 한쪽이 지운 것만 뺀다
    if (Array.isArray(a) && Array.isArray(b)) {
      const old = new Set((Array.isArray(o) ? o : []).map(stable))
      const inA = new Set(a.map(stable))
      const inB = new Set(b.map(stable))
      const keep = new Map([...a, ...b].map((v) => [stable(v), v]))
      out[k] = [...keep].filter(([s]) => (inA.has(s) && inB.has(s)) || !old.has(s)).sort(([x], [y]) => (x < y ? -1 : 1)).map(([, v]) => v)
    } else if (isMap(a) && isMap(b)) out[k] = mergeFields(isMap(o) ? o : null, a, b)
    else {
      const v = base && stable(b) === stable(o) ? a : b
      if (v !== undefined) out[k] = v
      else if (!base && a !== undefined) out[k] = a
    }
  }
  return out
}
