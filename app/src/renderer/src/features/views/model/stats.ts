/** 차트 계산 */
import { addDays } from '../../../../../shared/text'
import { gridStart } from './query'

/** 구버전 히트맵과 같은 단계: 0 / 1 / 2–3 / 4–6 / 7개 이상 */
export const heatLevel = (entries: number): 0 | 1 | 2 | 3 | 4 => (entries <= 0 ? 0 : entries === 1 ? 1 : entries <= 3 ? 2 : entries <= 6 ? 3 : 4)

export interface HeatWeek<D> {
  /** 이 주에 새 달이 시작되면 'yyyy-MM' */
  month: string | null
  days: (D | null)[]
}
export function heatWeeks<D extends { date: string }>(daily: readonly D[]): HeatWeek<D>[] {
  if (!daily.length) return []
  const by = new Map(daily.map((d) => [d.date, d]))
  const end = daily.at(-1)!.date
  const out: HeatWeek<D>[] = []
  let shown = ''
  for (let w = gridStart(daily[0]!.date); w <= end; w = addDays(w, 7)) {
    const days = Array.from({ length: 7 }, (_, i) => by.get(addDays(w, i)) ?? null)
    const first = days.find((d) => d)?.date.slice(0, 7) ?? ''
    // 첫 주에 며칠만 걸친 달은 이름이 다음 달과 겹치므로 건너뛴다
    const show = first !== shown && (out.length > 0 || Number(days.find((d) => d)?.date.slice(8)) <= 14)
    out.push({ month: show ? first : null, days })
    shown = first
  }
  return out
}
/** 0에서 시작하는 3~5개의 깔끔한 눈금 */
export function niceTicks(max: number): number[] {
  const raw = Math.max(1, max) / 4
  const p = 10 ** Math.floor(Math.log10(raw))
  const step = Math.max(1, [1, 2, 5, 10].map((m) => m * p).find((x) => x >= raw)!)
  const out = [0]
  while (out.at(-1)! < max) out.push(out.at(-1)! + step)
  return out
}
export function topWithRest<X>(list: readonly X[], count: number, value: (x: X) => number): { top: X[]; rest: number; restCount: number } {
  const sorted = [...list].sort((a, b) => value(b) - value(a)).filter((x) => value(x) > 0)
  const over = sorted.length > count ? sorted.slice(count - 1) : []
  return { top: over.length ? sorted.slice(0, count - 1) : sorted, rest: over.reduce((s, x) => s + value(x), 0), restCount: over.length }
}
/** 활동 지도에 그릴 기간. 쓴 지 얼마 안 됐으면 넉 달이나 반년만 크게 그린다 */
const SPANS = [18, 27, 53] as const
export function recentWeeks<D extends { date: string; entries: number }>(daily: readonly D[]): { list: readonly D[]; weeks: number } {
  const first = daily.find((d) => d.entries > 0)?.date
  const end = daily.at(-1)?.date
  if (!first || !end) return { list: daily, weeks: SPANS[2] }
  const from = (weeks: number): string => addDays(gridStart(end), -7 * (weeks - 1))
  const weeks = SPANS.find((w) => from(w) <= first) ?? SPANS[2]
  return { list: daily.filter((d) => d.date >= from(weeks)), weeks }
}
/** 칸 하나의 크기. 폭을 채우되 너무 크거나 작아지지 않게 한다 */
export const heatCell = (width: number, weeks: number): number => Math.max(14, Math.min(22, Math.floor(((width - 24) / weeks) * 10) / 10))
/** 지도 옆에 말로 적을 것 */
interface Highlights { days: number; best: { date: string; entries: number } | null; weekday: number | null }
export function highlights(daily: readonly { date: string; entries: number }[], byWeekday: readonly number[]): Highlights {
  const active = daily.filter((d) => d.entries > 0)
  const best = active.reduce<{ date: string; entries: number } | null>((a, d) => (!a || d.entries >= a.entries ? d : a), null)
  const top = Math.max(...byWeekday)
  // 하나로 정할 수 없으면 적지 않는다
  const alone = top > 0 && byWeekday.filter((v) => v === top).length === 1
  return { days: active.length, best: best && { date: best.date, entries: best.entries }, weekday: alone ? byWeekday.indexOf(top) : null }
}
/** 달마다의 막대. 처음 쓴 달보다 앞의 빈 달은 그리지 않되 여섯 달은 둔다 */
export function trimMonths<M extends { value: number }>(months: readonly M[], least = 6): readonly M[] {
  const first = months.findIndex((m) => m.value > 0)
  return first < 0 ? months.slice(-least) : months.slice(Math.min(first, months.length - least))
}
