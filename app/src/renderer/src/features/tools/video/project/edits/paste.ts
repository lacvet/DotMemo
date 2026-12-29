/** 오려 두고 붙이기 */
import { clipOf, type Cover, endOf, isMedia, type Clip, type Project, trackOf } from '../model'
import { coversOver, withCovers } from './covers'
import { addItem, addMedia, type Made } from './items'
import { insertMain } from './main'
import { Ids } from './parts'
import { tr } from '../../../../../../../shared/i18n'

/** 붙일 것과, 그것이 있던 줄의 갈래 */
export interface Held {
  clip: Clip
  on: 'main' | 'over' | 'sound' | 'item'
  loose: boolean
  /** 영상 조각이면 그 위의 가리기. 붙인 장면이 가려지지 않은 채 다시 나오지 않게 한다 */
  covers: Cover[]
}
export function hold(p: Project, id: string | null): Held | null {
  const clip = clipOf(p, id)
  const track = clip && trackOf(p, clip.id)
  if (!track) return null
  const on = track.kind === 'main' || track.kind === 'over' || track.kind === 'sound' ? track.kind : 'item'
  return { clip, on, loose: !!track.loose, covers: on === 'main' ? coversOver(p, clip) : [] }
}
/** 재생 자리에 붙인다. 영상은 그 자리에 끼워 넣고, 나머지는 그 자리의 줄에 놓는다 */
export function paste(p: Project, { clip, on, loose, covers }: Held, t: number): Made {
  // 다른 프로젝트에서 오려 왔을 수 있다
  if (isMedia(clip) && !p.sources.some((s) => s.id === clip.source)) throw new Error(tr('이 프로젝트에 없는 재료입니다. 파일을 먼저 가져오세요.'))
  if (!isMedia(clip)) return addItem(p, { ...clip, at: t })
  if (on !== 'main') return addMedia(p, on === 'item' ? 'over' : on, { ...clip, at: t }, loose)
  const { enter: _, ...rest } = clip
  const project = insertMain(p, [rest], t)
  const old = new Set(p.tracks.flatMap((k) => k.clips.map((c) => c.id)))
  const made = project.tracks.find((k) => k.kind === 'main')!.clips.filter((c) => !old.has(c.id))
  // 가운데에 끼우면 나뉜 뒷조각도 새 번호를 받는다. 붙인 것은 원본에서 시작하는 때가 같다
  const mine = made.find((c) => isMedia(c) && c.source === clip.source && c.from === clip.from && c.long === clip.long) ?? made[0]
  if (!mine) return { project, ids: [] }
  return { project: withCovers(project, covers.map((x) => ({ ...x, at: x.at + mine.at })), new Ids(project.seq)), ids: [mine.id] }
}
/** 바로 뒤에 하나 더 둔다 */
export function double(p: Project, id: string | null): Made {
  const held = hold(p, id)
  return held ? paste(p, held, endOf(held.clip)) : { project: p, ids: [] }
}
