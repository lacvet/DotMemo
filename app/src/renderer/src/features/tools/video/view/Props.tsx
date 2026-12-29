/** 고른 것의 속성. 끄는 동안에는 그림만 바뀌고, 손을 떼면 되돌리기에 한 번 남는다 */
import { SlidersHorizontal, Trash2, TriangleAlert } from 'lucide-react'
import { type ReactElement, useEffect, useRef } from 'react'
import { Field, IconButton, Segmented, Switch, Textarea } from '../../../../ui'
import { Fold, NumberField, Panel, SliderRow } from '../../../../ui/tool'
import { cx } from '../../../../lib/format'
import { useNarrow } from '../../common/narrow'
import { tip } from '../commands'
import { change, move, type Patch, trim, trimMain, turnInto } from '../project/edits'
import { type Clip, clipOf, type Cover, endOf, isMedia, longOf, mainClips, mainOf, type MediaClip, type Project, type Title, trackOf } from '../project/model'
import { FRAME, seconds, spoken, ticks } from '../project/time'
import { erase } from '../state/acts'
import { draft, edit, settle } from '../state/edit'
import { useMode } from '../state/mode'
import { useProject, useVideo } from '../state/store'
import { about } from '../timeline/ClipBox'
import { CaptionDetails, SimpleStyle, TitleDetails } from './Styles'
import { Media } from './MediaProps'
import s from './props.module.css'
import { named, tr, trLater } from '../../../../../../shared/i18n'
import { trRich } from '../../../../lib/rich'

/** 쓰다가 이만큼 멈추면 되돌리기 한 단계로 남긴다 (ms) */
const REST = 900

