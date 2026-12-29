/** 자막과 제목의 모양. 견본은 두 모드에, 세부는 전문가 모드에만 보인다. 모두에게 적용하는 것이 기본이다 */
import { type ReactElement, useMemo } from 'react'
import { Button, Segmented, Switch } from '../../../../ui'
import { Choice, type ChoiceGroup, type ChoiceOption, ColorField, Fold, SliderRow } from '../../../../ui/tool'
import { ofCaption, type Shots, useHere } from '../expert/sample'
import { SampleTile } from '../expert/Tile'
import tiles from '../expert/expert.module.css'
import { BACK_NAMES, FACE_NAMES, lookOf, PRESETS, weightsFor } from '../project/presets'
import { type Back, type Caption, type CaptionStyle, clipOf, type Face, FACES, type Motion, SECOND, type Title, type TitleStyle } from '../project/model'
import { type Kind, kindOfWords, restyle, sameStyle, setAll, setOwn, sharedStyle } from '../project/styles'
import { draft, edit, settle } from '../state/edit'
import { askFonts, useFonts } from '../state/fonts'
import { useProject, useVideo } from '../state/store'
import s from './props.module.css'
import { WordTiles } from './WordStyle'
import { type Msg, named, tr, trLater } from '../../../../../../shared/i18n'

/** 고른 자막. 고르지 않았으면 모든 자막의 모양을 고친다 */
export function useCaption(): Caption | undefined {
  const c = clipOf(useProject(), useVideo((x) => x.sel))
  return c?.kind === 'caption' ? c : undefined
}
/** 모양 견본. 자리와 나타나는 모습은 그대로 두고 글씨와 바탕만 바꾼다 */
export function CaptionTiles({ c, shots }: { c?: Caption; shots: Shots }): ReactElement {
  const p = useProject()
  const now = c?.style ?? sharedStyle(p, 'caption')
  const size = `${p.w}x${p.h}`
  // biome-ignore lint/correctness/useExhaustiveDependencies: 화면의 크기가 바뀔 때만 다시 만든다
  const all = useMemo(() => PRESETS.map((x) => ({ ...x, sample: ofCaption(x.style) })), [size])
  const pick = (name: string, style: CaptionStyle): void =>
    void edit(tr('자막 모양: {name}', { name }), (q) => {
      const next = { ...style, place: now.place, motion: now.motion }
      return restyle(q, c, 'caption', { ...cleared(now), ...next })
    })
  return (
    // biome-ignore lint/a11y/useSemanticElements: fieldset은 격자로 놓이지 않는다
    <div className={tiles.tiles} role="group" aria-label={tr('자막 모양 견본')}>
      {all.map((x) => <SampleTile key={tr(x.name)} name={tr(x.name)} pressed={sameStyle(lookOf(now), x.style)} sample={x.sample} shots={shots} onPick={() => pick(tr(x.name), x.style)} />)}
    </div>
  )
}
/** 앞의 견본이 정한 칸을 비운다 */
const cleared = (s: CaptionStyle): CaptionStyle => Object.fromEntries(Object.keys(s).map((k) => [k, undefined]))

