/**
 * 두 장 사이에 화면이 얼마나 움직였는지 찾는다. 틀리게 붙이면 줄이 말없이 빠지므로, 확실하지 않으면 모른다고 한다.
 *   1. 줄마다의 평균 밝기로 있을 법한 거리를 여럿 뽑는다.
 *   2. 거리마다 작은 칸을 견주어 맞지 않는 칸을 센다. 배율이 125%나 150%면 줄마다 한 점씩 어긋나므로 칸마다 위아래 한 점은 봐준다.
 *   3. 가장 잘 맞는 거리가 다른 거리보다 뚜렷이 나을 때만 받는다.
 */
import { type Face, TILE } from './face'

export interface Zone {
  /** 움직이지 않는 머리글과 바닥글의 높이(점) */
  top: number
  bottom: number
  /** 볼 칸의 열. 움직이지 않는 옆 막대는 뺀다 */
  cols: readonly number[]
}
export type Found =
  /** by: 아래로 내린 거리(점). 위로 올렸으면 음수 */
  | { type: 'moved'; by: number; zone: Zone }
  /** same: 여러 거리가 똑같이 맞는다. 똑같은 줄이 이어진다 · lost: 맞는 거리가 없다 */
  | { type: 'unsure'; why: 'same' | 'lost'; zone: Zone }

/** 칸의 평균 차이가 이보다 크면 맞지 않는다고 본다 */
const OFF = 6
/** 무늬가 있는 칸이 이만큼은 맞아야 한다. 안 맞는 줄을 머리글로 보고 뺀 뒤에는 근거를 스스로 줄인 것이라 더 많아야 한다 */
const ENOUGH = { plain: 40, trimmed: 120 }
/** 이만큼만 맞아도 다른 거리를 의심할 근거는 된다 */
const DOUBT = 12
/** 맞지 않아도 되는 칸의 비율. 움직이는 그림이나 떠 있는 단추 때문이다 */
const LOOSE = 0.25
/** 맞는 칸이 이만큼 있어야 LOOSE까지 봐준다. 적으면 그만큼 더 잘 맞아야 한다 */
const PLENTY = 800
/** 맞는 칸이 이 비율보다 적은 거리는 견줄 만한 근거가 아니다. 겨우 몇 줄이 우연히 겹쳤다 */
const WEAK = 0.25
/** 다른 거리였다면 맞지 않았을 칸이 이보다는 많아야 한다 */
const CLEAR = 5
/**
 * 틀린 거리에서도 몇 줄은 우연히 이어 맞는다. 그 가운데 가장 긴 것의 몇 배는 이어서 맞아야 하는지. 번호 없이 값만 드물게 다른 표를
 * 겹치지 않을 만큼 멀리 뛰면(Page Down) 열 줄 남짓이 우연히 맞는다. 화면의 WIDE보다 좁게 겹쳤으면 견줄 줄이 적어 더 많아야 한다
 */
const LUCK = { wide: 2, narrow: 4 }
const WIDE = 0.45
/** 머리글과 바닥글을 빼고 겹치는 높이가 이보다 작으면 믿지 않는다. 표의 두 줄쯤이다 */
const OVERLAP = 96
/** 보이는 높이의 이만큼을 넘게 움직였다고 하면 믿지 않는다. 멀리 뛰면 비슷한 내용이 한 뼘쯤 우연히 겹친다 */
const FAR = 0.7
/** 움직였다고 믿을 수 있는 가장 먼 거리 */
const reach = (h: number, { top, bottom }: Pick<Zone, 'top' | 'bottom'>): number => Math.floor(Math.min(h * FAR, h - top - bottom - OVERLAP))
const CANDIDATES = 40
/** 머리글과 바닥글이 차지할 수 있는 높이의 비율 */
const EDGE = 0.2

/** a의 (c, ya) 칸과 b의 (c, yb) 칸의 차이. 점마다의 평균 */
function apart(a: Face, b: Face, c: number, ya: number, yb: number, limit: number): number {
  const { w } = a
  const wide = Math.min(TILE.w, w)
  let sum = 0
  for (let i = 0; i < TILE.h; i++) {
    let p = (ya + i) * w + c * TILE.w
    let q = (yb + i) * w + c * TILE.w
    for (let x = 0; x < wide; x++) sum += Math.abs(a.px[p++]! - b.px[q++]!)
    if (sum > limit) return Infinity
  }
  return sum
}
const LIMIT = OFF * TILE.w * TILE.h

