/** 다시 듣는 띠: 듣기, 물결, 빠르기, 녹음 메뉴 */
import { sentences, tr } from '../../../../../shared/i18n'
import { Download, Ellipsis, Flag, FlagOff, Mic, Pause, Play, Trash2, VolumeOff } from 'lucide-react'
import { type KeyboardEvent, type PointerEvent, type ReactElement, type ReactNode, type RefObject, useEffect, useRef, useState } from 'react'
import { type OwnVoiceMark, type Voice, voiceClock, voiceLong } from '../../../../../shared/tools/voice'
import { fileSize } from '../../../lib/format'
import { Menu, type MenuItem } from '../../../ui'
import type { Listener } from './listener'
import { flagNear, keyOf, nearAt, SPEEDS, whenOf } from './model'
import s from './deck.module.css'
import k from './transcript/key.module.css'
import type { Spot } from './transcript/Transcript'
import { drawAll } from './wave'

/** 듣는 동안 시각과 듣는 줄을 살피는 간격 */
const TICK = 100
const TIP = 22

export interface ListenProps {
  ear: Listener
  voice: Voice
  /** 이 기록의 들을 수 있는 녹음. 이른 것부터 */
  voices: readonly Voice[]
  marks: readonly OwnVoiceMark[]
  readOnly: boolean
  /** 줄의 글. 본문에 없으면 null */
  textOf(key: string): string | null
  /** 듣는 자리가 달라졌다 */
  heard(): void
  /** 줄이 달라졌을 때 물결을 다시 그린다 */
  redraw: RefObject<(() => void) | null>
  choose(id: string): void
  play(): void
  record(): void
  save(): void
  toss(what?: 'sound' | 'both' | 'text'): void
  /** 받아쓰기 단추. 없으면 null */
  speech: ReactNode
  /** 판에서 찾은 자리 */
  spots: readonly Spot[] | null
  flag(at: number): void
  unflag(at: number): void
}
export function Listen(p: ListenProps): ReactElement {
  const { ear, voice, voices, marks } = p
  const time = useRef<HTMLElement>(null)
  const track = useRef<HTMLSpanElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [tip, setTip] = useState<{ x: number; at: number } | null>(null)
  const mine = marks.filter((m) => m.voice === voice.id)
  const lines = mine.filter((m) => m.kind === 'line')
  const flags = mine.flatMap((m) => (m.kind === 'flag' ? [m.at] : []))
  const { playing } = ear
  const lost = voice.url === null
  /** 파일이 아직 오지 않았으면 길이를 모른다 */
  const long = ear.long || voice.duration

  const draw = (): void => {
    const { now, long } = ear
    const text = voiceClock(now)
    if (time.current && time.current.textContent !== text) time.current.textContent = text
    // 듣는 동안 한 초에 열 번 온다. 달라졌을 때만 적는다
    const el = track.current
    const said = voiceLong(now)
    if (el && el.getAttribute('aria-valuetext') !== said) {
      el.setAttribute('aria-valuenow', String(Math.round(now / 1000)))
      el.setAttribute('aria-valuetext', said)
    }
    if (canvas.current) drawAll(canvas.current, { levels: voice.levels, now, long, lines: lines.map((m) => ({ at: m.at, gone: p.textOf(keyOf(m)) === null })), flags, spots: p.spots })
  }
  const latest = useRef(draw)
  latest.current = draw
  useEffect(() => { latest.current() })
  /** 소리 없이 글만 있다. 물결과 듣기 단추가 없다 */
  const silent = lost && voice.transcript !== null
  useEffect(() => {
    p.redraw.current = () => latest.current()
    if (silent) return
    const sizes = new ResizeObserver(() => latest.current())
    sizes.observe(track.current!)
    const theme = new MutationObserver(() => latest.current())
    theme.observe(document.documentElement, { attributeFilter: ['data-theme'] })
    return () => {
      p.redraw.current = null
      sizes.disconnect()
      theme.disconnect()
    }
  }, [p.redraw, silent])
  const { heard } = p
  useEffect(() => {
    if (!playing) return
    const t = setInterval(() => {
      latest.current()
      heard()
    }, TICK)
    return () => clearInterval(t)
  }, [playing, heard])

  const go = (ms: number): void => {
    ear.seek(ms)
    heard()
  }
  const spot = (e: PointerEvent): number => {
    const r = track.current!.getBoundingClientRect()
    return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * ear.long
  }
  const keys = (e: KeyboardEvent): void => {
    const by = { ArrowLeft: -5000, ArrowDown: -5000, ArrowRight: 5000, ArrowUp: 5000, PageUp: 60_000, PageDown: -60_000 }[e.key]
    if (by) go(ear.now + by)
    else if (e.key === 'Home') go(0)
    else if (e.key === 'End') go(ear.long)
    else if (e.key === ' ') p.play()
    else return
    e.preventDefault()
  }
  const near = tip && nearAt(lines, tip.at)
  const text = near && (p.textOf(keyOf(near)) ?? tr('지운 줄'))
  const switcher: MenuItem[] = voices.length > 1 ? [{ heading: tr('녹음 {n}개', { n: voices.length }) }, ...voices.map((v): MenuItem => ({
    label: whenOf(v.startedAt), ...(v.duration > 0 && { note: voiceLong(v.duration) }), checked: v.id === voice.id, toggle: 'radio', onSelect: () => p.choose(v.id)
  })), { separator: true }] : []
  const record: MenuItem = { label: tr('이 기록에 새로 녹음'), icon: Mic, disabled: p.readOnly, onSelect: p.record }
  const note = (): MenuItem => ({ heading: [sentences(tr('적은 글은 그대로 남습니다.'), long > 0 && voiceLong(long)), !lost && `· ${fileSize(voice.bytes)}`].filter(Boolean).join(' ') })
  const remove = (): MenuItem[] => voice.transcript === null
    ? [{ label: tr('녹음 지우기'), icon: Trash2, danger: true, disabled: lost, onSelect: () => p.toss() }]
    : [{ label: tr('소리만 지우기…'), icon: VolumeOff, disabled: lost, onSelect: () => p.toss('sound') }, { label: tr('소리와 글 지우기'), icon: Trash2, danger: true, onSelect: () => p.toss('both') }]
  const more = (): MenuItem[] => {
    if (silent) return [...switcher, record, { separator: true }, { label: tr('받아쓴 글만 지우기'), icon: Trash2, danger: true, onSelect: () => p.toss('text') }]
    const at = flagNear(flags, ear.now)
    return [
      ...switcher,
      at === null
        ? { label: tr('이 자리에 표시'), icon: Flag, disabled: lost, onSelect: () => p.flag(ear.now) }
        : { label: tr('이 자리의 표시 지우기'), icon: FlagOff, note: voiceClock(at), onSelect: () => p.unflag(at) },
      { separator: true },
      record,
      { label: tr('파일로 저장…'), icon: Download, disabled: lost, onSelect: p.save },
      { separator: true },
      ...remove(),
      note()
    ]
  }
  const menu = <Menu align="end" trigger={<button type="button" className={s.btn} aria-label={tr('녹음 메뉴')}><Ellipsis size={16} /></button>} items={more} />
  if (silent)
    return (
      <section className={s.strip} aria-label={tr('회의 녹음 듣기')}>
        <span className={k.mute}><VolumeOff size={17} /></span>
        <div className={k.about}><b>{tr('소리 없이 글만 있습니다')}</b><small>{[whenOf(voice.startedAt), long > 0 && voiceClock(long)].filter(Boolean).join(' · ')}</small></div>
        <div className={s.tools}>{p.speech}{menu}</div>
      </section>
    )
  return (
    <section className={s.strip} aria-label={tr('회의 녹음 듣기')}>
      <button type="button" className={s.play} disabled={lost} aria-label={playing ? tr('멈추기') : tr('듣기')} onClick={p.play}>{playing ? <Pause size={17} /> : <Play size={17} />}</button>
      <div className={s.time}><b ref={time} />{long > 0 && <i style={{ fontStyle: 'normal' }}> / {voiceClock(long)}</i>}</div>
      <span
        ref={track} className={s.wave} role="slider" tabIndex={lost ? -1 : 0} aria-label={tr('듣는 자리')} aria-valuemin={0} aria-valuemax={Math.round(voice.duration / 1000)} aria-valuenow={0}
        aria-disabled={lost || undefined} onKeyDown={lost ? undefined : keys}
        onPointerDown={(e) => {
          if (lost || e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          go(spot(e))
        }}
        onPointerMove={(e) => {
          const at = spot(e)
          if (e.currentTarget.hasPointerCapture(e.pointerId)) go(at)
          setTip({ x: Math.max(60, Math.min(e.currentTarget.offsetWidth - 60, (at / (ear.long || 1)) * e.currentTarget.offsetWidth)), at })
        }}
        onPointerLeave={() => setTip(null)}
      >
        <canvas ref={canvas} />
        {tip && <span className={s.tip} style={{ left: tip.x }} aria-hidden="true">{voiceClock(tip.at)}{text && <span> {text.length > TIP ? `${text.slice(0, TIP)}…` : text}</span>}</span>}
      </span>
      <div className={s.tools}>
        <button type="button" className={s.btn} data-skip disabled={lost} aria-label={tr('10초 앞으로 되돌리기')} onClick={() => go(ear.now - 10_000)}>{tr('−10초')}</button>
        <button type="button" className={s.btn} data-skip disabled={lost} aria-label={tr('10초 뒤로')} onClick={() => go(ear.now + 10_000)}>{tr('+10초')}</button>
        <Menu
          align="end" trigger={<button type="button" className={s.btn} aria-label={tr('빠르기 {n}배', { n: ear.speed })}><b>{tr('{n}배', { n: ear.speed })}</b></button>}
          items={() => SPEEDS.map((x) => ({ label: tr('{n}배', { n: x }), checked: x === ear.speed, toggle: 'radio', onSelect: () => ear.set(x) }))}
        />
        {p.speech}
        {menu}
      </div>
    </section>
  )
}
