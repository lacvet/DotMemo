/** 같은 장면이 다른 자리에 다시 나올 때 가리기도 데려간다. 조각을 늘이거나 복사해 붙이면 가려 둔 장면이 또 나올 수 있다 */
import { type Clip, type Cover, endOf, isCover, isMedia, mainClips, type MediaClip, type Project, sourceTime } from '../model'
import { gridDown, gridUp } from '../time'
import { type Ids, slice } from './parts'

export const coversOf = (p: Project): Cover[] => p.tracks.flatMap((t) => (t.kind === 'mark' ? t.clips.filter(isCover) : []))
const sameSpot = (a: Cover, b: Cover): boolean => a.kind === b.kind && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h

/** 이 조각 위에 있는 가리기. 자리는 조각의 처음부터 잰 것이다 */
export const coversOver = (p: Project, c: Clip): Cover[] => coversOf(p)
  .filter((x) => x.at < endOf(c) && endOf(x) > c.at)
  .map((x) => { const y = slice(x, c.at, endOf(c)); return { ...y, at: y.at - c.at } })

export function withCovers(p: Project, covers: readonly Cover[], ids: Ids): Project {
  const known = coversOf(p)
  const fresh = covers.filter((x) => !known.some((y) => sameSpot(x, y) && y.at <= x.at && endOf(y) >= endOf(x)))
  if (!fresh.length) return { ...p, seq: ids.seq }
  const made = fresh.map((x) => ({ ...x, id: ids.next() }))
  return {
    ...p, seq: ids.seq,
    tracks: p.tracks.map((t) => (t.kind === 'mark' ? { ...t, clips: [...t.clips, ...made].sort((a, b) => a.at - b.at || a.long - b.long) } : t))
  }
}
/** 조각 c의 [from, to)에 새로 나온 장면을, 고치기 전(was)의 다른 자리에서 가리고 있었으면 여기서도 가린다 */
export function coverAgain(was: Project, p: Project, c: MediaClip, from: number, to: number, ids: Ids): Project {
  const again = mainClips(was).filter((d) => isMedia(d) && d.source === c.source).flatMap((d) => coversOver(was, d).flatMap((x): Cover[] => {
    const [s0, s1] = [sourceTime(d, d.at + x.at), sourceTime(d, d.at + endOf(x))]
    const a = Math.max(from, c.at + gridDown((s0 - c.from) / c.speed))
    const b = Math.min(to, c.at + gridUp((s1 - c.from) / c.speed))
    return b > a ? [{ ...x, at: a, long: b - a }] : []
  }))
  return withCovers(p, again, ids)
}
