/** 가운데: 미리 보기와 재생 막대, 넣기 막대 */
import { Film, Gauge, Pause, Play, TriangleAlert, Unlink } from 'lucide-react'
import { type CSSProperties, type PointerEvent, type ReactElement, type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { SourceState } from '../../../../../../shared/tools/video'
import { play, spotOf, TIME } from '../../../../lib/motion'
import { Button, Gem, IconButton } from '../../../../ui'
import { BarNote, FloatBar } from '../../../../ui/tool'
import { Item } from '../../common/Dock'
import { useNarrow } from '../../common/narrow'
import { COMMANDS, INSERTS, keyOf, tip } from '../commands'
import { isLive, isMedia, longOf, usesOf } from '../project/model'
import { fine } from '../project/time'
import { accept, openFiles, relink } from '../state/desk'
import { select } from '../state/edit'
import { spotBefore, useMode } from '../state/mode'
import { hang, resize, toggle } from '../state/screen'
import { headAt, shown, useHead, useProject, useVideo } from '../state/store'
import { Begun } from './Begun'
import { boxOf } from './boxes'
import s from './card.module.css'
import { Hold } from './Hold'
import { tr } from '../../../../../../shared/i18n'

/** 오른쪽 판과 그 앞의 틈 (px) */
const SIDE = 264
/** 크기를 바꾸는 동안에는 늘여 보이고, 멈추면 다시 그린다 (ms) */
const REST = 80

export function Stage(): ReactElement {
  const p = useProject()
  const { n } = useVideo((x) => x.screen)
  const wideSide = useVideo((x) => x.sel !== null)
  const narrow = useNarrow()
  const expert = useMode((x) => x.expert)
  const room = useRef<HTMLDivElement>(null)
  const paper = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = room.current!
    const watch = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  const side = wideSide && !narrow && !expert ? SIDE : 0
  const k = Math.max(0, Math.min(size.h / p.h, (size.w - side) / p.w))
  const [w, h] = [Math.round(p.w * k), Math.round(p.h * k)]
  const free = (size.w - w) / 2
  const aside = Math.min(Math.max(0, side - free), free)
  const ready = w > 0 && h > 0
  // biome-ignore lint/correctness/useExhaustiveDependencies: 그래픽 카드를 잃었을 때(n)만 캔버스를 새로 만든다. 크기는 아래에서 따로 알린다
  useEffect(() => {
    if (!ready || !paper.current) return
    return hang(paper.current, w * devicePixelRatio, h * devicePixelRatio)
  }, [n, ready])
  useEffect(() => {
    const t = setTimeout(() => resize(w * devicePixelRatio, h * devicePixelRatio), REST)
    return () => clearTimeout(t)
  }, [w, h])
  useMoved(paper, `${expert} ${w} ${h}`)
  const blank = !longOf(p)
  return (
    <div className={s.stage} style={{ '--aside': `${aside}px` } as CSSProperties}>
      <Lost />
      <Begun />
      <div ref={room} className={s.room}>
        <div ref={paper} className={s.paper} data-paper data-move="paper" style={{ width: w, height: h }} onPointerDown={expert ? (e) => pickOver(e, k) : undefined}>
          {blank ? <Blank /> : <><Hold k={k} /><Fault /></>}
        </div>
      </div>
      <Transport />
      {!expert && <Inserts />}
    </div>
  )
}
/** 얹은 것을 미리 보기에서 눌러 고른다. 위에 있는 것부터 본다 */
function pickOver(e: PointerEvent<HTMLElement>, k: number): void {
  const p = shown()
  if (e.button || !p || (e.target as Element).closest('[data-hold], button')) return
  const r = e.currentTarget.getBoundingClientRect()
  const [x, y, t] = [(e.clientX - r.left) / k, (e.clientY - r.top) / k, headAt()]
  const hit = p.tracks.filter((l) => l.kind === 'over' && !l.off).flatMap((l) => l.clips.filter(isMedia)).find((c) => {
    const source = p.sources.find((q) => q.id === c.source)
    if (!source || !isLive(c, t)) return false
    const b = boxOf(c, source, p)
    return x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h
  })
  if (hit) select(hit.id)
}
/** 모드를 바꾸면 앞의 자리와 크기에서 이어서 움직인다. 캔버스를 다시 만들지 않아 틀고 있던 것도 그대로 이어진다 */
function useMoved(of: RefObject<HTMLElement | null>, sig: string): void {
  const last = useRef<Animation | null>(null)
  // biome-ignore lint/correctness/useExhaustiveDependencies: 모드나 크기(sig)가 바뀐 때만 본다
  useLayoutEffect(() => {
    const el = of.current
    const from = el && spotBefore(el.dataset['move']!)
    if (!el || !from?.width) return
    last.current?.cancel()
    const to = spotOf(el)
    if (!to.width) return
    const [x, y, k] = [from.left - to.left, from.top - to.top, from.width / to.width]
    if (Math.abs(x) + Math.abs(y) < 1 && Math.abs(k - 1) < 0.01) return
    last.current = play(el, [{ transform: `translate(${x}px, ${y}px) scale(${k})`, transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }], { time: TIME.long })
  }, [sig])
}
function Blank(): ReactElement {
  return (
    <div className={s.empty}>
      <Gem icon={Film} />
      <p>{tr('영상이나 그림을 여기로 끌어다 놓으세요')}</p>
      <Button variant="primary" onClick={() => void openFiles()}>{tr('파일 고르기')}</Button>
    </div>
  )
}
/** 이 장면을 보일 수 없는 까닭 */
function Fault(): ReactElement | null {
  const why = useVideo((x) => x.fault)
  return why === null ? null : <div className={s.fault} role="alert"><p>{why}</p></div>
}
/** 옮겨졌거나 바뀐 원본 */
function Lost(): ReactElement | null {
  const p = useProject()
  const sources = useVideo((x) => x.sources)
  const are = (state: SourceState): typeof p.sources => p.sources.filter((x) => sources.get(x.id)?.state === state && usesOf(p, x.id).length)
  const lost = are('lost')
  const [first] = lost
  if (!first) {
    const [changed] = are('changed')
    return changed ? <Changed id={changed.id} name={changed.name} /> : null
  }
  return (
    <FloatBar label={tr('옮겨진 원본')} place="top">
      <BarNote sub={tr('파일을 옮겼거나 이름을 바꿨으면 다시 골라 주세요. 자른 것과 넣은 것은 그대로입니다.')}>
        <span className={s.lost}><Unlink size={15} aria-hidden />{lost.length > 1 ? tr('‘{name}’ 말고 {n}개 더 찾지 못했습니다', { name: first.name, n: lost.length - 1 }) : tr('‘{name}’ 찾지 못했습니다', { name: first.name })}</span>
      </BarNote>
      <Button variant="primary" onClick={() => void relink(first.id)}>{tr('다시 잇기')}</Button>
    </FloatBar>
  )
}
const Changed = ({ id, name }: { id: string; name: string }): ReactElement => (
  <FloatBar label={tr('바뀐 원본')} place="top">
    <BarNote sub={tr('마지막으로 연 뒤에 파일이 바뀌었습니다. 자른 자리와 가린 자리가 어긋나지 않았는지 살펴보세요.')}>
      <span className={s.lost}><TriangleAlert size={15} aria-hidden />{tr('‘{name}’의 내용이 바뀌었습니다', { name })}</span>
    </BarNote>
    <span className={s.pick}>
      <Button onClick={() => void relink(id)}>{tr('처음 파일 고르기')}</Button>
      <Button variant="primary" onClick={() => void accept(id)}>{tr('이대로 쓰기')}</Button>
    </span>
  </FloatBar>
)
const Go = ({ id }: { id: 'first' | 'before' | 'after' | 'last' }): ReactElement => <IconButton icon={COMMANDS[id].icon} {...tip(id)} onClick={COMMANDS[id].run} />
function Transport(): ReactElement {
  const bar = useRef<HTMLDivElement>(null)
  const expert = useMode((x) => x.expert)
  useMoved(bar, String(expert))
  const playing = useVideo((x) => x.playing)
  const ease = useVideo((x) => x.ease)
  const lighting = useVideo((x) => (x.lighting === null ? null : Math.floor(x.lighting * 100)))
  const last = longOf(useProject())
  return (
    <div ref={bar} className={s.play} data-move="play" role="toolbar" aria-label={tr('재생')}>
      <Go id="first" />
      <Go id="before" />
      <button type="button" className={s.go} aria-label={playing ? tr('멈춤') : tr('재생')} title={`${playing ? tr('멈춤') : tr('재생')} (${keyOf('toggle')})`} disabled={!last} onClick={toggle}>
        {playing ? <Pause size={18} strokeWidth={1.5} /> : <Play size={18} strokeWidth={1.5} style={{ marginLeft: 2 }} />}
      </button>
      <Go id="after" />
      <Go id="last" />
      <Time last={last} />
      {lighting !== null && (
        <span className={s.ease} role="progressbar" aria-label={tr('미리 보기 준비')} aria-valuenow={lighting} title={tr('재생이 가볍도록 작은 파일을 만들어 둡니다. 그동안에도 고칠 수 있고, 만드는 영상은 원본으로 만듭니다.')}>
          <Gauge size={14} aria-hidden /><span>{tr('미리 보기 준비 {lighting}%', { lighting })}</span>
        </span>
      )}
      {ease > 0 && lighting === null && <span className={s.ease} title={tr('재생이 끊기지 않게 화질을 낮춰 보입니다. 만드는 영상은 그대로입니다.')}><Gauge size={14} aria-hidden /><span>{tr('가볍게 보는 중')}</span></span>}
    </div>
  )
}
function Time({ last }: { last: number }): ReactElement {
  const t = useHead((x) => x.t)
  return <span className={s.time} data-time><b>{fine(t)}</b> / {fine(last)}</span>
}
function Inserts(): ReactElement {
  const blank = !longOf(useProject())
  return (
    <div className={s.bar} role="toolbar" aria-label={tr('넣기')}>
      {INSERTS.map((id) => <Item key={id} icon={COMMANDS[id].icon} label={tr(COMMANDS[id].label)} hint={keyOf(id)} dim={blank} onPress={COMMANDS[id].run} />)}
    </div>
  )
}
