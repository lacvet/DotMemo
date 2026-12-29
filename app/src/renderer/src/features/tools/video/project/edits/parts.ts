/** 고치기가 함께 쓰는 작은 것. 바뀌지 않은 줄과 조각은 같은 객체를 그대로 쓴다. 그래서 앞 상태를 기억해 두면 되돌리기가 된다 */
import { byTime, type Clip, endOf, isMedia, type MediaClip, type Project, type Track } from '../model'

/** 새 조각의 번호를 차례로 준다. 다 쓴 뒤 seq를 프로젝트에 적는다 */
export class Ids {
  constructor(public seq: number) {}
  next = (): string => `c${this.seq++}`
}
export function withClips(p: Project, track: string, clips: readonly Clip[], seq = p.seq): Project {
  return { ...p, seq, tracks: p.tracks.map((t) => (t.id === track ? { ...t, clips: [...clips] } : t)) }
}
export const replaceClip = (p: Project, track: Track, clip: Clip): Project =>
  withClips(p, track.id, track.clips.map((c) => (c.id === clip.id ? clip : c)).sort(byTime))

/** 조각의 [a, b)만 남긴다. 시각은 시간 줄의 것이다. 재료 조각은 원본에서 시작하는 때도 함께 옮긴다 */
export function slice<C extends Clip>(c: C, a: number, b: number): C {
  const [from, to] = [Math.max(a, c.at), Math.min(b, endOf(c))]
  if (from === c.at && to === endOf(c)) return c
  const next = { ...c, at: from, long: to - from }
  if (!isMedia(next)) return next
  const cut = from > c.at
  const m: MediaClip = { ...next, from: next.from + Math.round((from - c.at) * next.speed) }
  if (cut) {
    // 앞이 잘리면 앞 조각에서 넘어오던 자리가 아니다
    delete m.enter
    delete m.rise
    m.fadeIn = 0
  }
  if (to < endOf(c)) {
    delete m.fall
    m.fadeOut = 0
  }
  return tidy(m) as unknown as C
}
/** 앞을 먼저 두고, 뒤는 남은 데까지만 */
const share = (long: number, a: number, b: number): [number, number] => { const head = Math.min(a, long); return [head, Math.min(b, long - head)] }
/** 조각이 짧아지면 전환과 그림과 소리의 앞뒤도 그 안에 들게 한다 */
export function tidy(c: MediaClip): MediaClip {
  const long = c.enter && c.enter.long > c.long
  const [sound, picture] = [c.fadeIn + c.fadeOut > c.long, (c.rise ?? 0) + (c.fall ?? 0) > c.long]
  if (!long && !sound && !picture) return c
  const next: MediaClip = { ...c, ...(long && { enter: { ...c.enter!, long: c.long } }) }
  if (sound) [next.fadeIn, next.fadeOut] = share(c.long, c.fadeIn, c.fadeOut)
  if (picture) {
    const [rise, fall] = share(c.long, c.rise ?? 0, c.fall ?? 0)
    delete next.rise
    delete next.fall
    Object.assign(next, rise && { rise }, fall && { fall })
  }
  return next
}
/** 겹치지 않는 줄에서, 겹친 것을 뒤로 민다 */
export function pushed(clips: readonly Clip[]): Clip[] {
  let end = 0
  return [...clips].sort(byTime).map((c) => {
    const next = c.at < end ? { ...c, at: end } : c
    end = endOf(next)
    return next
  })
}
/** at에서 가장 가까운, long이 들어갈 빈자리. skip은 없는 것으로 본다 */
export function freeSpot(clips: readonly Clip[], at: number, long: number, skip?: string): number {
  const all = clips.filter((c) => c.id !== skip).sort(byTime)
  let best = Number.POSITIVE_INFINITY
  let start = 0
  for (const c of [...all, null]) {
    const room = c ? c.at : Number.POSITIVE_INFINITY
    if (room - start >= long) {
      const spot = Math.min(Math.max(at, start), room - long)
      if (Math.abs(spot - at) < Math.abs(best - at)) best = spot
    }
    if (c) start = Math.max(start, endOf(c))
  }
  return best
}
