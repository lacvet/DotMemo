/** 주 트랙이 아닌 줄의 고치기: 글, 강조, 자막, 얹은 영상, 소리 */
import {
  type Clip, clipOf, type Cover, endOf, FRAME, isMedia, longOf, mainOf, mayOverlap, type MediaClip, mostOf, type Project, sourceOf, type Title, type Track, type TrackKind, trackOf
} from '../model'
import type { Cue } from '../../../../../../../shared/tools/captions'
import { FAR, MOST_WORDS } from '../../../../../../../shared/tools/video-project'
import { grid } from '../time'
import { dropMain, trimMain } from './main'
import { freeSpot, Ids, replaceClip, slice, tidy, withClips } from './parts'
import { tr } from '../../../../../../../shared/i18n'

type Without<C, K extends PropertyKey> = C extends unknown ? Omit<C, K> : never
export type NewClip = Without<Clip, 'id'>
/** 고친 프로젝트와 새로 생긴 조각. 화면이 그 조각을 고른다 */
export interface Made {
  project: Project
  ids: string[]
}
/** 자막을 이보다 짧은 틈에는 넣지 않는다 */
const LEAST_CAPTION = FRAME * 15

/** 글, 강조, 자막이 놓일 줄의 갈래. 영상과 소리는 넣는 쪽이 정한다 */
export function kindOf(c: Pick<Clip, 'kind'>): TrackKind | null {
  if (c.kind === 'media') return null
  if (c.kind === 'caption') return 'caption'
  return c.kind === 'title' || c.kind === 'end' || c.kind === 'arrow' ? 'text' : 'mark'
}
const isFree = (t: Track, at: number, long: number, skip?: string): boolean => t.clips.every((c) => c.id === skip || c.at >= at + long || endOf(c) <= at)
const sorted = (clips: Clip[]): Clip[] => clips.sort((a, b) => a.at - b.at || a.long - b.long)

/** 자막이 들어갈 자리. 재생 자리가 비었으면 다음 자막 앞까지, 자막이 있으면 그것이 끝난 뒤부터 본다 */
function captionSpot(clips: readonly Clip[], at: number, long: number): { at: number; long: number } {
  const under = clips.find((x) => at >= x.at && at < endOf(x))
  const start = under ? endOf(under) : at
  const next = clips.find((x) => x.at >= start)
  const room = next ? next.at - start : long
  return room >= Math.min(long, LEAST_CAPTION) ? { at: start, long: Math.min(long, room) } : { at: freeSpot(clips, start, long), long }
}
/** 글, 강조, 자막을 넣는다. 자막은 겹칠 수 없어 가까운 빈자리에 놓는다 */
export function addItem(p: Project, made: NewClip): Made {
  const track = p.tracks.find((t) => t.kind === kindOf(made))
  if (!track) throw new Error(tr('넣을 줄이 없습니다.'))
  const ids = new Ids(p.seq)
  const [at, long] = [grid(made.at), Math.max(FRAME, grid(made.long))]
  const spot = mayOverlap(track.kind) ? { at, long } : captionSpot(track.clips, at, long)
  const c = { ...made, ...spot, id: ids.next() } as Clip
  return { project: withClips(p, track.id, sorted([...track.clips, c]), ids.seq), ids: [c.id] }
}

/** 얹은 영상과 소리의 새 줄. 얹은 영상은 뒤에 넣은 것이 위에 온다 */
function withTrack(p: Project, kind: 'over' | 'sound', loose: boolean, ids: Ids): { project: Project; track: Track } {
  const n = p.tracks.filter((t) => t.kind === kind).length
  const track: Track = { id: `t${ids.next().slice(1)}`, kind, name: kind === 'over' ? tr('영상 {n}', { n: n + 2 }) : tr('소리 {n}', { n: n + 1 }), ...(loose && { loose }), clips: [] }
  const tracks = [...p.tracks]
  const first = tracks.findIndex((t) => t.kind === kind)
  const at = kind === 'sound' ? tracks.length : first < 0 ? tracks.indexOf(mainOf(p)) : first
  tracks.splice(at, 0, track)
  return { project: { ...p, seq: ids.seq, tracks }, track }
}
/** 얹은 영상이나 소리를 놓는다. 그 자리가 찼으면 다음 줄에, 모두 찼으면 새 줄에 놓는다 */
export function addMedia(p: Project, kind: 'over' | 'sound', made: Omit<MediaClip, 'id'>, loose = false): Made {
  const [at, long] = [grid(made.at), Math.max(FRAME, grid(made.long))]
  const ids = new Ids(p.seq)
  const id = ids.next()
  const known = p.tracks.find((t) => t.kind === kind && !!t.loose === loose && isFree(t, at, long))
  const { project, track } = known ? { project: p, track: known } : withTrack(p, kind, loose, ids)
  return { project: withClips(project, track.id, sorted([...track.clips, tidy({ ...made, at, long, id })]), ids.seq), ids: [id] }
}