/** 위아래 한 점까지 봐주며 가장 비슷한 곳을 찾는다. off: 봐준 쪽. 맞는 곳이 없으면 null */
function nearest(a: Face, b: Face, c: number, ya: number, yb: number, limit = LIMIT): number | null {
  let [best, off]: [number, number | null] = [limit, null]
  for (const s of [0, -1, 1]) {
    if (yb + s < 0 || yb + s + TILE.h > b.h) continue
    const d = apart(a, b, c, ya, yb + s, best)
    if (d < best || (d === best && off === null)) [best, off] = [d, s]
    if (d === 0) break
  }
  return off
}
/** 무늬가 없는 칸은 줄마다의 평균 밝기로 견준다. 한 줄쯤 걸친 것은 봐준다 */
function plainOff(a: Face, b: Face, c: number, ya: number, yb: number): boolean {
  let off = 0
  for (let i = 0; i < TILE.h; i++) if (Math.abs(a.mean[(ya + i) * a.cols + c]! - b.mean[(yb + i) * b.cols + c]!) > 5) off++
  return off > 2
}
/** 같은 자리에 그대로 있는 칸을 보고 머리글, 바닥글, 옆 막대를 가려낸다 */
export function zoneOf(old: Face, now: Face): Zone {
  const { cols, rows } = now
  const use: number[] = []
  /** 이 칸이 같은 자리에 그대로인지 */
  const stays = (r: number, c: number, limit: number): boolean => {
    const i = r * cols + c
    const y = r * TILE.h
    return now.rough[i] || old.rough[i] ? nearest(old, now, c, y, y, limit) !== null : !plainOff(old, now, c, y, y)
  }
  // 한 칸이라도 바뀌었으면 본다. 드물게 바뀌는 열이 거리를 가르는 유일한 근거일 때가 있다
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) if (!stays(r, c, LIMIT)) {
    use.push(c)
    break
  }
  /**
   * 끝에서부터 그대로인 줄의 수. 빈 줄은 움직여도 그대로로 보이므로 무늬가 있는 줄까지만 센다. 배율이 125%면 멈춘 글자도 조금씩 다르게 그려져
   * 더 봐준다. 끝이 칸 가운데에 걸칠 수 있어 한 줄을 더 뺀다
   */
  const run = (from: number, by: 1 | -1): number => {
    let sure = 0
    for (let n = 0; n < rows / 3; n++) {
      const r = from + n * by
      if (!use.every((c) => stays(r, c, 2 * LIMIT))) break
      if (use.some((c) => now.rough[r * cols + c])) sure = n + 1
    }
    return sure && sure + 1
  }
  const bottom = run(rows - 1, -1)
  return { top: run(0, 1) * TILE.h, bottom: bottom ? bottom * TILE.h + (now.h - rows * TILE.h) : 0, cols: use }
}

/** 있을 법한 거리. 평균 밝기의 차이가 둘레보다 작은 곳들이다 */
function likely(old: Face, now: Face, { top, bottom, cols }: Zone): number[] {
  const { h, cols: all, rows } = now
  const count = cols.map((c) => {
    let n = 0
    for (let r = 0; r < rows; r++) n += now.rough[r * all + c]!
    return [n, c] as const
  }).filter(([n]) => n > 0).sort((a, b) => b[0] - a[0])
  // 무늬가 많은 열부터 고르되, 드물게 바뀌는 열도 빠지지 않게 고루 넣는다
  const pick = count.filter((_, i) => i % Math.ceil(count.length / 28) === 0).map(([, c]) => c)
  const max = reach(h, { top, bottom })
  if (max < 1 || !pick.length) return []
  const cost = new Float64Array(2 * max + 1).fill(Infinity)
  for (let by = -max; by <= max; by++) {
    const from = Math.max(top, top - by)
    const to = Math.min(h - bottom, h - bottom - by)
    let [sum, n] = [0, 0]
    for (let y = from + (from & 1); y < to; y += 2) {
      const r = Math.min(rows - 1, (y / TILE.h) | 0) * all
      const a = y * all
      const b = (y + by) * all
      for (const c of pick) {
        if (!now.rough[r + c]) continue
        sum += Math.abs(now.mean[a + c]! - old.mean[b + c]!)
        n++
      }
    }
    if (n >= 24) cost[by + max] = sum / n
  }
  const dips: (readonly [number, number])[] = []
  for (let i = 0; i < cost.length; i++) {
    const v = cost[i]!
    if (v < Infinity && v <= (cost[i - 1] ?? Infinity) && v <= (cost[i + 1] ?? Infinity)) dips.push([v, i - max])
  }
  return dips.sort((a, b) => a[0] - b[0]).slice(0, CANDIDATES).map(([, by]) => by)
}

