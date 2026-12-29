/** 시간 줄. 영상 위를 죽 끌면 들어낼 구간이 되고, 넣은 것과 자막은 끌어서 옮긴다 */
import { Plus, Scissors } from 'lucide-react'
import { type ReactElement, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Button, Flip } from '../../../../ui'
import { Slider, ToolBar, ToolButton, ToolDivider } from '../../../../ui/tool'
import { useNarrow } from '../../common/narrow'
import { longOf, type Project, SECOND } from '../project/model'
import { clock, seconds, spoken } from '../project/time'
import { type CommandId, COMMANDS, tip } from '../commands'
import { takeOut, zoomBy } from '../state/acts'
import { openFiles } from '../state/desk'
import { select } from '../state/edit'
import { useMode } from '../state/mode'
import { useHead, useProject, useVideo } from '../state/store'
import { ClipBox } from './ClipBox'
import { type Room, scrub, useGuide } from './drag'
import { expertLanes, GAP, type Lane, simpleLanes, unseen } from './lanes'
import { Joins, Names } from './Names'
import { Ruler } from './Ruler'
import s from './timeline.module.css'
import { tr } from '../../../../../../shared/i18n'

/** 시간 줄 양옆의 틈. 재생 자리의 마름모가 잘리지 않는다 (px) */
const PAD = 8
/** 전문가 모드에서 왼쪽에 붙는 줄 이름의 폭. timeline.module.css의 .names와 같다 (px) */
const NAMES = 114
const NAMES_NARROW = 54
/** 가장 크게 확대했을 때의 1초 (px) */
const MOST = 240
/** 보이는 데보다 이만큼 더 그려 둔다. 구를 때마다 다시 그리지 않는다 (px) */
const SPARE = 400

