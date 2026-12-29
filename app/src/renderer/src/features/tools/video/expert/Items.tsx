/** 글, 강조, 효과의 판 */
import { ClipboardPaste } from 'lucide-react'
import { type ReactElement, useMemo } from 'react'
import { IconButton } from '../../../../ui'
import { tip } from '../commands'
import { change, type NewClip, setFx } from '../project/edits'
import { EFFECTS, effectsFor, type FxKey } from '../project/effects'
import { fresh, type Fresh } from '../project/fresh'
import { clipOf, isLive, isMedia, longOf, mainClips, mainOf, type MediaClip, MOTIONS, type Project, SECOND, trackOf } from '../project/model'
import { insert, pasteLook, useHeld } from '../state/acts'
import { edit, select } from '../state/edit'
import { shown, useHead, useProject, useVideo } from '../state/store'
import s from './expert.module.css'
import { ofItem, ofLook, type Sample, useHere } from './sample'
import { SampleTile } from './Tile'
import { lang, tr, trLater } from '../../../../../../shared/i18n'
import { trRich } from '../../../../lib/rich'

/** 보기에 쓸 것. 실제로 넣을 때와 같은 자리와 크기다 */
const item = (kind: Fresh, more: object = {}): NewClip => ({ ...fresh(shown()!, kind, 0), ...more })
const size = (p: Project): string => `${p.w}x${p.h}`

export function WordPanel(): ReactElement {
  const p = useProject()
  const shots = useHere(true)
  const key = `${size(p)} ${lang()}`
  // biome-ignore lint/correctness/useExhaustiveDependencies: 화면의 크기나 언어, 글의 모양이 바뀔 때만 다시 만든다
  const tiles = useMemo<{ kind: Fresh; name: string; note?: string; sample: Sample }[]>(() => [
    { kind: 'title', name: tr('제목'), note: tr('왼쪽 아래'), sample: ofItem(item('title', { text: tr('제목') }), { crop: { x: 0, y: 0.42, w: 0.58 } }) },
    { kind: 'end', name: tr('큰 글'), note: tr('가운데'), sample: ofItem(item('end', { text: tr('큰 글') }), { crop: { x: 0.21, y: 0.21, w: 0.58 } }) },
    { kind: 'arrow', name: tr('화살표와 글'), sample: ofItem(item('arrow'), { crop: { x: 0.38, y: 0.3, w: 0.5 } }) },
    { kind: 'caption', name: tr('자막'), sample: ofItem(item('caption', { text: tr('자막') }), { crop: { x: 0.25, y: 0.5, w: 0.5 } }) }
  ], [key, p.styles])
  return (
    <>
      <div className={s.tiles}>
        {tiles.map((x) => <SampleTile key={x.kind} name={x.name} note={x.note} sample={x.sample} shots={shots} dim={!longOf(p)} onPick={() => insert(x.kind)} />)}
      </div>
      <Moves p={p} />
      <p className={s.tip}>{tr('누르면 재생 자리에 들어가고, 바로 고쳐 쓸 수 있습니다.')}</p>
    </>
  )
}
/** 고른 글이 나타나는 모습 */
function Moves({ p }: { p: Project }): ReactElement | null {
  const c = clipOf(p, useVideo((x) => x.sel))
  const shots = useHere(true)
  const text = c && (c.kind === 'title' || c.kind === 'end') ? c.text : null
  const kind = c?.kind
  const style = c && (c.kind === 'title' || c.kind === 'end') ? c.style : undefined
  // biome-ignore lint/correctness/useExhaustiveDependencies: 모두의 모양(styles)은 보기를 만들 때 프로젝트에서 읽는다
  const tiles = useMemo(() => (text === null ? [] : [undefined, ...MOTIONS].map((motion) => ({
    motion, sample: ofItem({ ...item(kind as 'title' | 'end'), text: text.split('\n')[0]!.slice(0, 12) || ' ', motion, ...(style && { style }) } as NewClip, {
      from: 0, to: 1.3 * SECOND, crop: kind === 'end' ? { x: 0.21, y: 0.21, w: 0.58 } : { x: 0, y: 0.42, w: 0.58 }
    })
  }))), [text, kind, style, p.styles])
  if (!c || text === null) return null
  const now = 'motion' in c ? c.motion : undefined
  return (
    <section className={s.part} aria-label={tr('나타나는 모습')}>
      <h4>{tr('나타나는 모습')}</h4>
      <div className={s.tiles}>
        {tiles.map((x) => (
          <SampleTile
            key={x.motion ?? 'side'} name={tr(MOVES[x.motion ?? 'side'])} pressed={now === x.motion} sample={x.sample} shots={shots}
            onPick={() => edit(tr('나타나는 모습'), (q) => change(q, c.id, { motion: x.motion }))}
          />
        ))}
      </div>
    </section>
  )
}
const MOVES = { side: trLater('들어오기'), fade: trLater('서서히'), rise: trLater('떠오르기'), pop: trLater('톡 튀어나오기'), type: trLater('한 글자씩') } as const