const MOVES: readonly { motion: Motion | undefined; name: Msg }[] = [
  { motion: undefined, name: trLater('바로') }, { motion: 'fade', name: trLater('서서히') }, { motion: 'rise', name: trLater('떠오르기') }, { motion: 'pop', name: trLater('톡 튀어나오기') }, { motion: 'type', name: trLater('한 글자씩') }
]
export function CaptionMoves({ c, shots }: { c?: Caption; shots: Shots }): ReactElement {
  const p = useProject()
  const now = c?.style ?? sharedStyle(p, 'caption')
  const key = JSON.stringify([p.w, p.h, lookOf(now)])
  // biome-ignore lint/correctness/useExhaustiveDependencies: 글씨와 바탕이 바뀔 때만 다시 만든다
  const all = useMemo(() => MOVES.map((x) => ({ ...x, sample: ofCaption({ ...lookOf(now), motion: x.motion }, { from: 0, to: 0.9 * SECOND }) })), [key])
  return (
    <section className={tiles.part} aria-label={tr('자막이 나타나는 모습')}>
      <h4>{tr('나타나는 모습')}</h4>
      <div className={tiles.tiles}>
        {all.map((x) => (
          <SampleTile
            key={tr(x.name)} name={tr(x.name)} pressed={now.motion === x.motion} sample={x.sample} shots={shots}
            onPick={() => edit(tr('자막 나타나기: {name}', { name: tr(x.name) }), (q) => restyle(q, c, 'caption', { motion: x.motion }))}
          />
        ))}
      </div>
    </section>
  )
}
/** 모두와 함께 바뀔지, 이것만 다르게 둘지 */
export function Scope({ c }: { c: Caption | Title }): ReactElement {
  const p = useProject()
  const kind = kindOfWords(c)
  const [one, all] = kind === 'caption' ? [tr('자막@@문장 속'), tr('모든 자막@@문장 속')] : [tr('글@@문장 속'), tr('모든 제목과 마무리 글@@문장 속')]
  const own = !!c.style
  return (
    <>
      <div className={s.switch}>
        <span>{tr('이 {one}만 다르게', { one })}<small>{own ? tr('다른 {one}은 바뀌지 않습니다', { one }) : tr('지금은 {all}이 함께 바뀝니다', { all })}</small></span>
        <Switch
          label={tr('이 {one}만 다르게', { one })} checked={own}
          onChange={(on) => edit(on ? tr('이 {one}만 다르게', { one }) : tr('{all}과 같게', { all }), (q) => setOwn(q, c.id, on ? sharedStyle(p, kind) : null))}
        />
      </div>
      {own && <Button size="sm" onClick={() => edit(tr('{all}을 이 모양으로', { all }), (q) => setAll(q, kind, c.style!))}>{tr('{all}을 이 모양으로', { all })}</Button>}
    </>
  )
}
/** 간단 모드의 자막 판: 견본과 말하는 낱말 */
export function SimpleStyle({ c }: { c: Caption }): ReactElement {
  const shots = useHere(true)
  const word = !!useProject().styles?.word
  return (
    <>
      <Fold title={tr('모양@@글')}><div className={s.stack}><CaptionTiles c={c} shots={shots} /><Scope c={c} /></div></Fold>
      <Fold title={tr('말하는 낱말')} defaultOpen={word}><WordTiles c={c} shots={shots} /></Fold>
    </>
  )
}

