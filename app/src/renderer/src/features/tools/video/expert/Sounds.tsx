/** 소리의 판. 넣은 소리마다 크기를 맞추고, 말할 때 배경음을 줄인다 */
import { Mic, Music, Plus } from 'lucide-react'
import type { ReactElement } from 'react'
import { Button, Switch } from '../../../../ui'
import { SliderRow } from '../../../../ui/tool'
import { change, setTrack } from '../project/edits'
import { isMedia, mainOf, type MediaClip, type Project, type Track, trackName } from '../project/model'
import { openMaterials } from '../state/desk'
import { draft, edit, select, settle } from '../state/edit'
import { useProject, useVideo } from '../state/store'
import { lookAt } from '../timeline/drag'
import s from './expert.module.css'
import { tr } from '../../../../../../shared/i18n'
import { trRich } from '../../../../lib/rich'

const soundOf = (p: Project, t: Track): MediaClip[] => t.clips.filter(isMedia).filter((c) => p.sources.find((x) => x.id === c.source)?.sound)
export function SoundPanel(): ReactElement {
  const p = useProject()
  const all = p.tracks.filter((t) => t.kind === 'sound' && t.clips.length)
  const main = soundOf(p, mainOf(p))
  return (
    <>
      {main.length > 0 && <Main clips={main} />}
      {all.map((t) => <Lane key={t.id} t={t} p={p} />)}
      {!all.length && <p className={s.tip}>{tr('목소리나 배경음 파일을 넣으면 여기에서 크기를 맞춥니다.')}</p>}
      <div className={s.does}><Button size="sm" icon={Plus} onClick={() => void openMaterials(true)}>{tr('소리 넣기')}</Button></div>
    </>
  )
}
/** 영상에 든 소리는 조각이 여럿이어도 한꺼번에 맞춘다 */
function Main({ clips }: { clips: readonly MediaClip[] }): ReactElement {
  const to = (gain: number) => (p: Project): Project => clips.reduce((q, c) => change(q, c.id, { gain }), p)
  const same = clips.every((c) => c.gain === clips[0]!.gain)
  return (
    <section className={s.part}>
      <h4>{tr('영상의 소리')}</h4>
      <SliderRow
        label={tr('크기@@소리')} value={Math.round(clips[0]!.gain * 100)} min={0} max={200} step={5} unit="%" reset={100}
        onChange={(v) => draft(to(v / 100))} onDone={(v) => { draft(to(v / 100)); settle(tr('영상 소리의 크기')) }}
      />
      {!same && <p className={s.tip}>{tr('조각마다 크기가 다릅니다. 여기서 바꾸면 모두 같아집니다.')}</p>}
    </section>
  )
}
function Lane({ t, p }: { t: Track; p: Project }): ReactElement {
  const sel = useVideo((x) => x.sel)
  const Icon = t.loose ? Music : Mic
  return (
    <section className={s.part}>
      <h4><Icon size={13} aria-hidden />{trackName(t)}</h4>
      {(t.clips as MediaClip[]).map((c) => (
        <div key={c.id} className={s.voice} data-on={c.id === sel}>
          <button type="button" className="truncate" onClick={() => { select(c.id); lookAt(c) }}>{p.sources.find((x) => x.id === c.source)?.name}</button>
          <SliderRow
            label={tr('크기@@소리')} value={Math.round(c.gain * 100)} min={0} max={200} step={5} unit="%" reset={100}
            onChange={(v) => draft((q) => change(q, c.id, { gain: v / 100 }))} onDone={(v) => { draft((q) => change(q, c.id, { gain: v / 100 })); settle(tr('소리의 크기')) }}
          />
        </div>
      ))}
      <div className={s.switch}>
        <span>{trRich('말할 때 줄이기<small>다른 소리가 나는 동안 4분의 1로 줄입니다</small>', { small: (x) => <small>{x}</small> })}</span>
        <Switch label={tr('{name} 말할 때 줄이기', { name: trackName(t) })} checked={!!t.duck} onChange={(duck) => edit(tr('말할 때 줄이기'), (q) => setTrack(q, t.id, { duck }))} />
      </div>
    </section>
  )
}
