/** 무엇이 언제 얼마나 크게 들리는지. 섞는 쪽과, 고친 뒤 소리를 다시 이어야 하는지 견주는 쪽이 함께 쓴다 */
import { endOf, isMedia, longOf, type MediaClip, type Project, usedOf } from '../project/model'

export interface Voice {
  id: string
  source: string
  at: number
  long: number
  from: number
  gain: number
  fadeIn: number
  fadeOut: number
  /** 다른 소리가 나는 동안 줄인다 */
  duck: boolean
}
/** 소리를 뚝 자르면 '틱' 소리가 난다. 0.005초 동안 줄인다 */
const EDGE = 450
/** 앞 조각에서 그대로 이어지는 자리. 나누기만 한 곳에서는 소리가 끊기지 않는다 */
const goesOn = (a: MediaClip | undefined, b: MediaClip | undefined): boolean =>
  !!a && !!b && a.source === b.source && a.speed === b.speed && endOf(a) === b.at && Math.abs(a.from + usedOf(a) - b.from) < 2 && a.gain === b.gain

export function voicesOf(p: Project): Voice[] {
  const heard = new Set(p.sources.filter((s) => s.sound).map((s) => s.id))
  const end = longOf(p)
  return p.tracks.filter((t) => !t.off).flatMap((t) => {
    const clips = t.clips.filter(isMedia)
    return clips.flatMap((c, i): Voice[] => {
      // 빠르기를 바꾸면 목소리의 높이가 변하므로 소리를 내지 않는다
      if (!heard.has(c.source) || c.speed !== 1 || !c.gain || c.at >= end) return []
      const long = Math.min(c.long, end - c.at)
      return [{
        id: c.id, source: c.source, at: c.at, long, from: c.from, gain: c.gain,
        fadeIn: Math.max(c.fadeIn, goesOn(clips[i - 1], c) ? 0 : EDGE), fadeOut: Math.max(c.fadeOut, goesOn(c, clips[i + 1]) ? 0 : EDGE),
        duck: !!t.duck
      }]
    })
  })
}
/** 조각의 시작에서 이만큼 지난 때의 크기 */
export function levelAt(v: Voice, since: number): number {
  const a = v.fadeIn ? Math.min(1, since / v.fadeIn) : 1
  const b = v.fadeOut ? Math.min(1, (v.long - since) / v.fadeOut) : 1
  return v.gain * Math.max(0, Math.min(a, b))
}
