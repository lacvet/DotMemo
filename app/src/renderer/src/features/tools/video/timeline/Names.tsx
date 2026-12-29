/** 전문가 모드의 시간 줄에만 있는 것: 줄의 이름과 눈, 이음매의 마름모 */
import { AudioLines, Captions, Eye, EyeOff, Film, Layers, type LucideIcon, Music, Sparkles, Type, Volume2, VolumeX } from 'lucide-react'
import type { ReactElement } from 'react'
import { IconButton } from '../../../../ui'
import { TURNS } from '../engine/draw/turns'
import { mainOf, type Project, SECOND, type Track } from '../project/model'
import { clock, spoken } from '../project/time'
import { flipLane } from '../state/acts'
import { openPanel, useMode } from '../state/mode'
import { pause, seek } from '../state/screen'
import { useVideo } from '../state/store'
import { GAP, type Lane } from './lanes'
import s from './timeline.module.css'
import { tr } from '../../../../../../shared/i18n'

const ICONS: Record<Track['kind'], LucideIcon> = { caption: Captions, text: Type, mark: Sparkles, over: Layers, main: Film, sound: AudioLines }
/** 왼쪽에 붙어 있는 이름. 시간 줄을 옆으로 굴려도 그대로 있다 */
export function Names({ lanes, p }: { lanes: readonly Lane[]; p: Project }): ReactElement {
  return (
    <div className={s.names}>
      {lanes.map((l) => {
        const t = p.tracks.find((x) => x.id === l.id)
        const kind = t?.kind ?? 'over'
        const Icon = t?.loose ? Music : ICONS[kind]
        const sound = kind === 'sound'
        // 주 트랙은 끄지 않는다. 끄면 영상이 통째로 검게 나온다
        const can = t && t !== mainOf(p) && (t.clips.length > 0 || t.off)
        return (
          <div key={l.id} className={s.title} data-off={l.off || undefined} title={l.name} style={{ height: l.rows * (l.tall + GAP) - GAP }}>
            <Icon size={14} aria-hidden /><span>{l.name}</span>
            {can && (
              <IconButton
                icon={sound ? (l.off ? VolumeX : Volume2) : l.off ? EyeOff : Eye} size="sm" label={`${l.name} ${sound ? (l.off ? tr('소리 켜기') : tr('소리 끄기')) : l.off ? tr('보이기') : tr('숨기기')}`}
                onClick={() => void flipLane(l.id)}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}
/** 이어 붙인 자리마다 마름모를 둔다. 전환이 있으면 칠하고 그 길이를 보인다 */
export function Joins({ p, pps, from, to }: { p: Project; pps: number; from: number; to: number }): ReactElement {
  const join = useMode((x) => x.join)
  const busy = useVideo((x) => x.draft !== null)
  return (
    <>
      {mainOf(p).clips.slice(1).map((c) => {
        const x = (c.at / SECOND) * pps
        const enter = 'enter' in c ? c.enter : undefined
        const long = enter ? (enter.long / SECOND) * pps : 0
        if (x + long < from || x > to) return null
        const name = enter ? tr('전환 ‘{name}’ {spoken}', { name: tr(TURNS[enter.kind].name), spoken: spoken(enter.long) }) : tr('전환 없음')
        return (
          <span key={c.id} className={s.seam} style={{ left: x }}>
            {enter && <i style={{ width: Math.max(4, long) }} />}
            <button
              type="button" className={s.gem} data-has={!!enter} aria-pressed={c.id === join} aria-label={tr('{clock} 이음매, {name}', { clock: clock(c.at), name })} title={enter ? name : tr('전환 넣기')} disabled={busy}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => {
                pause()
                useMode.setState({ join: c.id })
                openPanel('turns')
                seek(c.at)
              }}
            />
          </span>
        )
      })}
    </>
  )
}
