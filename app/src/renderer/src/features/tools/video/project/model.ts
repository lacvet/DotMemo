/** 프로젝트를 읽는 계산. 화면도 파일도 모른다 */
import {
  type Clip, FRAME, isMedia, type MediaClip, type Project, type Source, type Track, type TrackKind
} from '../../../../../../shared/tools/video-project'
import { gridUp } from './time'
import { type Msg, original, tr, trLater } from '../../../../../../shared/i18n'

export * from '../../../../../../shared/tools/video-project'

/** 이보다 큰 화면은 만들지 않는다. 4K 원본은 줄여서 연다 */
const LONG_SIDE = 1920
const SHORT_SIDE = 1080
/** 이름은 프로젝트 파일에 적히므로 언어를 따르지 않는다. 보일 때 옮긴다(trackName) */
const FIRST_TRACKS: readonly Track[] = [
  { id: 'caption', kind: 'caption', name: '자막', clips: [] },
  { id: 'text', kind: 'text', name: '글과 도형', clips: [] },
  { id: 'mark', kind: 'mark', name: '강조', clips: [] },
  { id: 'main', kind: 'main', name: '영상 1', clips: [] },
  { id: 'voice', kind: 'sound', name: '설명', clips: [] },
  { id: 'music', kind: 'sound', name: '배경음', loose: true, clips: [] }
]
const TRACK_NAMES: Record<string, Msg> = { caption: trLater('자막'), text: trLater('글과 도형'), mark: trLater('강조'), main: trLater('영상 1'), voice: trLater('설명@@소리 줄'), music: trLater('배경음') }
export const trackName = (t: Pick<Track, 'id' | 'name'>): string => {
  const first = TRACK_NAMES[t.id]
  if (first && original(first) === t.name) return tr(first)
  // 나중에 더한 줄은 만들 때의 언어로 적혀 있다
  return t.name
}
/** 짝수여야 영상으로 만들 수 있다 */
const even = (n: number): number => Math.max(16, Math.round(n / 2) * 2)
export function stageOf(w: number, h: number): { w: number; h: number } {
  const k = Math.min(1, LONG_SIDE / Math.max(w, h), SHORT_SIDE / Math.min(w, h))
  return { w: even(w * k), h: even(h * k) }
}
export const emptyProject = (name: string, w = 1920, h = 1080): Project => ({ v: 1, name, ...stageOf(w, h), seq: 1, sources: [], tracks: [...FIRST_TRACKS] })

export const endOf = (c: Pick<Clip, 'at' | 'long'>): number => c.at + c.long
export const mainOf = (p: Project): Track => p.tracks.find((t) => t.kind === 'main')!
export const mainClips = (p: Project): readonly MediaClip[] => mainOf(p).clips as MediaClip[]
export const mainEnd = (p: Project): number => { const last = mainClips(p).at(-1); return last ? endOf(last) : 0 }
/** 영상의 끝. 배경음은 영상보다 길어도 영상의 끝에서 그친다 */
export function longOf(p: Project): number {
  let end = 0
  for (const t of p.tracks) if (!t.loose) for (const c of t.clips) end = Math.max(end, endOf(c))
  return end || Math.max(0, ...p.tracks.flatMap((t) => t.clips.map(endOf)))
}
export const trackOf = (p: Project, clip: string): Track | undefined => p.tracks.find((t) => t.clips.some((c) => c.id === clip))
export const clipOf = (p: Project, clip: string | null): Clip | undefined => (clip === null ? undefined : p.tracks.flatMap((t) => t.clips).find((c) => c.id === clip))
export const sourceOf = (p: Project, id: string): Source => {
  const s = p.sources.find((x) => x.id === id)
  if (!s) throw new Error(tr('재료를 찾지 못했습니다.'))
  return s
}
export const isLive = (c: Pick<Clip, 'at' | 'long'>, t: number): boolean => t >= c.at && t < endOf(c)
/** 시간 줄의 시각에 보일 원본의 시각 */
export const sourceTime = (c: MediaClip, t: number): number => c.from + Math.round((t - c.at) * c.speed)
/** 원본에서 쓰는 길이 */
export const usedOf = (c: Pick<MediaClip, 'long' | 'speed'>): number => Math.round(c.long * c.speed)
/** 이 조각을 가장 길게 늘였을 때의 길이. 그림은 끝이 없다 */
export const mostOf = (c: MediaClip, s: Source): number => (s.kind === 'image' ? Number.MAX_SAFE_INTEGER : gridUp((s.long - c.from) / c.speed))
/** 조각이 겹칠 수 있는 줄. 겹치면 화면에서 줄을 나눠 보인다 */
export const mayOverlap = (kind: TrackKind): boolean => kind === 'text' || kind === 'mark'
export const byTime = (a: Clip, b: Clip): number => a.at - b.at || a.long - b.long
/** 그 시각에 들리거나 보이는 재료 조각 */
export const usesOf = (p: Project, source: string): MediaClip[] => p.tracks.flatMap((t) => t.clips.filter(isMedia)).filter((c) => c.source === source)

/** 어긋난 곳. 없으면 빈 목록. 시험과, 파일에서 읽은 뒤의 확인에 쓴다 */
export function faults(p: Project): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  const sources = new Map(p.sources.map((s) => [s.id, s]))
  if (p.tracks.filter((t) => t.kind === 'main').length !== 1) out.push(tr('주 트랙이 하나가 아님'))
  for (const t of p.tracks) {
    let end = 0
    for (const [i, c] of t.clips.entries()) {
      const where = `${t.id}/${c.id}`
      if (seen.has(c.id)) out.push(tr('{where}: 번호가 겹침', { where }))
      seen.add(c.id)
      if (c.at % FRAME || c.long % FRAME || c.long < FRAME || c.at < 0) out.push(tr('{where}: 장에 맞지 않음', { where }))
      if (i && c.at < t.clips[i - 1]!.at) out.push(tr('{where}: 차례가 어긋남', { where }))
      if (!mayOverlap(t.kind) && c.at < end) out.push(tr('{where}: 앞 조각과 겹침', { where }))
      if (t.kind === 'main' && c.at !== end) out.push(tr('{where}: 빈틈', { where }))
      end = Math.max(end, endOf(c))
      if (!isMedia(c)) continue
      const s = sources.get(c.source)
      if (!s) out.push(tr('{where}: 재료가 없음', { where }))
      // 속도를 바꾼 조각은 나눌 때마다 시각을 맞추느라 한 장까지 길어질 수 있다. 그때는 마지막 장이 그대로 보인다
      else if (c.long > mostOf(c, s) + FRAME) out.push(tr('{where}: 원본보다 김', { where }))
      if (c.enter && (t.kind !== 'main' || !i || c.enter.long > c.long)) out.push(tr('{where}: 전환을 둘 수 없음', { where }))
      if (c.fadeIn + c.fadeOut > c.long) out.push(tr('{where}: 소리의 앞뒤가 조각보다 김', { where }))
      if ((c.rise ?? 0) + (c.fall ?? 0) > c.long) out.push(tr('{where}: 그림의 앞뒤가 조각보다 김', { where }))
    }
  }
  return out
}
