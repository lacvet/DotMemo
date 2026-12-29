/**
 * 주 트랙의 영상을 자르고 옮길 때 다른 줄의 것이 같은 장면을 따라가게 한다.
 * 가리기가 제자리에 남으면 옮겨 간 장면의 이름이나 비밀번호가 드러난다. 그래서 자르기, 옮기기, 끼워 넣기가 모두 이것을 거친다.
 */
import { type Clip, endOf, FRAME, isCover, isMedia, mayOverlap, type MediaClip, type Project, type Track } from '../model'
import { grid, gridDown, gridUp } from '../time'
import { type Ids, pushed, slice } from './parts'

/** 예전의 [from, to)가 at으로 옮겨 갔다 */
export interface Piece {
  from: number
  to: number
  at: number
  /** 속도가 바뀌었다. by: 장면이 늘어난 비율. 새 길이는 장에 맞추느라 조금 다를 수 있어 따로 적는다 */
  scaled?: { by: number; long: number }
}
/** 새로 드러난 구간. 앞이나 뒤의 가리기가 여기까지 이어지게 한다 */
export interface Fresh {
  from: number
  to: number
  /** 어느 쪽의 조각을 늘여 드러났는지 */
  of: 'before' | 'after'
}

/** 조각 하나를 옮겨 간 자리마다 나눈다. 옮긴 뒤에도 이어져 있으면 하나로 둔다 */
function carried(c: Clip, pieces: readonly Piece[], ids: Ids): Clip[] {
  const parts: { origin: number; clip: Clip }[] = []
  for (const x of pieces) {
    if (x.from >= endOf(c) || x.to <= c.at) continue
    const part = slice(c, x.from, x.to)
    const by = x.scaled?.by ?? 1
    const edge = x.scaled ? x.at + x.scaled.long : Number.MAX_SAFE_INTEGER
    // 빨라지면 여러 장이 한 장이 된다. 가리기는 걸친 장까지 모두 가려야 한 장이라도 드러나지 않는다
    const [down, up] = isCover(part) ? [gridDown, gridUp] : [grid, grid]
    const at = Math.min(x.at + down((part.at - x.from) * by), edge - FRAME)
    // 소리와 영상은 늘이지 않는다. 가리기와 글은 장면과 함께 늘어난다
    const size = isMedia(part) || !x.scaled ? part.long : Math.max(FRAME, Math.min(x.at + up((endOf(part) - x.from) * by), edge) - at)
    parts.push({ origin: part.at, clip: at === part.at && size === part.long ? part : { ...part, at, long: size } })
  }
  parts.sort((a, b) => a.clip.at - b.clip.at)
  const out: Clip[] = []
  for (const { clip } of parts) {
    const last = out.at(-1)
    if (last && endOf(last) === clip.at && joins(last, clip)) out[out.length - 1] = joined(last, clip)
    else out.push(clip)
  }
  return out.map((x, i) => (i ? { ...x, id: ids.next() } : x))
}
const joins = (a: Clip, b: Clip): boolean => !isMedia(a) || (isMedia(b) && Math.abs(a.from + a.long * a.speed - b.from) <= 1)
const joined = (a: Clip, b: Clip): Clip => ({ ...a, long: a.long + b.long, ...(isMedia(a) && { fadeOut: (b as MediaClip).fadeOut, ...((b as MediaClip).fall && { fall: (b as MediaClip).fall }) }) }) as Clip

/** 늘여서 드러난 장면에도 가리기를 잇는다. 가장자리에 닿아 있던 것만 */
function reach(c: Clip, fresh: Fresh | undefined): Clip {
  if (!fresh || !isCover(c)) return c
  if (fresh.of === 'before' && endOf(c) === fresh.from) return { ...c, long: fresh.to - c.at }
  if (fresh.of === 'after' && c.at === fresh.to) return { ...c, at: fresh.from, long: endOf(c) - fresh.from }
  return c
}
/**
 * main: 이미 새 자리에 놓은 주 트랙 · pieces: 예전 시간 줄이 옮겨 간 자리. 어디에도 들지 않은 구간은 없어진 것이다.
 * 주 트랙이 끝난 뒤의 자리도 pieces에 넣는다
 */
export function carry(p: Project, main: readonly MediaClip[], pieces: readonly Piece[], ids: Ids, fresh?: Fresh): Project {
  const scaled = pieces.some((x) => x.scaled)
  const move = (t: Track): Track => {
    if (t.kind === 'main') return { ...t, clips: [...main] }
    if (t.loose || !t.clips.length) return t
    const clips = t.clips.flatMap((c) => carried(c, pieces, ids)).map((c) => reach(c, fresh)).sort((a, b) => a.at - b.at || a.long - b.long)
    if (clips.length === t.clips.length && clips.every((c, i) => c === t.clips[i])) return t
    return { ...t, clips: scaled && !mayOverlap(t.kind) ? pushed(clips) : clips }
  }
  const tracks = p.tracks.map(move)
  return { ...p, seq: ids.seq, tracks }
}
/** 앞에서부터 빈틈없이 놓는다 */
export function pack(clips: readonly MediaClip[]): MediaClip[] {
  let at = 0
  return clips.map((c, i) => {
    let next = c.at === at ? c : { ...c, at }
    if (!i && next.enter) {
      next = { ...next }
      delete next.enter
    }
    at += c.long
    return next
  })
}
