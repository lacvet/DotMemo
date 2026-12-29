/** 전환의 판. 이음매 하나를 골라 넣고, 길이를 바꾸고, 모든 이음매에 함께 넣는다 */
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { type ReactElement, useMemo } from 'react'
import { Button, IconButton } from '../../../../ui'
import { SliderRow } from '../../../../ui/tool'
import { keyOf } from '../commands'
import { TURNS } from '../engine/draw/turns'
import { setEnter, setEnters } from '../project/edits'
import { endOf, mainClips, type MediaClip, type Project, SECOND, TURN_KINDS, type TurnKind } from '../project/model'
import { clock, FRAME, seconds, ticks } from '../project/time'
import { addTurn } from '../state/acts'
import { draft, edit, settle } from '../state/edit'
import { joinOf, useMode } from '../state/mode'
import { seek } from '../state/screen'
import { useHead, useProject, useVideo } from '../state/store'
import s from './expert.module.css'
import { ofTurn, useShots } from './sample'
import { SampleTile } from './Tile'
import { tr } from '../../../../../../shared/i18n'

const MOST = 2
const nameOf = (p: Project, c: MediaClip): string => p.sources.find((x) => x.id === c.source)?.name.replace(/\.[^.]+$/, '') ?? ''
const samples = Object.fromEntries(TURN_KINDS.map((k) => [k, null])) as Record<TurnKind, ReturnType<typeof ofTurn> | null>

export function TurnPanel(): ReactElement {
  const p = useProject()
  const chosen = useMode((x) => x.join)
  // 고르지 않았으면 재생 자리에서 가장 가까운 이음매다. 틀고 있는 동안에도 따라간다
  const id = useHead((x) => joinOf(p, chosen, x.t))
  const all = mainClips(p)
  const i = all.findIndex((c) => c.id === id)
  if (i < 1) return <p className={s.tip}>{tr('전환은 이어 붙인 자리에 넣습니다. 영상을 하나 더 이어 붙이거나, 재생 자리에서 나누세요({keyOf}).', { keyOf: keyOf('cut') })}</p>
  return <Join key={id} p={p} all={all} i={i} />
}
function Join({ p, all, i }: { p: Project; all: readonly MediaClip[]; i: number }): ReactElement {
  const [before, c] = [all[i - 1]!, all[i]!]
  const gpu = useVideo((x) => x.screen.painter !== '2d')
  const enter = c.enter
  const size = `${p.w}x${p.h}`
  const shots = useShots({ a: endOf(before) - FRAME, b: Math.min(c.at + Math.max(enter?.long ?? 0, SECOND), endOf(c) - FRAME) })
  // biome-ignore lint/correctness/useExhaustiveDependencies: 화면의 크기가 바뀔 때만 다시 만든다
  const tiles = useMemo(() => TURN_KINDS.map((k) => ({ kind: k, sample: (samples[k] = ofTurn(k)) })), [size])
  const most = Math.min(MOST, Math.floor(seconds(c.long) * 10) / 10)
  const go = (to: number): void => {
    const next = all[to]
    if (!next) return
    useMode.setState({ join: next.id })
    seek(next.at)
  }
  const pick = (kind: TurnKind): void => {
    useMode.setState({ join: c.id })
    addTurn(kind)
  }
  const long = (v: number) => (q: Project): Project => (enter ? setEnter(q, c.id, { ...enter, long: ticks(v) }) : q)
  const others = all.slice(1).filter((x) => x.enter).length
  const same = enter && all.slice(1).every((x) => x.enter?.kind === enter.kind && x.enter.long === Math.min(enter.long, x.long))
  return (
    <>
      <div className={s.join}>
        <IconButton icon={ChevronLeft} size="sm" label={tr('앞 이음매')} disabled={i < 2} onClick={() => go(i - 1)} />
        <p><b>{clock(c.at)}</b><span className="truncate" title={`${nameOf(p, before)} → ${nameOf(p, c)}`}>{nameOf(p, before)} → {nameOf(p, c)}</span></p>
        <IconButton icon={ChevronRight} size="sm" label={tr('뒤 이음매')} disabled={i === all.length - 1} onClick={() => go(i + 1)} />
      </div>
      <div className={s.tiles}>
        {tiles.map((x) => (
          <SampleTile
            key={x.kind} name={tr(TURNS[x.kind].name)} pressed={enter?.kind === x.kind} sample={x.sample} shots={shots}
            title={!gpu && TURNS[x.kind].instead ? tr('이 컴퓨터에는 그래픽 카드가 없어 ‘{name}’로 나옵니다', { name: tr(TURNS[TURNS[x.kind].instead!].name) }) : undefined} onPick={() => pick(x.kind)}
          />
        ))}
      </div>
      {enter && (
        <section className={s.part}>
          <SliderRow
            label={tr('길이')} value={Math.round(seconds(enter.long) * 10) / 10} min={0.1} max={Math.max(0.2, most)} step={0.1} unit={tr('초')}
            onChange={(v) => draft(long(v))} onDone={(v) => { draft(long(v)); settle(tr('전환 길이')) }}
          />
          <div className={s.does}>
            {all.length > 2 && <Button size="sm" disabled={same} onClick={() => edit(tr('모든 이음매에 전환'), (q) => setEnters(q, enter))}>{tr('모든 이음매에')}</Button>}
            <Button size="sm" variant="ghost" icon={X} onClick={() => edit(tr('전환 빼기'), (q) => setEnter(q, c.id, null))}>{tr('전환 빼기')}</Button>
          </div>
        </section>
      )}
      {!enter && others > 0 && <Button size="sm" variant="ghost" icon={X} onClick={() => edit(tr('전환 모두 빼기'), (q) => setEnters(q, null))}>{tr('넣은 전환 {others}개 모두 빼기', { others })}</Button>}
      <p className={s.tip}>{tr('전환하는 동안 앞 장면은 마지막 모습으로 멈춰 있습니다. 가린 것은 전환 중에도 가려집니다.')}</p>
    </>
  )
}