export interface Score {
  by: number
  /** 맞는 칸과 맞지 않는 칸 */
  hit: number
  miss: number
  /** 하나도 틀리지 않고 이어 맞은 줄들의 맞는 칸. 가장 긴 것 */
  run: number
  /** 거의 다 맞지 않는 줄. 위아래 끝에 몰려 있으면 머리글이나 바닥글이다 */
  bad: number[]
  /** 그런 줄을 빼고 센 것. 마우스가 올라가 바탕색이 바뀐 줄을 견딘다. 그런 줄이 많으면 빼지 않는다 */
  mild: { hit: number; miss: number }
}
const SPARSE = 8
/** 거의 다 맞지 않는 줄이 무늬가 있는 줄 가운데 이 비율을 넘으면 거리가 틀린 것이다 */
const LIT = 0.25
/** 거리 하나를 칸마다 견준다. 거의 맞지 않으면 그만둔다 */
export function scoreAt(old: Face, now: Face, by: number, { top, bottom, cols }: Zone): Score {
  const { h, cols: all, rows } = now
  let [hit, miss, busy] = [0, 0, 0]
  const lean = [0, 0, 0]
  const bad: number[] = []
  const off = { hit: 0, miss: 0 }
  /** 줄마다 맞은 칸. 틀린 것이 있으면 -1 */
  const clean = new Int32Array(rows).fill(-1)
  // 온 화면을 성기게 훑은 뒤 사이를 채운다. 틀린 거리는 처음 훑을 때 알 수 있다
  for (let i = 0; i < rows * SPARSE && !(miss > 200 && miss > hit && bad.length > busy * LIT); i++) {
    const r = (i % rows) * SPARSE + ((i / rows) | 0)
    if (r >= rows) continue
    const y = r * TILE.h
    if (y < top || y + TILE.h > h - bottom || y + by < top || y + by + TILE.h > h - bottom) continue
    // 이 줄에서 맞은 칸, 맞지 않은 칸, 무늬가 없는데 맞지 않은 칸
    let [good, wrong, plain] = [0, 0, 0]
    for (const c of cols) {
      if (now.rough[r * all + c]) {
        const s = nearest(now, old, c, y, y + by)
        if (s === null) wrong++
        else {
          good++
          lean[s + 1]!++
        }
      } else if (plainOff(now, old, c, y, y + by)) plain++
    }
    // 무늬가 없는 칸은 맞아도 세지 않으므로, 맞지 않은 것도 무늬가 있는 칸만큼만 센다
    const lost = wrong + Math.min(plain, Math.max(4, good + wrong))
    if (good || wrong) busy++
    if (!(wrong || plain)) clean[r] = good
    if (wrong + plain > good) {
      bad.push(r)
      off.hit += good
      off.miss += lost
    }
    hit += good
    miss += lost
  }
  // 봐준 쪽이 더 많으면 그쪽이 진짜 거리다
  const lead = lean.indexOf(Math.max(...lean)) - 1
  let [run, longest] = [0, 0]
  for (const n of clean) {
    run = n < 0 ? 0 : run + n
    longest = Math.max(longest, run)
  }
  return {
    by: lean[1]! >= lean[lead + 1]! ? by : by + lead, hit, miss, run: longest, bad,
    mild: bad.length > busy * LIT ? { hit, miss } : { hit: hit - off.hit, miss: miss - off.miss }
  }
}

type Tally = Score['mild']
const rate = (t: Tally): number => t.miss / (t.hit + t.miss || 1)

/** 맞는 거리로 옮겨도 맞지 않는 줄이 위나 아래 끝에 몰려 있으면 화면에 붙어 있는 머리글과 바닥글이다. 그만큼 빼고 본다 */
function trim(zone: Zone, { by, bad }: Score, { h, rows }: Face): Zone {
  // 겹쳐 본 줄은 두 장에서 자리가 다르다. 어느 장의 끝인지 모두 본다
  const ends = [...bad, ...bad.map((r) => r + by / TILE.h)].sort((a, b) => a - b)
  const reach = (h * EDGE) / TILE.h
  // 글자 사이의 빈 줄은 건너뛴다. 가운데까지 드문드문 흩어진 것은 머리글이 아니다
  let [top, bottom] = [zone.top / TILE.h - 1, rows - zone.bottom / TILE.h]
  for (const r of ends) if (r > top && r <= top + 3 && r < reach) top = r
  for (const r of ends.toReversed()) if (r < bottom && r >= bottom - 3 && r > rows - 1 - reach) bottom = r
  return { ...zone, top: Math.max(zone.top, Math.ceil(top + 1) * TILE.h), bottom: Math.max(zone.bottom, h - Math.floor(bottom) * TILE.h) }
}
/**
 * 위에서 아래까지 거의 모두 맞지 않는 열이 있는지. 시각이나 번호처럼 한 열만 다른 표에서, 멀리 건너뛴 두 장이 우연히 겹친 것이다.
 * 화면에 붙어 있어 제자리에 그대로인 것은 세지 않는다
 */
