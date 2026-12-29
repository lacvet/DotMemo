/** 시간 줄의 조각 하나. 색만으로 가르지 않게 종류의 아이콘과 이름을 함께 보인다 */
import { ArrowUpRight, Captions, EyeOff, Focus, Grid2x2, Droplets, ImageIcon, type LucideIcon, Music, Type, Video, WandSparkles, ZoomIn } from 'lucide-react'
import { memo, type ReactElement } from 'react'
import type { Clip, Source } from '../project/model'
import { SECOND, spoken } from '../project/time'
import { select } from '../state/edit'
import { grab, lookAt, type Room } from './drag'
import { Film } from './Film'
import type { LaneKind } from './lanes'
import s from './timeline.module.css'
import { type Msg, tr, trLater } from '../../../../../../shared/i18n'
import { useLang } from '../../../../lib/lang'

const KINDS: Record<Clip['kind'], { name: Msg; icon: LucideIcon }> = {
  media: { name: trLater('영상'), icon: Video }, caption: { name: trLater('자막'), icon: Captions }, title: { name: trLater('제목'), icon: Type }, end: { name: trLater('마무리 글'), icon: Type },
  arrow: { name: trLater('화살표'), icon: ArrowUpRight }, zoom: { name: trLater('확대'), icon: ZoomIn }, hide: { name: trLater('가리기'), icon: EyeOff }, blur: { name: trLater('흐림'), icon: Droplets },
  mosaic: { name: trLater('모자이크'), icon: Grid2x2 }, spot: { name: trLater('비추기'), icon: Focus }
}
export function about(c: Clip, source?: Source): { name: string; icon: LucideIcon; text: string } {
  const k = KINDS[c.kind]
  if (c.kind === 'media') {
    const icon = source?.kind === 'sound' ? Music : source?.kind === 'image' ? ImageIcon : Video
    return { icon, name: source?.kind === 'sound' ? tr('소리') : source?.kind === 'image' ? tr('그림') : tr('영상'), text: source?.name.replace(/\.[^.]+$/, '') ?? '' }
  }
  const text = c.kind === 'zoom' ? tr('확대 {n}%', { n: Math.round(c.scale * 100) }) : 'text' in c && c.text.trim() ? c.text.replace(/\s+/g, ' ').trim() : tr(k.name)
  return { ...k, name: tr(k.name), text }
}
interface Props {
  clip: Clip
  source: Source | undefined
  lane: LaneKind
  row: number
  tall: number
  pps: number
  /** 시간 줄에서 보이는 부분 (px) */
  from: number
  to: number
  on: boolean
  lost: boolean
  room: () => Room | null
  /** 영상 조각을 끌어 옮길 수 있다 */
  loose?: boolean
}
export const ClipBox = memo(function ClipBox({ clip, source, lane, row, tall, pps, from, to, on, lost, room, loose }: Props): ReactElement {
  useLang()
  const left = (clip.at / SECOND) * pps
  const width = Math.max(6, (clip.long / SECOND) * pps - 1)
  const { icon: Icon, name, text } = about(clip, source)
  const [a, b] = [Math.max(0, Math.floor(from - left)), Math.min(width, Math.ceil(to - left))]
  const media = clip.kind === 'media' && source
  const speed = clip.kind === 'media' && clip.speed !== 1 ? tr(' · {speed}배', { speed: clip.speed }) : ''
  const fx = clip.kind === 'media' && !!(clip.fx || clip.look)
  return (
    <button
      type="button" className={s.clip} data-flip={clip.id} data-clip={clip.id} data-lane={lane} data-kind={clip.kind} data-on={on} data-lost={lost || undefined} data-move={loose || undefined}
      aria-pressed={on} aria-label={`${name}${text && text !== name ? ` ‘${text}’` : ''}${speed}${fx ? tr(', 효과 있음') : ''}, ${tr('{at}부터 {long}', { at: spoken(clip.at), long: spoken(clip.long) })}`}
      style={{ left, top: row * (tall + 4), width, height: tall }}
      onPointerDown={(e) => {
        const r = room()
        if (e.button || !r) return
        e.stopPropagation()
        grab(e.nativeEvent, clip, lane === 'main', e.currentTarget, r)
      }}
      onClick={(e) => {
        // 마우스는 누를 때 이미 골랐다. 키보드로 눌렀을 때만 온다
        if (e.detail) return
        select(clip.id)
        lookAt(clip)
      }}
    >
      {media && b > a && <Film clip={clip} source={source} pps={pps} from={a} to={b} tall={tall} sound={lane === 'sound'} />}
      <b><Icon size={12} aria-hidden /><span>{text}{speed}</span>{fx && <WandSparkles size={11} aria-hidden />}</b>
    </button>
  )
})
