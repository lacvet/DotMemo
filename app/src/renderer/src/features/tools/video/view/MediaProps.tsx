/** 영상, 그림, 소리 조각의 속성. 간단 모드에서는 소리와 시간만, 전문가 모드에서는 자리, 색, 효과, 속도까지 보인다 */
import { RotateCcw, WandSparkles } from 'lucide-react'
import type { ReactElement } from 'react'
import { Button, IconButton } from '../../../../ui'
import { Choice, Fold, SliderRow } from '../../../../ui/tool'
import { bare, change, setFx, setLook, speedUp } from '../project/edits'
import { COLORS, EFFECTS, effectsFor, type FxKey } from '../project/effects'
import { FRAME, type Look, type MediaClip, type Project, SECOND, type Source, SPEEDS, trackOf } from '../project/model'
import { grid, ticks } from '../project/time'
import { draft, edit, settle } from '../state/edit'
import { openPanel, useMode } from '../state/mode'
import { boxOf, mostTimes, sized } from './boxes'
import { Row, tenth, Times } from './Props'
import s from './props.module.css'
import { tr } from '../../../../../../shared/i18n'

export function Media({ c, p }: { c: MediaClip; p: Project }): ReactElement {
  const expert = useMode((x) => x.expert)
  const source = p.sources.find((x) => x.id === c.source)
  const track = trackOf(p, c.id)
  const seen = track?.kind === 'main' || track?.kind === 'over'
  return (
    <>
      <p className={s.file} title={source?.name}>{source?.name}</p>
      {expert && track?.kind === 'over' && source && <Place c={c} p={p} source={source} />}
      {source?.sound && <Sound c={c} long={track?.kind === 'sound'} />}
      {expert && seen && <><Colors c={c} /><Effects c={c} main={track.kind === 'main'} /></>}
      {expert && source?.kind !== 'image' && <Speed c={c} sound={!!source?.sound} />}
      {expert && seen && <Slow c={c} main={track.kind === 'main'} />}
      <Times c={c} p={p} />
      {track?.loose && <p className={s.tip}>{tr('영상을 잘라도 배경음은 제자리에 있고, 영상이 끝나면 함께 그칩니다.')}</p>}
      {!expert && seen && (c.fx || c.look || c.speed !== 1) && <p className={s.tip}>{tr('전문가 모드에서 넣은 색, 효과, 속도가 그대로 걸려 있습니다.')}</p>}
    </>
  )
}
/** 비율을 지킨 채 크기를 바꾼다. 가운데는 그대로 둔다 */
function Place({ c, p, source }: { c: MediaClip; p: Project; source: Source }): ReactElement {
  const box = boxOf(c, source, p)
  // 아주 긴 그림은 높이가 한도에 먼저 닿는다
  const most = Math.max(5, Math.min(200, Math.floor((100 * box.w * mostTimes(box)) / p.w)))
  return (
    <Fold title={tr('자리와 크기')}>
      <Row id={c.id} label={tr('크기')} value={Math.round((box.w / p.w) * 100)} min={5} max={most} unit="%" to={(v) => ({ box: sized(box, (v / 100) * p.w) })} />
      <Row id={c.id} label={tr('가로')} value={Math.round(box.x)} min={-p.w} max={p.w} to={(x) => ({ box: { ...box, x } })} />
      <Row id={c.id} label={tr('세로')} value={Math.round(box.y)} min={-p.h} max={p.h} to={(y) => ({ box: { ...box, y } })} />
    </Fold>
  )
}
function Sound({ c, long }: { c: MediaClip; long: boolean }): ReactElement {
  const most = Math.min(5, Math.max(1, Math.floor(c.long / SECOND / 2)))
  return (
    <Fold title={tr('소리')}>
      <Row id={c.id} label={tr('크기@@소리')} value={Math.round(c.gain * 100)} min={0} max={200} step={5} unit="%" reset={100} to={(v) => ({ gain: v / 100 })} />
      {long && (
        <>
          <Row id={c.id} label={tr('커지기')} value={tenth(c.fadeIn)} min={0} max={most} step={0.1} unit={tr('초')} to={(v) => ({ fadeIn: ticks(v) })} />
          <Row id={c.id} label={tr('작아지기')} value={tenth(c.fadeOut)} min={0} max={most} step={0.1} unit={tr('초')} to={(v) => ({ fadeOut: ticks(v) })} />
        </>
      )}
    </Fold>
  )
}
/** 값을 바꾸는 법이 change가 아닌 줄 */
const Value = ({ label, value, least, onSet }: { label: string; value: number; least: number; onSet: (v: number) => (p: Project) => Project }): ReactElement => (
  <SliderRow
    label={label} value={value} min={least} max={100} origin={least < 0 ? 0 : undefined} reset={0} onChange={(v) => draft(onSet(v))} onDone={(v) => { draft(onSet(v)); settle(label) }}
  />
)
function Colors({ c }: { c: MediaClip }): ReactElement {
  const some = !!c.look || !!c.fx?.warm
  return (
    <Fold title={tr('색')} actions={some && <IconButton icon={RotateCcw} size="sm" label={tr('색을 원래대로')} onClick={() => edit(tr('색을 원래대로'), (p) => setFx(setLook(p, c.id, { light: 0, contrast: 0, color: 0 }), c.id, { warm: 0 }))} />}>
      {(Object.keys(COLORS) as (keyof Look)[]).map((k) => (
        <Value key={k} label={tr(COLORS[k].name)} value={c.look?.[k] ?? 0} least={COLORS[k].least} onSet={(v) => (p) => setLook(p, c.id, { [k]: v })} />
      ))}
      <Value label={tr(EFFECTS.warm.name)} value={c.fx?.warm ?? 0} least={EFFECTS.warm.least} onSet={(v) => (p) => setFx(p, c.id, { warm: v })} />
    </Fold>
  )
}
/** 걸어 둔 효과의 세기. 거는 것은 왼쪽의 판에서 한다 */
function Effects({ c, main }: { c: MediaClip; main: boolean }): ReactElement {
  const on = effectsFor(main).filter((k): k is FxKey => k !== 'warm' && !!c.fx?.[k])
  return (
    <Fold title={tr('효과')} actions={on.length > 0 && <IconButton icon={RotateCcw} size="sm" label={tr('효과 모두 빼기')} onClick={() => edit(tr('효과 모두 빼기'), (p) => (c.look || c.fx?.warm ? setFx(p, c.id, Object.fromEntries(on.map((k) => [k, 0]))) : bare(p, c.id)))} />}>
      {on.map((k) => <Value key={k} label={tr(EFFECTS[k].name)} value={c.fx![k]!} least={0} onSet={(v) => (p) => setFx(p, c.id, { [k]: v })} />)}
      <Button size="sm" variant="ghost" icon={WandSparkles} onClick={() => openPanel('looks')}>{on.length ? tr('효과 더 고르기') : tr('효과 고르기')}</Button>
    </Fold>
  )
}
const RATES = SPEEDS.map((v) => ({ value: String(v), label: tr('{v}배', { v }) }))
function Speed({ c, sound }: { c: MediaClip; sound: boolean }): ReactElement {
  const now = String(c.speed)
  return (
    <Fold title={tr('속도')}>
      <Choice label={tr('속도')} value={now} options={RATES.some((x) => x.value === now) ? RATES : [{ value: now, label: tr('{now}배', { now }) }, ...RATES]} onChange={(v) => edit(tr('{v}배로', { v }), (p) => speedUp(p, c.id, Number(v)))} />
      {sound && c.speed !== 1 && <p className={s.tip}>{tr('1배가 아니면 소리가 나지 않습니다.')}</p>}
    </Fold>
  )
}
/** 서서히 나타나고 사라지기. 0이면 바로 나온다 */
function Slow({ c, main }: { c: MediaClip; main: boolean }): ReactElement {
  const most = Math.min(3, Math.floor((c.long / SECOND) * 10) / 10)
  const row = (label: string, key: 'rise' | 'fall'): ReactElement => {
    const to = (v: number) => (p: Project): Project => change(p, c.id, { [key]: v ? Math.max(FRAME, grid(ticks(v))) : undefined })
    return (
      <SliderRow label={label} value={tenth(c[key] ?? 0)} min={0} max={Math.max(0.1, most)} step={0.1} unit={tr('초')} reset={0} onChange={(v) => draft(to(v))} onDone={(v) => { draft(to(v)); settle(label) }} />
    )
  }
  return (
    <Fold title={tr('서서히@@전환')}>
      {row(tr('나타나기'), 'rise')}
      {row(tr('사라지기'), 'fall')}
      {main && (c.rise || c.fall) ? <p className={s.tip}>{tr('검은 화면에서 밝아지고, 검은 화면으로 어두워집니다.')}</p> : null}
    </Fold>
  )
}
