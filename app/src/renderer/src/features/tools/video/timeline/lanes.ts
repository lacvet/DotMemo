/** 프로젝트를 시간 줄의 줄로 나눈다. 간단 모드는 넣은 것, 자막, 영상 세 줄이고 소리는 넣었을 때만 보인다. 전문가 모드는 트랙마다 한 줄이다 */
import { type Clip, endOf, isMedia, mainOf, type Project, type Track, trackName } from '../project/model'
import { listed, type Msg, tr, trLater } from '../../../../../../shared/i18n'

export type LaneKind = 'items' | 'caption' | 'over' | 'main' | 'sound'
export interface Lane {
  id: string
  name: string
  kind: LaneKind
  clips: { clip: Clip; row: number }[]
  rows: number
  /** 한 칸의 높이 */
  tall: number
  off: boolean
  /** 비었을 때 보일 말 */
  hint?: string
}
export const TALL: Record<LaneKind, number> = { items: 28, caption: 28, over: 38, main: 74, sound: 34 }
/** 줄이 많은 전문가 모드에서는 영상의 줄을 낮춘다 */
const LOW = 58
/** 파형이 차지하는 높이 */
export const WAVE = 20
export const GAP = 4

/** 겹치는 것을 아래 칸으로 내린다. 먼저 시작한 것이 위에 있다 */
export function stack(clips: readonly Clip[]): { placed: { clip: Clip; row: number }[]; rows: number } {
  const ends: number[] = []
  const placed = [...clips].sort((a, b) => a.at - b.at || b.long - a.long).map((clip) => {
    const free = ends.findIndex((e) => e <= clip.at)
    const row = free < 0 ? ends.length : free
    ends[row] = endOf(clip)
    return { clip, row }
  })
  return { placed, rows: Math.max(1, ends.length) }
}
const lane = (id: string, name: string, kind: LaneKind, tracks: readonly Track[], hint?: string): Lane => {
  const { placed, rows } = stack(tracks.flatMap((t) => t.clips))
  return { id, name, kind, clips: placed, rows, tall: TALL[kind], off: tracks.length > 0 && tracks.every((t) => t.off), hint }
}
export function simpleLanes(p: Project): Lane[] {
  const of = (...kinds: Track['kind'][]): Track[] => p.tracks.filter((t) => kinds.includes(t.kind))
  return [
    lane('items', tr('넣은 것'), 'items', of('text', 'mark'), tr('확대, 가리기, 화살표, 제목이 여기에 놓입니다')),
    lane('caption', tr('자막'), 'caption', of('caption'), tr('자막이 여기에 놓입니다. 자막 파일(SRT, VTT)을 끌어다 놓아도 됩니다')),
    lane('main', tr('영상'), 'main', [mainOf(p)]),
    ...of('sound').filter((t) => t.clips.length).map((t) => lane(t.id, trackName(t), 'sound', [t]))
  ]
}
/** 얹은 것이 없을 때 보일 빈 줄의 이름 */
export const EMPTY_OVER = 'over'
const HINTS: Partial<Record<Track['kind'], Msg>> = { caption: trLater('자막이 놓이는 줄'), text: trLater('제목과 화살표가 놓이는 줄'), mark: trLater('확대와 가리기가 놓이는 줄') }
export function expertLanes(p: Project): Lane[] {
  const kindOf = (t: Track): LaneKind => (t.kind === 'text' || t.kind === 'mark' ? 'items' : t.kind)
  const all = p.tracks.filter((t) => (t.kind !== 'over' && t.kind !== 'sound') || t.clips.length).map((t) => {
    const l = lane(t.id, t.kind === 'text' ? tr('글과 도형') : t.kind === 'main' ? tr('영상 1') : trackName(t), kindOf(t), [t], HINTS[t.kind] && tr(HINTS[t.kind]!))
    return t.kind === 'main' ? { ...l, tall: LOW } : l
  })
  if (!all.some((l) => l.kind === 'over')) all.splice(all.findIndex((l) => l.kind === 'main'), 0, lane(EMPTY_OVER, tr('영상 2'), 'over', [], tr('왼쪽의 재료를 누르면 영상 위에 얹습니다')))
  return all
}
/** 간단 모드의 시간 줄에 보이지 않지만 그대로 나오는 것 */
export function unseen(p: Project): string | null {
  const main = mainOf(p).clips.filter(isMedia)
  const seen = p.tracks.filter((t) => t.kind === 'over' && !t.off).flatMap((t) => t.clips.filter(isMedia))
  const turns = main.slice(1).filter((c) => c.enter).length
  const looks = [...main, ...seen].filter((c) => c.fx || c.look).length
  const all = [[seen.length, tr('위에 얹은 것')], [turns, tr('전환')], [looks, tr('효과를 건 조각')]] as const
  const said = all.filter(([n]) => n).map(([n, what]) => tr('{what} {n}개', { what, n }))
  return said.length ? listed(said) : null
}
/** 끝이 달라붙을 자리 */
export function edgesOf(p: Project, except: string, head: number): number[] {
  const all = p.tracks.flatMap((t) => t.clips.filter((c) => c.id !== except).flatMap((c) => [c.at, endOf(c)]))
  return [...new Set([0, head, ...all])]
}
/** near 안에서 가장 가까운 끝. 없으면 null */
export function nearest(t: number, edges: readonly number[], near: number): number | null {
  let best: number | null = null
  for (const e of edges) if (Math.abs(e - t) <= near && (best === null || Math.abs(e - t) < Math.abs(best - t))) best = e
  return best
}