const PC = 'pc:'
type FaceValue = 'gothic' | Face | `pc:${string}`
const appFaces = (): ChoiceOption<FaceValue>[] => [{ value: 'gothic', label: tr('고딕'), hint: tr('기본') }, ...FACES.map((f) => ({ value: f, label: tr(FACE_NAMES[f].name), hint: tr(FACE_NAMES[f].font) }))]
function FaceField({ now, onPick }: { now: TitleStyle; onPick: (patch: TitleStyle) => void }): ReactElement {
  const names = useFonts((x) => x.names)
  const list = names ?? []
  const mine = now.local && !list.includes(now.local) ? [now.local, ...list] : list
  const options: (ChoiceOption<FaceValue> | ChoiceGroup<FaceValue>)[] = [
    { group: tr('앱에 든 글씨체'), options: appFaces() },
    ...(mine.length ? [{ group: tr('이 PC의 글꼴'), options: mine.map((n) => ({ value: `${PC}${n}` as FaceValue, label: n })) }] : [])
  ]
  const pick = (v: FaceValue): void =>
    onPick(v.startsWith(PC) ? { local: v.slice(PC.length), face: undefined } : { local: undefined, face: v === 'gothic' ? undefined : (v as Face) })
  return (
    <div onPointerEnter={() => void askFonts()} onFocusCapture={() => void askFonts()}>
      <Choice label={tr('글씨체')} className={s.wide} value={now.local ? `${PC}${now.local}` : (now.face ?? 'gothic')} options={options} onChange={pick} />
      {now.local && <p className={s.tip}>{tr('이 글꼴이 없는 PC에서는 기본 글씨체로 보입니다.')}</p>}
    </div>
  )
}
/** 글씨체, 굵기, 색. 자막과 제목이 함께 쓴다 */
function Letters({ c, kind, now, title }: { c: Caption | Title; kind: Kind; now: TitleStyle; title: boolean }): ReactElement {
  const weights = weightsFor(now, title)
  return (
    <>
      <FaceField now={now} onPick={(patch) => edit(tr('글씨체'), (q) => restyle(q, c, kind, patch))} />
      {weights.length > 0 && (
        <Segmented
          label={tr('굵기')} value={weights.some((w) => w.value === now.weight) ? now.weight! : 'base'} options={weights}
          onChange={(w) => edit(tr('굵기'), (q) => restyle(q, c, kind, { weight: w === 'base' ? undefined : w }))}
        />
      )}
      <Hue c={c} kind={kind} label={tr('글자색')} name="color" value={now.color} base="#ffffff" />
    </>
  )
}
/** 색 한 칸. 기본 색을 고르면 정하지 않은 것으로 돌아간다 */
function Hue({ c, kind, label, name, value, base }: { c: Caption | Title; kind: Kind; label: string; name: 'color' | 'under'; value: string | undefined; base: string }): ReactElement {
  const to = (hex: string): void => draft((q) => restyle(q, c, kind, { [name]: hex.toLowerCase() === base ? undefined : hex.toLowerCase() }))
  return <div className={s.hue}><span>{label}</span><ColorField label={label} showCode value={value ?? base} onChange={to} onDone={(hex) => { to(hex); settle(label) }} /></div>
}
const BACKS = (['plate', 'band', 'outline', 'shadow', 'none'] as const).map((value) => ({ value, label: BACK_NAMES[value] }))
const PLACES = [{ value: 'top', label: trLater('위') }, { value: 'middle', label: trLater('가운데') }, { value: 'bottom', label: trLater('아래') }] as const
export function CaptionDetails({ c }: { c: Caption }): ReactElement {
  const p = useProject()
  const now = c.style ?? sharedStyle(p, 'caption')
  const size = (v: number): void => draft((q) => restyle(q, c, 'caption', { size: v === 100 ? undefined : v / 100 }))
  return (
    <>
      <div className={s.group}><Scope c={c} /></div>
      <Fold title={tr('글씨')}>
        <div className={s.stack}>
          <Letters c={c} kind="caption" now={now} title={false} />
          <SliderRow label={tr('크기')} value={Math.round((now.size ?? 1) * 100)} min={50} max={250} step={5} unit="%" reset={100} onChange={size} onDone={(v) => { size(v); settle(tr('자막 크기')) }} />
        </div>
      </Fold>
      <Fold title={tr('바탕과 자리')}>
        <div className={s.stack}>
          <Choice
            label={tr('바탕')} className={s.wide} value={now.back ?? 'plate'} options={named(BACKS)}
            onChange={(v) => edit(tr('자막 바탕'), (q) => restyle(q, c, 'caption', { back: v === 'plate' ? undefined : (v as Back) }))}
          />
          {now.back !== 'none' && <Hue c={c} kind="caption" label={tr('{BACK_NAMES} 색', { BACK_NAMES: tr(BACK_NAMES[now.back ?? 'plate']) })} name="under" value={now.under} base="#0c0c18" />}
          {now.back === 'none' && <p className={s.tip}>{tr('바탕이 없으면 밝은 화면에서 흰 글자가 보이지 않을 수 있습니다.')}</p>}
          <Segmented label={tr('자리')} value={now.place ?? 'bottom'} options={named(PLACES)} onChange={(v) => edit(tr('자막 자리'), (q) => restyle(q, c, 'caption', { place: v === 'bottom' ? undefined : v }))} />
        </div>
      </Fold>
    </>
  )
}
export function TitleDetails({ c }: { c: Title }): ReactElement {
  const p = useProject()
  const now = c.style ?? sharedStyle(p, 'title')
  return (
    <Fold title={tr('글씨체와 색')}>
      <div className={s.stack}>
        <Letters c={c} kind="title" now={now} title />
        {c.kind === 'title' && <Hue c={c} kind="title" label={tr('판 색')} name="under" value={now.under} base="#262b44" />}
        <Scope c={c} />
      </div>
    </Fold>
  )
}