export function Props(): ReactElement | null {
  const p = useProject()
  const sel = useVideo((x) => x.sel)
  const open = useVideo((x) => x.panel)
  const narrow = useNarrow()
  const expert = useMode((x) => x.expert)
  const c = clipOf(p, sel)
  // 넓은 전문가 모드에서는 늘 자리를 차지한다. 고를 때마다 미리 보기가 비켜서지 않는다
  const side = expert && !narrow
  if (narrow && !open) return null
  if (!c) return side ? <About p={p} /> : null
  const { name, icon } = about(c, isMedia(c) ? p.sources.find((x) => x.id === c.source) : undefined)
  return (
    <Panel
      key={c.id} title={name} icon={icon} className={cx(s.panel, side && s.side)}
      actions={<IconButton icon={Trash2} size="sm" {...tip('erase')} onClick={() => erase()} />}
    >
      <Body c={c} p={p} />
    </Panel>
  )
}
/** 고른 것이 없을 때: 이 프로젝트가 어떤 것인지 */
function About({ p }: { p: Project }): ReactElement {
  const long = longOf(p)
  const rows = [[tr('화면@@영상'), `${p.w} × ${p.h}`], [tr('길이'), long ? spoken(long) : tr('비어 있음')], [tr('영상 조각'), tr('{n}개', { n: mainClips(p).length })], [tr('재료'), tr('{n}개', { n: p.sources.length })]] as const
  return (
    <Panel title={tr('프로젝트')} icon={SlidersHorizontal} className={cx(s.panel, s.side)}>
      <dl className={s.about}>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <p className={s.tip}>{tr('시간 줄에서 조각을 고르면 자리, 색, 속도, 소리를 여기에서 바꿉니다.')}</p>
    </Panel>
  )
}
function Body({ c, p }: { c: Clip; p: Project }): ReactElement {
  const expert = useMode((x) => x.expert)
  if (isMedia(c)) return <Media c={c} p={p} />
  return (
    <>
      {'text' in c && <Words c={c} />}
      {(c.kind === 'title' || c.kind === 'end') && <><Place c={c} />{expert && <TitleDetails c={c} />}</>}
      {c.kind === 'caption' && (expert ? <CaptionDetails c={c} /> : <SimpleStyle c={c} />)}
      {(c.kind === 'hide' || c.kind === 'blur' || c.kind === 'mosaic') && <How c={c} p={p} />}
      {'w' in c && <Spot c={c} p={p} />}
      {c.kind === 'zoom' && (
        <Fold title={tr('확대')}>
          <Row id={c.id} label={tr('배율')} value={Math.round(c.scale * 100)} min={110} max={400} step={5} unit="%" to={(v) => ({ scale: v / 100 })} />
          <Row id={c.id} label={tr('가로')} value={Math.round(c.x)} min={0} max={p.w} to={(x) => ({ x })} />
          <Row id={c.id} label={tr('세로')} value={Math.round(c.y)} min={0} max={p.h} to={(y) => ({ y })} />
        </Fold>
      )}
      <Times c={c} p={p} />
    </>
  )
}
export function Row({ id, label, value, min, max, step, unit, reset, to }: {
  id: string; label: string; value: number; min: number; max: number; step?: number; unit?: string; reset?: number; to: (v: number) => Patch
}): ReactElement {
  return (
    <SliderRow
      label={label} value={value} min={min} max={max} step={step} unit={unit} reset={reset}
      onChange={(v) => draft((p) => change(p, id, to(v)))} onDone={(v) => { draft((p) => change(p, id, to(v))); settle(label) }}
    />
  )
}
function Spot({ c, p }: { c: Cover; p: Project }): ReactElement {
  return (
    <Fold title={tr('자리')}>
      <Row id={c.id} label={tr('가로')} value={Math.round(c.x)} min={0} max={p.w} to={(x) => ({ x })} />
      <Row id={c.id} label={tr('세로')} value={Math.round(c.y)} min={0} max={p.h} to={(y) => ({ y })} />
      <Row id={c.id} label={tr('너비')} value={Math.round(c.w)} min={16} max={p.w} to={(w) => ({ w })} />
      <Row id={c.id} label={tr('높이')} value={Math.round(c.h)} min={16} max={p.h} to={(h) => ({ h })} />
    </Fold>
  )
}
const HOW = [{ value: 'hide', label: trLater('단색') }, { value: 'mosaic', label: trLater('모자이크') }, { value: 'blur', label: trLater('흐림') }] as const
function How({ c, p }: { c: Cover; p: Project }): ReactElement {
  return (
    <div className={s.group}>
      <Segmented label={tr('가리는 방법')} value={c.kind as 'hide' | 'mosaic' | 'blur'} options={named(HOW)} onChange={(k) => edit(tr('가리는 방법'), (p) => turnInto(p, c.id, k))} />
      {c.kind === 'hide'
        ? <p className={s.tip}>{tr('만든 영상에는 가린 자리의 그림이 남지 않습니다.')}</p>
        : <p className={s.warn} role="note"><TriangleAlert size={15} aria-hidden />{tr('글자는 되살릴 수 있습니다. 이름이나 비밀번호는 단색으로 가리세요.')}</p>}
      {(c.top || p.tracks.some((t) => t.kind === 'over' && t.clips.length)) && (
        <div className={s.switch}>
          <span>{trRich('얹은 영상도 가리기<small>영상을 옮겨도 가린 자리는 따라가지 않습니다</small>', { small: (x) => <small>{x}</small> })}</span>
          <Switch label={tr('얹은 영상도 가리기')} checked={!!c.top} onChange={(top) => edit(tr('얹은 영상도 가리기'), (q) => change(q, c.id, { top: top || undefined }))} />
        </div>
      )}
    </div>
  )
}
const PLACES = [{ value: 'title', label: trLater('왼쪽 아래') }, { value: 'end', label: trLater('화면 가운데') }] as const
const Place = ({ c }: { c: Title }): ReactElement => (
  <div className={s.group}><Segmented label={tr('글의 자리')} value={c.kind} options={named(PLACES)} onChange={(k) => edit(tr('글의 자리'), (p) => turnInto(p, c.id, k))} /></div>
)
/** 글. 쓰는 대로 화면에 보이고, 멈추거나 나갈 때 한 단계로 남는다 */
function Words({ c }: { c: Exclude<Clip, MediaClip> & { text: string } }): ReactElement {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const done = (): void => {
    clearTimeout(timer.current)
    settle(tr('글 고치기'))
  }
  useEffect(() => () => clearTimeout(timer.current), [])
  const write = (patch: Patch): void => {
    draft((p) => change(p, c.id, patch))
    clearTimeout(timer.current)
    timer.current = setTimeout(done, REST)
  }
  const many = c.kind === 'title' || c.kind === 'end'
  return (
    <div className={s.group}>
      <Textarea
        data-words aria-label={tr('글')} rows={many ? 2 : 3} value={c.text} maxLength={2000} onBlur={done} onChange={(e) => write({ text: e.target.value })}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return
          // Enter로 다 썼다고 하고, 줄은 Shift+Enter로 바꾼다
          if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Escape') {
            e.preventDefault()
            e.currentTarget.blur()
          }
        }}
      />
      {many && (
        <Field label={tr('작은 글')}>
          <Textarea aria-label={tr('작은 글')} rows={2} value={c.note ?? ''} maxLength={2000} onBlur={done} onChange={(e) => write({ note: e.target.value || undefined })} />
        </Field>
      )}
      <p className={s.tip}>{tr('Enter로 마치고, 줄은 Shift+Enter로 바꿉니다.')}</p>
    </div>
  )
}
export const tenth = (t: number): number => Math.round(seconds(t) * 10) / 10
export function Times({ c, p }: { c: Clip; p: Project }): ReactElement {
  const main = trackOf(p, c.id) === mainOf(p)
  const long = (v: number): void => void edit(tr('길이 바꾸기'), (q) => (main ? trimMain : trim)(q, c.id, 'tail', c.at + Math.max(FRAME, ticks(v))))
  return (
    <Fold title={tr('시간')}>
      <div className={s.pair}>
        <NumberField label={tr('시작')} prefix={tr('시작')} value={tenth(c.at)} min={0} step={0.1} unit={tr('초')} disabled={main} onDone={(v) => edit(tr('옮기기'), (q) => move(q, c.id, ticks(v)))} />
        <NumberField label={tr('길이')} prefix={tr('길이')} value={tenth(c.long)} min={0.1} step={0.1} unit={tr('초')} onDone={long} />
      </div>
      {!main && <p className={s.tip}>{tr('{tenth}초에 끝납니다.', { tenth: tenth(endOf(c)) })}</p>}
    </Fold>
  )
}