export function Timeline(): ReactElement {
  const p = useProject()
  const still = useVideo((x) => x.draft === null)
  const step = useVideo((x) => x.history?.now)
  const zoom = useVideo((x) => x.zoom)
  const expert = useMode((x) => x.expert)
  const narrow = useNarrow()
  const names = !expert ? 0 : narrow ? NAMES_NARROW : NAMES
  const [room0, setRoom] = useState(0)
  const wide = Math.max(0, room0 - names)
  const [left, setLeft] = useState(0)
  const roll = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const long = seconds(Math.max(longOf(p), SECOND))
  // 끄는 동안 전체 길이가 바뀌어도 눈금은 그대로 둔다. 손 아래의 조각이 달아나지 않는다
  const scale = useRef(0)
  if (still || !scale.current) scale.current = Math.max(wide / long, Math.min(MOST, (wide / long) * zoom))
  const pps = scale.current
  const width = Math.max(wide, Math.ceil(long * pps))
  useLayoutEffect(() => {
    const el = roll.current!
    const watch = new ResizeObserver(() => setRoom(Math.max(0, el.clientWidth - PAD * 2)))
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  const room = useCallback((): Room | null => (box.current && roll.current ? { box: box.current, roll: roll.current, pps: scale.current, names } : null), [names])
  const lanes = expert ? expertLanes(p) : simpleLanes(p)
  const kept = expert ? null : unseen(p)
  return (
    <section className={s.line} aria-label={tr('시간 줄')}>
      <Tools zoomed={zoom > 1} expert={expert} most={Math.max(1, MOST / Math.max(1e-6, wide / long))} />
      <div
        ref={roll} className={s.roll} onScroll={(e) => setLeft(e.currentTarget.scrollLeft)}
        onWheel={(e) => {
          if (!e.ctrlKey && !e.metaKey) return
          zoomBy(Math.exp(-e.deltaY / 200))
        }}
      >
        {wide > 0 && (
          <div className={expert ? s.grid : undefined}>
          {expert && <Names lanes={lanes} p={p} />}
          <div
            ref={box} className={s.box} style={{ width }}
            onPointerDown={(e) => {
              const r = room()
              if (e.button || !r || (e.target as Element).closest('button')) return
              if (!(e.target as Element).closest('canvas')) select(null)
              scrub(e.nativeEvent, r)
            }}
          >
            <Ruler pps={pps} left={left} wide={wide} at={names + PAD} />
            <Flip of={box} sig={step} />
            {lanes.map((l) => <Row key={l.id} lane={l} p={p} pps={pps} from={left - SPARE} to={left + wide + SPARE} room={room} expert={expert} />)}
            <Band pps={pps} />
            <Guide pps={pps} />
            <Head pps={pps} roll={roll} wide={wide} />
          </div>
          </div>
        )}
      </div>
      {kept && <p className={s.kept}>{tr('전문가 모드에서 넣은 {kept}도 그대로 나옵니다.', { kept })}</p>}
    </section>
  )
}
/** 표의 일을 하는 단추 */
const does = (id: CommandId & ('cut' | 'head' | 'tail' | 'erase' | 'snap' | 'larger' | 'smaller' | 'whole')) =>
  ({ ...tip(id), icon: COMMANDS[id].icon, side: 'top', onClick: () => void COMMANDS[id].run() }) as const
function Tools({ zoomed, expert, most }: { zoomed: boolean; expert: boolean; most: number }): ReactElement {
  const some = useVideo((x) => x.sel !== null || x.band !== null)
  const snap = useVideo((x) => x.snap)
  const zoom = useVideo((x) => x.zoom)
  return (
    <div className={s.tools}>
      <ToolBar label={tr('자르기@@영상')}>
        <ToolButton {...does('cut')} />
        <ToolButton {...does('head')} />
        <ToolButton {...does('tail')} />
        <ToolButton {...does('erase')} disabled={!some} />
        <ToolDivider />
        <ToolButton icon={Plus} label={tr('영상 이어 붙이기')} text="beside" onClick={() => void openFiles('end')} />
      </ToolBar>
      <span className={s.note}>{expert ? tr('영상을 끌면 차례가 바뀌고, Shift를 누른 채 끌면 구간을 들어낼 수 있습니다') : tr('영상 위를 죽 끌면 그 구간을 들어낼 수 있습니다')}</span>
      <ToolBar label={tr('시간 줄 보기')} className={s.right}>
        {expert && (
          <>
            <ToolButton {...does('snap')} tone="soft" pressed={snap} />
            <ToolDivider />
            <ToolButton {...does('smaller')} disabled={!zoomed} />
            <Slider
              className={s.scale} label={tr('시간 줄 확대')} min={0} max={100} value={Math.round((Math.log(Math.min(zoom, most)) / Math.log(Math.max(1.01, most))) * 100)}
              text={(v) => `${v}%`} disabled={most <= 1} onChange={(v) => useVideo.setState({ zoom: Math.max(1, most ** (v / 100)) })}
            />
          </>
        )}
        <ToolButton {...does('larger')} />
        <ToolButton {...does('whole')} disabled={!zoomed} />
      </ToolBar>
    </div>
  )
}
function Row({ lane, p, pps, from, to, room, expert }: { lane: Lane; p: Project; pps: number; from: number; to: number; room: () => Room | null; expert: boolean }): ReactElement {
  const sel = useVideo((x) => x.sel)
  const sources = useVideo((x) => x.sources)
  return (
    // biome-ignore lint/a11y/useSemanticElements: 폼의 묶음이 아니라 시간 줄의 한 줄이다
    <div className={s.lane} role="group" aria-label={lane.name} data-kind={lane.kind} data-track={expert ? lane.id : undefined} data-off={lane.off || undefined} style={{ height: lane.rows * (lane.tall + GAP) - GAP }}>
      {!lane.clips.length && lane.hint && <span className={s.hint}>{lane.hint}</span>}
      {lane.clips.filter(({ clip: c }) => (c.at / SECOND) * pps < to && ((c.at + c.long) / SECOND) * pps > from).map(({ clip: c, row }) => {
        const source = c.kind === 'media' ? p.sources.find((x) => x.id === c.source) : undefined
        return (
          <ClipBox
            key={c.id} clip={c} source={source} lane={lane.kind} row={row} tall={lane.tall} pps={pps} from={from} to={to} on={c.id === sel}
            lost={source !== undefined && sources.get(source.id)?.state === 'lost'} room={room} loose={expert && lane.kind === 'main'}
          />
        )
      })}
      {expert && lane.kind === 'main' && <Joins p={p} pps={pps} from={from} to={to} />}
    </div>
  )
}
function Band({ pps }: { pps: number }): ReactElement | null {
  const band = useVideo((x) => x.band)
  if (!band) return null
  const [a, b] = [seconds(band.a) * pps, seconds(band.b) * pps]
  return (
    <div className={s.band} style={{ left: a, width: b - a }}>
      <Button variant="danger" icon={Scissors} onClick={takeOut}>{tr('{spoken} 들어내기', { spoken: spoken(band.b - band.a) })}</Button>
    </div>
  )
}
function Guide({ pps }: { pps: number }): ReactElement | null {
  const t = useGuide((x) => x.t)
  return t === null ? null : <div className={s.guide} style={{ left: seconds(t) * pps }} />
}
/** 재생 자리. 재생하는 동안 이것만 움직인다 */
function Head({ pps, roll, wide }: { pps: number; roll: React.RefObject<HTMLDivElement | null>; wide: number }): ReactElement {
  const el = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const put = (t: number, follow: boolean): void => {
      const x = seconds(t) * pps
      if (el.current) el.current.style.translate = `${x}px 0`
      const r = roll.current
      // 넓게 보고 있으면 재생 자리를 따라 넘긴다
      if (follow && r && (x < r.scrollLeft || x > r.scrollLeft + wide - 24)) r.scrollLeft = x - wide * 0.1
    }
    put(useHead.getState().t, false)
    return useHead.subscribe(({ t }) => put(t, useVideo.getState().playing))
  }, [pps, roll, wide])
  return <div ref={el} className={s.head} aria-hidden><i /></div>
}
/** 화면 낭독기가 읽는 재생 자리 */
export const headText = (t: number, long: number): string => `${clock(t)} / ${clock(long)}`