const MARKS = [['zoom', trLater('확대')], ['hide', trLater('가리기')], ['blur', trLater('흐림')], ['mosaic', trLater('모자이크')], ['spot', trLater('비추기')]] as const
export function MarkPanel(): ReactElement {
  const p = useProject()
  const shots = useHere()
  const key = `${size(p)} ${lang()}`
  // biome-ignore lint/correctness/useExhaustiveDependencies: 화면의 크기가 바뀔 때만 다시 만든다
  const tiles = useMemo(() => MARKS.map(([kind, name]) => ({ kind, name, sample: ofItem(item(kind)) })), [key])
  return (
    <>
      <div className={s.tiles}>{tiles.map((x) => <SampleTile key={x.kind} name={tr(x.name)} sample={x.sample} shots={shots} dim={!longOf(p)} onPick={() => insert(x.kind)} />)}</div>
      <p className={s.tip}>{tr('비밀번호나 이름은 흐림이나 모자이크 대신 가리기로 덮으세요. 흐리게 한 글자는 되살릴 수 있습니다.')}</p>
    </>
  )
}

/** 효과를 걸 조각: 고른 영상이나 그림, 없으면 재생 자리의 영상 */
export function useTarget(p: Project): MediaClip | undefined {
  const sel = clipOf(p, useVideo((x) => x.sel))
  const under = useHead((x) => mainClips(p).find((c) => isLive(c, x.t))?.id)
  return sel && isMedia(sel) && trackOf(p, sel.id)?.kind !== 'sound' ? sel : (clipOf(p, under ?? null) as MediaClip | undefined)
}
interface Preset {
  key: string
  name: string
  fx: FxKey
  value: number
}
const presets = (main: boolean): Preset[] => effectsFor(main).flatMap((k): Preset[] => (k === 'warm'
  ? [{ key: 'warm', name: tr('따뜻하게'), fx: k, value: EFFECTS.warm.start }, { key: 'cool', name: tr('차갑게'), fx: k, value: -EFFECTS.warm.start }]
  : [{ key: k, name: tr(EFFECTS[k].name), fx: k, value: EFFECTS[k].start }]))
/** 다른 조각에서 복사해 둔 색과 효과를 고른 조각에 입힌다 */
export function LookActs(): ReactElement {
  const p = useProject()
  const sel = clipOf(p, useVideo((x) => x.sel))
  const held = useHeld((x) => x.held)
  return <IconButton icon={ClipboardPaste} size="sm" {...tip('pasteLook')} disabled={!held || !sel || held.clip.id === sel.id} onClick={pasteLook} />
}
export function LookPanel(): ReactElement {
  const p = useProject()
  const c = useTarget(p)
  const shots = useHere()
  const main = !c || trackOf(p, c.id) === mainOf(p)
  const tiles = useMemo(() => presets(main).map((x) => ({ ...x, sample: main ? ofLook({ fx: { [x.fx]: x.value } }) : ofOver(x) })), [main])
  if (!c) return <p className={s.tip}>{tr('먼저 영상을 넣으세요. 고른 조각이나 재생 자리의 영상에 효과를 겁니다.')}</p>
  const name = p.sources.find((x) => x.id === c.source)?.name.replace(/\.[^.]+$/, '')
  const pick = ({ fx, value, name: what }: Preset): void => {
    const now = c.fx?.[fx] ?? 0
    const on = now !== 0 && now > 0 === value > 0
    edit(on ? tr('{what} 빼기', { what }) : what, (q) => setFx(q, c.id, { [fx]: on ? 0 : value }))
    // 세기는 오른쪽 판에서 고친다
    select(c.id)
  }
  return (
    <>
      <p className={s.whose}>{trRich('<s>‘{name}’</s>에 겁니다', { name: name ?? '', s: (x) => <span className="truncate">{x}</span> })}</p>
      <div className={s.tiles}>
        {tiles.map((x) => {
          const now = c.fx?.[x.fx] ?? 0
          return <SampleTile key={x.key} name={x.name} pressed={now !== 0 && now > 0 === x.value > 0} sample={x.sample} shots={shots} onPick={() => pick(x)} />
        })}
      </div>
      <p className={s.tip}>{tr('여럿을 함께 걸 수 있습니다. 세기는 오른쪽 판에서 고칩니다.')}</p>
    </>
  )
}
/** 위에 얹은 것에 거는 효과의 보기: 어두운 바탕에 얹은 모습 */
function ofOver({ fx, value }: Preset): Sample {
  const base = ofLook({ look: { light: -45, contrast: 0, color: -30 } })
  const { w, h } = base.p
  const over: MediaClip = {
    kind: 'media', id: 'over', source: 'now', at: 0, from: 0, long: 4 * SECOND, speed: 1, gain: 1, fadeIn: 0, fadeOut: 0, box: { x: w * 0.2, y: h * 0.2, w: w * 0.6, h: h * 0.6 }, fx: { [fx]: value }
  }
  return { ...base, p: { ...base.p, tracks: [{ id: 'over', kind: 'over', name: '', clips: [over] }, ...base.p.tracks] } }
}
