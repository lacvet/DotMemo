/** 달력 한 줄(주)에 여러 날의 띠를 놓는 셈. 띠 하나는 줄 안의 어느 칸에서나 같은 높이에 있다 */
import { type Span, spansOn } from '../../../../../shared/span'

export interface Band {
  id: string
  /** 위에서 몇째 줄인지. 0부터 */
  lane: number
}
interface Item {
  key: string
  band?: Band
}
/** 일정마다의 줄. taken인 날(연차)의 맨 윗줄은 비켜 간다 */
export function lanes(days: readonly string[], spans: readonly Span[], taken: (date: string) => boolean): Map<string, number> {
  const used = new Map(days.map((d) => [d, new Set(taken(d) ? [0] : [])]))
  const out = new Map<string, number>()
  for (const s of spans) {
    const on = days.filter((d) => s.from <= d && d <= s.to)
    if (!on.length) continue
    let lane = 0
    while (on.some((d) => used.get(d)!.has(lane))) lane++
    for (const d of on) used.get(d)!.add(lane)
    out.set(s.id, lane)
  }
  return out
}
export interface Fit {
  /** 보일 항목의 수. 나머지는 '몇 개 더'로 간다 */
  shown: number
  /** 항목마다 위에 비울 줄의 수 */
  skips: number[]
  /** 다 보일 때의 줄 수 */
  rows: number
}
/** 한 칸에 max줄이 들어갈 때. 넘치면 마지막 줄은 '몇 개 더'가 쓴다. 띠가 앞에 줄 차례로 있어야 한다 */
export function fit(items: readonly Item[], max: number): Fit {
  let rows = 0
  const skips: number[] = []
  const ends: number[] = []
  for (const { band } of items) {
    const at = Math.max(rows, band?.lane ?? 0)
    skips.push(at - rows)
    ends.push((rows = at + 1))
  }
  const room = rows > max ? Math.max(0, max - 1) : max
  return { shown: ends.filter((n) => n <= room).length, skips, rows }
}
/** 이름을 적을 띠와, 거기서부터 이어져 보이는 칸의 수. 줄의 첫 칸이나 앞 칸에서 가려진 뒤의 첫 칸에 적는다 */
export function runs(days: readonly string[], shown: (date: string) => readonly Item[]): Map<string, number> {
  const out = new Map<string, number>()
  let open = new Map<string, string>()
  for (const d of days) {
    const here = new Map<string, string>()
    for (const { key, band } of shown(d)) {
      if (!band) continue
      const first = open.get(band.id) ?? key
      here.set(band.id, first)
      out.set(first, (out.get(first) ?? 0) + 1)
    }
    open = here
  }
  return out
}
export interface Placed {
  span: Span
  lane: number
}
/** 날짜마다 그날의 일정을 줄 차례로 */
export function placed(days: readonly string[], spans: readonly Span[], taken: (date: string) => boolean): Map<string, Placed[]> {
  const at = lanes(days, spans, taken)
  return new Map(days.map((d) => [d, spansOn(spans, d).map((span) => ({ span, lane: at.get(span.id)! })).sort((a, b) => a.lane - b.lane)]))
}
/** 띠 한 칸의 이름. 날짜마다 다르다 */
export const bandKey = (s: Span, date: string): string => `s:${s.id}:${date}`
