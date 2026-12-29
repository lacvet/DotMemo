/** 시험에 쓰는 프로젝트 */
import { addItem, insertMain, type NewClip } from '../../../../src/renderer/src/features/tools/video/project/edits'
import { emptyProject, FRAME, isCover, type MediaClip, mainClips, isLive, type Project, SECOND, type Source, sourceTime } from '../../../../src/renderer/src/features/tools/video/project/model'

export const S = SECOND
export const F = FRAME
export const video = (id: string, long: number, o: Partial<Source> = {}): Source => ({ id, kind: 'video', name: `${id}.mp4`, long, w: 1920, h: 1080, sound: true, ...o })
export const piece = (source: string, from: number, long: number, o: Partial<MediaClip> = {}): Omit<MediaClip, 'id' | 'at'> =>
  ({ kind: 'media', source, from, long, speed: 1, gain: 1, fadeIn: 0, fadeOut: 0, ...o })
/** 초로 적은 길이의 영상이 이어진 프로젝트 */
export function film(...longs: number[]): Project {
  const p = emptyProject('시험')
  const sources = longs.map((n, i) => video(`s${i}`, n * S))
  return insertMain({ ...p, sources }, longs.map((n, i) => piece(`s${i}`, 0, n * S)), null)
}
export const cover = (at: number, long: number): NewClip => ({ kind: 'hide', at: at * S, long: long * S, x: 0, y: 0, w: 100, h: 100 })
export const title = (at: number, long: number, text = '제목'): NewClip => ({ kind: 'title', at: at * S, long: long * S, text })
export const caption = (at: number, long: number, text = '자막'): NewClip => ({ kind: 'caption', at: at * S, long: long * S, text })
export const having = (p: Project, ...items: NewClip[]): Project => items.reduce((q, x) => addItem(q, x).project, p)
export const on = (p: Project, track: string) => p.tracks.find((t) => t.id === track)!.clips
/** [시작, 끝] (초) */
export const spans = (p: Project, track: string): [number, number][] => on(p, track).map((c) => [c.at / S, (c.at + c.long) / S])
/** 고정한 씨앗의 무작위 */
export function dice(seed: number): (most: number) => number {
  let x = seed
  return (most) => {
    x = (Math.imul(x, 1103515245) + 12345) & 0x7fffffff
    return Math.floor((x / 0x80000000) * most)
  }
}
export interface Shown {
  source: string
  s: number
  hidden: boolean
  clip: string
  /** 한 장이 걸치는 원본의 길이 */
  step: number
}
/** 내보내면 나올 장마다 원본의 어느 때가 보이고 가려져 있는지 */
export function shown(p: Project): Shown[] {
  const covers = p.tracks.flatMap((t) => t.clips.filter(isCover))
  return mainClips(p).flatMap((c) => Array.from({ length: c.long / F }, (_, i) => {
    const t = c.at + i * F
    return { source: c.source, s: sourceTime(c, t), hidden: covers.some((x) => isLive(x, t)), clip: c.id, step: F * c.speed }
  }))
}