function hasOddColumn(old: Face, now: Face, by: number, { top, bottom, cols }: Zone): boolean {
  const first = Math.ceil(Math.max(top, top - by) / TILE.h)
  const last = Math.floor(Math.min(now.h - bottom, now.h - bottom - by) / TILE.h)
  return cols.some((c) => {
    let [hit, miss] = [0, 0]
    // 움직이는 그림은 한곳에 몰려 있다. 넷으로 나눈 자리마다 있어야 열 전체가 다른 것이다
    const spread = new Set<number>()
    for (let r = first; r < last; r++) {
      if (!now.rough[r * now.cols + c]) continue
      const y = r * TILE.h
      if (nearest(now, old, c, y, y + by) !== null) hit++
      else if (nearest(now, old, c, y, y) === null) {
        miss++
        spread.add((((r - first) / (last - first)) * 4) | 0)
      }
    }
    return miss > hit && spread.size === 4
  })
}
type Verdict = { by: number } | 'same' | 'lost'
/** 견준 거리 가운데 하나를 고른다. 다른 거리보다 뚜렷이 낫지 않으면 고르지 않는다 */
function decide(old: Face, now: Face, zone: Zone, scores: readonly Score[], enough: number, tally: (s: Score) => Tally): Verdict {
  const all = scores.map((s) => ({ by: s.by, run: s.run, ...tally(s) })).filter((x) => x.hit >= DOUBT)
  // 근거가 많은 것부터 본다. 겨우 몇 칸이 모두 맞은 것이 앞서지 않게 한다
  all.sort((a, b) => (a.miss + CLEAR) / (a.hit + a.miss) - (b.miss + CLEAR) / (b.hit + b.miss))
  const best = all[0]
  if (!best || best.hit < enough || rate(best) > LOOSE * Math.min(1, best.hit / PLENTY) || hasOddColumn(old, now, best.by, zone)) return 'lost'
  // 비슷한 줄이 이어지는 쪽에서는 틀린 거리도 거의 맞는다. 그만큼 맞지 않았어야 하는데 훨씬 잘 맞을 때만 믿는다
  const need = 2 * (best.miss + CLEAR)
  const lucky = Math.max(0, ...scores.filter((x) => Math.abs(x.by - best.by) > 2).map((x) => x.run))
  const shared = now.h - zone.top - zone.bottom - Math.abs(best.by)
  if (best.run < lucky * LUCK[shared < now.h * WIDE ? 'narrow' : 'wide']) return 'same'
  const rivals = all.filter((x) => Math.abs(x.by - best.by) > 2 && x.hit >= best.hit * WEAK)
  return rivals.some((x) => rate(x) * (best.hit + best.miss) < need) ? 'same' : { by: best.by }
}
const strict = (s: Score): Tally => s
const mild = (s: Score): Tally => s.mild

export function match(old: Face, now: Face): Found {
  const zone = zoneOf(old, now)
  if (!zone.cols.length) return { type: 'moved', by: 0, zone }
  const all = new Set([0, ...likely(old, now, zone)])
  const scores = (z: Zone): Score[] => {
    const room = reach(now.h, z)
    return [...new Map([...all].filter((by) => Math.abs(by) <= room).map((by) => scoreAt(old, now, by, z)).map((s) => [s.by, s])).values()]
  }
  const first = scores(zone)
  let verdict = decide(old, now, zone, first, ENOUGH.plain, strict)
  if (typeof verdict === 'object') return { type: 'moved', by: verdict.by, zone }
  const why = verdict
  // 화면에 붙어 있는 머리글과 바닥글을 빼고 다시 본다
  const near = first.filter((s) => s.hit >= ENOUGH.plain).sort((a, b) => rate(a) - rate(b)).slice(0, 6)
  const trims = new Map([zone, ...near.map((s) => trim(zone, s, now))].map((z) => [`${z.top} ${z.bottom}`, z]))
  for (const z of trims.values()) {
    const again = z === zone ? first : scores(z)
    for (const tally of z === zone ? [mild] : [strict, mild]) {
      verdict = decide(old, now, z, again, z === zone ? ENOUGH.plain : ENOUGH.trimmed, tally)
      if (typeof verdict === 'object') return { type: 'moved', by: verdict.by, zone: z }
    }
  }
  return { type: 'unsure', why, zone }
}

/** 똑같은 줄이 이어져, 움직였어도 그대로인 것처럼 보일 수 있는 화면인지 */
export function repeats(f: Face, zone: Zone = { top: 0, bottom: 0, cols: [...Array(f.cols).keys()] }): boolean {
  const all = scoreAt(f, f, 0, zone).hit
  return likely(f, f, zone).some((by) => {
    if (Math.abs(by) <= 2) return false
    const { hit, miss } = scoreAt(f, f, by, zone)
    return miss <= CLEAR && hit >= ENOUGH.plain && hit >= all / 3
  })
}