/** 조각을 옮긴다. 겹칠 수 없는 줄에서는 가까운 빈자리로 간다. to: 같은 갈래의 다른 줄 */
export function move(p: Project, id: string, at: number, to?: string): Project {
  const [track, c] = [trackOf(p, id), clipOf(p, id)]
  if (!track || !c || track.kind === 'main') return p
  const goal = p.tracks.find((t) => t.id === to && t.kind === track.kind) ?? track
  const spot = mayOverlap(goal.kind) ? grid(at) : freeSpot(goal.clips, grid(at), c.long, id)
  if (goal === track) return spot === c.at ? p : replaceClip(p, track, { ...c, at: spot })
  const without = withClips(p, track.id, track.clips.filter((x) => x !== c))
  return withClips(without, goal.id, sorted([...goal.clips, { ...c, at: spot }]))
}
/** 앞이나 뒤의 끝을 t로 옮긴다. 이웃과 원본의 길이를 넘지 않는다 */
export function trim(p: Project, id: string, side: 'head' | 'tail', t: number): Project {
  const [track, c] = [trackOf(p, id), clipOf(p, id)]
  if (!track || !c) return p
  if (track.kind === 'main') return trimMain(p, id, side, t)
  const others = mayOverlap(track.kind) ? [] : track.clips.filter((x) => x !== c)
  const end = endOf(c)
  if (side === 'head') {
    let least = Math.max(0, ...others.filter((x) => x.at < c.at).map(endOf))
    if (isMedia(c) && sourceOf(p, c.source).kind !== 'image') least = Math.max(least, c.at - Math.floor(c.from / c.speed / FRAME) * FRAME)
    const at = Math.min(Math.max(grid(t), least), end - FRAME)
    if (at === c.at) return p
    if (at > c.at) return replaceClip(p, track, slice(c, at, end))
    const next = { ...c, at, long: end - at }
    return replaceClip(p, track, isMedia(next) ? { ...next, from: Math.max(0, next.from - Math.round((c.at - at) * next.speed)) } : next)
  }
  let most = Math.min(...others.filter((x) => x.at > c.at).map((x) => x.at), Number.MAX_SAFE_INTEGER)
  if (isMedia(c)) most = Math.min(most, c.at + mostOf(c, sourceOf(p, c.source)))
  const to = Math.max(Math.min(grid(t), most), c.at + FRAME)
  return to === end ? p : replaceClip(p, track, to < end ? slice(c, c.at, to) : { ...c, long: to - c.at })
}
/** 지운다. 영상 조각이면 늘 뒤를 당긴다. pull: 다른 줄에서도 그 줄의 뒤를 당긴다 */
export function remove(p: Project, id: string, pull = false): Project {
  const [track, c] = [trackOf(p, id), clipOf(p, id)]
  if (!track || !c) return p
  if (track.kind === 'main') return dropMain(p, id)
  const left = track.clips.filter((x) => x !== c)
  return withClips(p, track.id, pull ? sorted(left.map((x) => (x.at >= endOf(c) ? { ...x, at: x.at - c.long } : x))) : left)
}

