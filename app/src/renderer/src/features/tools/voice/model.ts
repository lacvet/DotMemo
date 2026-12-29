/** 녹음과 줄의 시각을 다루는 계산. 화면도 소리도 모른다 */
import { monthDay } from '../../../../../shared/i18n/dates'
import { localDate } from '../../../../../shared/text'
import { LEAD, LEVELS_PER_SECOND, type OwnVoiceMark } from '../../../../../shared/tools/voice'

export type MarkId = Pick<OwnVoiceMark, 'voice' | 'at' | 'kind'>
export const keyOf = (m: MarkId): string => `${m.voice} ${m.at} ${m.kind}`
export function idOf(key: string): MarkId {
  const [voice, at, kind] = key.split(' ') as [string, string, MarkId['kind']]
  return { voice, at: Number(at), kind }
}

/** 듣기 시작할 자리를 이만큼 더 앞에서 찾는다 */
const BACK = 2000
/** 이보다 작으면 말을 쉬는 곳이다 */
const QUIET = 96
const STEP = 1000 / LEVELS_PER_SECOND
/** 적은 때보다 5초 앞에서 듣는다. 말의 가운데면 그 앞 2초 안에서 쉬는 곳을 찾는다 */
export function startOf(at: number, levels: Uint8Array | null): number {
  const to = Math.max(0, at - LEAD)
  if (!levels) return to
  const [last, first] = [Math.floor(to / STEP), Math.max(0, Math.floor((to - BACK) / STEP))]
  for (let i = last; i >= first; i--) if ((levels[i] ?? 0) < QUIET && (levels[i - 1] ?? 0) < QUIET) return i === last ? to : (i + 1) * STEP
  return to
}
/** now에 듣고 있는 것. marks는 이른 것부터다. shown이 아니라고 한 것(지운 줄)은 건너뛴다 */
export function heardAt<M extends { at: number }>(marks: readonly M[], now: number, shown: (m: M) => boolean): M | null {
  let [lo, hi] = [0, marks.length]
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (marks[mid]!.at - LEAD <= now) lo = mid + 1
    else hi = mid
  }
  for (let i = lo - 1; i >= 0; i--) if (shown(marks[i]!)) return marks[i]!
  return null
}
/** 물결의 이 자리에서 보일 줄. 바로 앞에 적은 것이고, 너무 오래됐으면 없다 */
const NEAR = 200_000
export function nearAt<M extends { at: number }>(marks: readonly M[], now: number): M | null {
  const m = marks.findLast((x) => x.at <= now + 2 * LEAD)
  return m && now - m.at < NEAR ? m : null
}
/** 지금 자리에서 5초 안에 있는 가장 가까운 표시 */
export function flagNear(flags: readonly number[], now: number): number | null {
  let best: number | null = null
  for (const f of flags) if (Math.abs(f - now) <= LEAD && (best === null || Math.abs(f - now) < Math.abs(best - now))) best = f
  return best
}
export const SPEEDS = [0.8, 1, 1.25, 1.5, 2] as const
/** 12월 25일 14:30 */
export function whenOf(ms: number): string {
  const d = new Date(ms)
  return `${monthDay(localDate(d))} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`
}
