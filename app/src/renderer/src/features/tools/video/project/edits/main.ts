/** 주 트랙의 영상 고치기. 늘 빈틈없이 이어지고, 다른 줄의 것은 같은 장면을 따라간다 */
import { type Clip, clipOf, endOf, FRAME, isMedia, mainClips, mainEnd, type MediaClip, mostOf, type Project, sourceOf } from '../model'
import { grid } from '../time'
import { carry, pack, type Fresh, type Piece } from './carry'
import { coverAgain } from './covers'
import { Ids, slice, tidy } from './parts'
import { tr } from '../../../../../../../shared/i18n'

const FAR = Number.MAX_SAFE_INTEGER
const tail = (p: Project, at: number): Piece => ({ from: mainEnd(p), to: FAR, at })
const totalOf = (clips: readonly MediaClip[]): number => clips.reduce((n, c) => n + c.long, 0)
const mainClip = (p: Project, id: string): MediaClip => {
  const c = mainClips(p).find((x) => x.id === id)
  if (!c) throw new Error(tr('영상 조각을 찾지 못했습니다.'))
  return c
}

/** [a, b)를 들어내고 뒤를 당긴다. 모든 줄이 함께 줄어 소리와 자막이 어긋나지 않는다 */
export function cutOut(p: Project, a: number, b: number): Project {
  const [from, to] = [grid(Math.min(a, b)), Math.min(grid(Math.max(a, b)), Math.max(mainEnd(p), grid(Math.min(a, b))))]
  if (to <= from) return p
  const ids = new Ids(p.seq)
  const main = mainClips(p).flatMap((c) => {
    if (endOf(c) <= from || c.at >= to) return [c]
    const parts = [...(c.at < from ? [slice(c, c.at, from)] : []), ...(endOf(c) > to ? [slice(c, to, endOf(c))] : [])]
    return parts.map((x, i) => (i ? { ...x, id: ids.next() } : x))
  })
  return carry(p, pack(main), [{ from: 0, to: from, at: 0 }, { from: to, to: FAR, at: from }], ids)
}
/** 영상 조각을 지우고 뒤를 당긴다 */
export function dropMain(p: Project, id: string): Project {
  const c = mainClip(p, id)
  return cutOut(p, c.at, endOf(c))
}
/** 재생 자리에서 나눈다. 고른 조각이 있으면 그것을, 없으면 주 트랙의 것을 나눈다 */
export function split(p: Project, t: number, id: string | null): Project {
  const at = grid(t)
  const inside = (c: Clip | undefined): c is Clip => !!c && at > c.at && at < endOf(c)
  const picked = clipOf(p, id)
  const c = inside(picked) ? picked : mainClips(p).find(inside)
  if (!c) return p
  const ids = new Ids(p.seq)
  const [head, rest] = [slice(c, c.at, at), { ...slice(c, at, endOf(c)), id: ids.next() }]
  return {
    ...p, seq: ids.seq,
    tracks: p.tracks.map((k) => (k.clips.includes(c) ? { ...k, clips: k.clips.flatMap((x) => (x === c ? [head, rest] : [x])).sort((a, b) => a.at - b.at || a.long - b.long) } : k))
  }
}
/** 영상 조각의 앞(from)이나 뒤(to)의 끝을 t로 옮긴다. t는 시간 줄의 시각이다. 늘이면 원본에 남은 데까지만 늘어난다 */
export function trimMain(p: Project, id: string, side: 'head' | 'tail', t: number): Project {
  const c = mainClip(p, id)
  if (side === 'head') {
    // 영상은 원본의 처음까지만 늘어난다
    const least = sourceOf(p, c.source).kind === 'image' ? -FAR : c.at - Math.floor(c.from / c.speed / FRAME) * FRAME
    const to = Math.min(Math.max(Math.round(t / FRAME) * FRAME, least), endOf(c) - FRAME)
    if (to === c.at) return p
    return to > c.at ? keepEnter(cutOut(p, c.at, to), c) : grow(p, c, c.at - to, 'after')
  }
  const most = mostOf(c, sourceOf(p, c.source))
  const long = Math.min(Math.max(grid(t) - c.at, FRAME), most)
  if (long === c.long) return p
  return long < c.long ? cutOut(p, c.at + long, endOf(c)) : grow(p, c, long - c.long, 'before')
}
/** 조각의 앞을 줄여도 앞 조각에서 넘어오는 전환은 남는다 */
function keepEnter(p: Project, was: MediaClip): Project {
  if (!was.enter) return p
  const main = mainClips(p)
  // 앞이 잘린 조각은 번호가 그대로다
  const next = main.map((c, i) => (c.id === was.id && i ? tidy({ ...c, enter: was.enter! }) : c))
  return { ...p, tracks: p.tracks.map((t) => (t.kind === 'main' ? { ...t, clips: next } : t)) }
}
/** of: before면 뒤끝을, after면 앞끝을 늘인다 */
function grow(p: Project, c: MediaClip, by: number, of: Fresh['of']): Project {
  const image = sourceOf(p, c.source).kind === 'image'
  const next: MediaClip = { ...c, long: c.long + by, ...(of === 'after' && !image && { from: Math.max(0, c.from - Math.round(by * c.speed)) }) }
  const seam = of === 'before' ? endOf(c) : c.at
  const main = pack(mainClips(p).map((x) => (x === c ? next : x)))
  const ids = new Ids(p.seq)
  const q = carry(p, main, [{ from: 0, to: seam, at: 0 }, { from: seam, to: FAR, at: seam + by }], ids, { from: seam, to: seam + by, of })
  return image ? q : coverAgain(p, q, main.find((x) => x.id === c.id)!, seam, seam + by, ids)
}
/** 영상 조각을 index번째 자리로 옮긴다. index는 이 조각을 뺀 뒤의 차례다 */
export function reorder(p: Project, id: string, index: number): Project {
  const clips = mainClips(p)
  const c = mainClip(p, id)
  const rest = clips.filter((x) => x !== c)
  const to = Math.min(Math.max(0, index), rest.length)
  if (clips.indexOf(c) === to) return p
  const order = [...rest.slice(0, to), c, ...rest.slice(to)]
  return arrange(p, order)
}
/** 새 차례로 놓는다. 예전 조각은 제 구간을 데리고 간다 */
function arrange(p: Project, order: readonly MediaClip[], ids = new Ids(p.seq)): Project {
  const main = pack(order)
  const pieces: Piece[] = main.flatMap((c, i) => {
    const was = order[i]!
    return mainClips(p).includes(was) ? [{ from: was.at, to: endOf(was), at: c.at }] : []
  })
  return carry(p, main, [...pieces, tail(p, totalOf(main))], ids)
}
/** 재생 자리에 끼워 넣는다. 조각의 가운데면 나누고 그 사이에 넣는다. 가장자리에서 가까우면 나누지 않는다 */
export function insertMain(p: Project, fresh: readonly Omit<MediaClip, 'id' | 'at'>[], t: number | null): Project {
  if (!fresh.length) return p
  const at = t === null ? mainEnd(p) : Math.min(grid(t), mainEnd(p))
  const under = mainClips(p).find((c) => at > c.at && at < endOf(c))
  const q = under ? split(p, at, under.id) : p
  const ids = new Ids(q.seq)
  const made = fresh.map((c) => ({ ...c, id: ids.next(), at: 0 }))
  const clips = mainClips(q)
  const n = clips.findIndex((c) => c.at >= at)
  const index = n < 0 ? clips.length : n
  return arrange(q, [...clips.slice(0, index), ...made, ...clips.slice(index)], ids)
}
/** 속도를 바꾼다. 위에 얹은 가리기와 글은 장면과 함께 길이가 바뀐다 */
export function speedUp(p: Project, id: string, speed: number): Project {
  const c = clipOf(p, id)
  if (!c || !isMedia(c) || c.speed === speed) return p
  const long = Math.max(FRAME, Math.min(grid((c.long * c.speed) / speed), mostOf({ ...c, speed }, sourceOf(p, c.source))))
  const next = tidy({ ...c, speed, long })
  if (!mainClips(p).includes(c)) {
    // 얹은 것은 저만 바뀐다. 뒤의 것과 겹치지 않게 줄인다
    return {
      ...p,
      tracks: p.tracks.map((t) => {
        const i = t.clips.indexOf(c)
        if (i < 0) return t
        const room = t.clips[i + 1]?.at ?? FAR
        return { ...t, clips: t.clips.map((x) => (x === c ? tidy({ ...next, long: Math.min(long, room - c.at) }) : x)) }
      })
    }
  }
  const main = pack(mainClips(p).map((x) => (x === c ? next : x)))
  const pieces: Piece[] = [
    { from: 0, to: c.at, at: 0 }, { from: c.at, to: endOf(c), at: c.at, scaled: { by: c.speed / speed, long } }, { from: endOf(c), to: FAR, at: c.at + long }
  ]
  return carry(p, main, pieces, new Ids(p.seq))
}
