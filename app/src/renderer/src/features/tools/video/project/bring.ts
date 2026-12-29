/** 연 파일을 프로젝트에 넣는다. 영상과 그림은 주 트랙에, 소리는 배경음에 놓는다 */
import type { Given } from '../../../../../../shared/tools/video'
import type { Probe } from '../engine/protocol'
import { addMedia, insertMain, type Made } from './edits'
import { isMedia, mainClips, mostOf, type MediaClip, type Project, type Source, stageOf } from './model'
import { FRAME, SECOND } from './time'
import { lang, tr } from '../../../../../../shared/i18n'
import { atTime } from '../../../../../../shared/i18n/dates'

export interface Brought {
  given: Given
  probe: Probe
}
/** 그림을 보이는 시간 */
const IMAGE_LONG = 5 * SECOND

export const sourceFrom = ({ given, probe }: Brought): Source =>
  ({ id: given.source, kind: given.kind, name: given.name, long: probe.long, w: probe.w, h: probe.h, sound: probe.sound })
/** 원본 전체를 담은 조각 */
export function wholeOf(s: Source): Omit<MediaClip, 'id' | 'at'> {
  const c = { kind: 'media' as const, source: s.id, from: 0, long: FRAME, speed: 1, gain: 1, fadeIn: 0, fadeOut: 0 }
  return { ...c, long: s.kind === 'image' ? IMAGE_LONG : Math.max(FRAME, mostOf({ ...c, id: '', at: 0 }, s)) }
}
/** t: 끼워 넣을 자리. null이면 맨 뒤. 첫 영상이면 화면의 크기도 그 영상을 따른다 */
export function bring(p: Project, files: readonly Brought[], t: number | null): Project {
  const fresh = files.map(sourceFrom)
  const seen = fresh.filter((s) => s.kind !== 'sound')
  const first = seen.find((s) => s.kind === 'video') ?? seen[0]
  let q = gather(p, files)
  if (first && !mainClips(p).length && !p.tracks.some((k) => k.clips.length)) q = { ...q, ...stageOf(first.w, first.h) }
  if (seen.length) q = insertMain(q, seen.map(wholeOf), t)
  for (const s of fresh) if (s.kind === 'sound') q = addMedia(q, 'sound', { ...wholeOf(s), at: 0 }, true).project
  return q
}
/** 놓지 않고 재료로만 들인다 */
export function gather(p: Project, files: readonly Brought[]): Project {
  const known = new Set(p.sources.map((s) => s.id))
  const fresh = files.map(sourceFrom).filter((s, i, all) => !known.has(s.id) && all.findIndex((x) => x.id === s.id) === i)
  return fresh.length ? { ...p, sources: [...p.sources, ...fresh] } : p
}
/** 처음 얹는 크기. 화면의 폭에 견준 것이다 */
const OVER = 0.34
/** 화면의 가장자리에서 띄우는 거리. 짧은 쪽에 견준 것이다 */
const AWAY = 0.05
/** 영상 위에 얹는다. 오른쪽 아래에 작게 놓아 가운데를 가리지 않는다. 투명한 데가 있을 수 있는 그림에는 그림자를 넣지 않는다 */
export function layOver(p: Project, s: Source, t: number): Made {
  const k = Math.min((p.w * OVER) / s.w, (p.h * 0.6) / s.h)
  const [w, h] = [Math.max(1, Math.round(s.w * k)), Math.max(1, Math.round(s.h * k))]
  const away = Math.round(Math.min(p.w, p.h) * AWAY)
  const box = { x: p.w - w - away, y: p.h - h - away, w, h }
  return addMedia(p, 'over', { ...wholeOf(s), at: t, box, ...(s.kind === 'video' && { fx: { round: 8, shadow: 50 } }) })
}
/** 소리를 놓는다. loose: 영상을 잘라도 제자리에 있는 배경음 */
export const laySound = (p: Project, s: Source, t: number, loose: boolean): Made => addMedia(p, 'sound', { ...wholeOf(s), at: t }, loose)
/** 원본을 다른 파일로 바꾼다. 자른 자리와 넣은 것은 그대로다 */
export function swapSource(p: Project, old: string, to: Source): Project {
  const known = p.sources.some((s) => s.id === to.id)
  return {
    ...p,
    sources: known ? p.sources.filter((s) => s.id !== old || old === to.id) : p.sources.map((s) => (s.id === old ? to : s)),
    tracks: p.tracks.map((t) => (t.clips.some((c) => isMedia(c) && c.source === old)
      ? { ...t, clips: t.clips.map((c) => (isMedia(c) && c.source === old ? { ...c, source: to.id } : c)) }
      : t))
  }
}
/** 첫 파일의 이름에서 확장자를 뺀 것. 앱이 찍은 녹화는 찍은 때로 부른다 */
export function nameFrom(file: string): string {
  const m = /^record_(\d{4})(\d\d)(\d\d)_(\d\d)(\d\d)/.exec(file)
  if (m) {
    const [y, mo, d, h, min] = m.slice(1).map(Number) as [number, number, number, number, number]
    if (lang() === 'ko') return `${mo}월 ${d}일 ${h}시 ${min}분 녹화`
    return tr('{when} 녹화', { when: atTime(new Date(y, mo - 1, d, h, min), { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) })
  }
  return file.replace(/\.[^.]+$/, '').slice(0, 200) || tr('새 동영상')
}