/** 끈 것은 칸을 남기지 않는다 */
function set<T extends object>(old: T, patch: object): T {
  const next = { ...old, ...patch } as T
  for (const [k, v] of Object.entries(patch)) if (v === undefined || v === false) delete (next as Record<string, unknown>)[k]
  return next
}
const LEASTS: Record<string, number> = { x: -FAR, y: -FAR, tailX: -FAR, tailY: -FAR, w: 1, h: 1 }
/** 자리와 크기를 파일이 받는 만큼으로 줄인다. 넘은 채로 두면 그 뒤로 고친 것이 하나도 저장되지 않는다 */
const bounded = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).map(([k, v]: [string, unknown]) =>
  [k, k in LEASTS && typeof v === 'number' ? Math.min(FAR, Math.max(LEASTS[k]!, v)) : k === 'box' && v ? bounded(v) : v])) as T
type Loose<C> = C extends unknown ? Partial<Omit<C, 'id' | 'kind' | 'at' | 'long' | 'source' | 'from' | 'speed'>> : never
export type Patch = Loose<Clip>
/** 글, 자리, 소리의 크기, 색처럼 시간 줄의 자리를 바꾸지 않는 것 */
export function change(p: Project, id: string, wanted: Patch): Project {
  const patch = bounded(wanted)
  const [track, c] = [trackOf(p, id), clipOf(p, id)]
  if (!track || !c || Object.entries(patch).every(([k, v]) => Object.is((c as Record<string, unknown>)[k], v))) return p
  const next = set(c, patch) as Clip
  return replaceClip(p, track, isMedia(next) ? tidy(next) : next)
}
/** 가리는 방법이나 글의 자리를 바꾼다. 때와 크기는 그대로다 */
export function turnInto(p: Project, id: string, kind: Cover['kind'] | Title['kind']): Project {
  const track = trackOf(p, id)
  const c = track?.clips.find((x) => x.id === id)
  if (!track || !c || c.kind === kind) return p
  const covers = ['hide', 'blur', 'mosaic', 'spot']
  if (covers.includes(c.kind) !== covers.includes(kind) || !(covers.includes(c.kind) || c.kind === 'title' || c.kind === 'end')) return p
  return replaceClip(p, track, { ...c, kind } as Clip)
}
/** 이웃과 이어지는 전환. null이면 지운다. 첫 조각에는 둘 수 없다 */
export function setEnter(p: Project, id: string, enter: MediaClip['enter'] | null): Project {
  const { clips } = mainOf(p)
  const i = clips.findIndex((c) => c.id === id)
  if (i < 1) return p
  return change(p, id, { enter: enter ? { ...enter, long: Math.min(Math.max(FRAME, grid(enter.long)), clips[i]!.long) } : undefined } as Patch)
}
export const setTrack = (p: Project, id: string, patch: Pick<Partial<Track>, 'off' | 'name' | 'duck'>): Project =>
  ({ ...p, tracks: p.tracks.map((t) => (t.id === id ? set(t, patch) : t)) })
/**
 * 읽어 온 자막으로 바꾼다. 영상이 끝난 뒤의 것은 뺀다.
 * 자막은 한 번에 하나만 보인다. 함께 나오는 것은 한 자막으로 모으고, 걸친 것은 다음 것이 나올 때 앞의 것을 끝낸다
 */
export function setCaptions(p: Project, cues: readonly Cue[]): Project {
  const track = p.tracks.find((t) => t.kind === 'caption')!
  const last = longOf(p)
  const all: Cue[] = []
  for (const c of cues.map((x) => ({ from: grid(x.from), to: Math.min(last, Math.max(grid(x.to), grid(x.from) + FRAME)), text: x.text.trim() })).sort((a, b) => a.from - b.from)) {
    if (!c.text || c.from >= last) continue
    const before = all.at(-1)
    if (before?.from === c.from) Object.assign(before, { to: Math.max(before.to, c.to), text: `${before.text}\n${c.text}` })
    else {
      if (before) before.to = Math.min(before.to, c.from)
      all.push(c)
    }
  }
  const ids = new Ids(p.seq)
  return withClips(p, track.id, all.map((c) => ({ kind: 'caption', id: ids.next(), at: c.from, long: c.to - c.from, text: c.text.slice(0, MOST_WORDS) })), ids.seq)
}
export const captionsOf = (p: Project): Cue[] =>
  p.tracks.filter((t) => t.kind === 'caption').flatMap((t) => t.clips).flatMap((c) => (c.kind === 'caption' && c.text.trim() ? [{ from: c.at, to: endOf(c), text: c.text }] : []))
