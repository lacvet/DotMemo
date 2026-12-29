/** 영상 보기. 크롬의 재생 막대는 운영체제 모양이고 표시한 곳을 보일 수 없어 쓰지 않는다 */
import { Pause, Play, Volume2, VolumeX } from 'lucide-react'
import { type CSSProperties, type KeyboardEvent, type ReactElement, type Ref, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { toastError } from '../../../lib/toast'
import { IconButton } from '../../../ui'
import { clock, seekTo, spoken } from './geometry'
import s from './player.module.css'
import { tr } from '../../../../../shared/i18n'

export interface PlayerHandle { toggle(): void }

/** src가 바뀌어도 보던 자리를 이어 본다. 다른 영상으로 바꿀 때는 key를 바꾼다 */
export function Player({ src, label, long, marks = [], bar, onPlay, ref }: {
  src: string; label: string
  /** 적힌 길이(초). 마무리하는 중에는 영상이 제 길이를 모른다 */
  long?: number | undefined
  marks?: readonly number[] | undefined
  /** 아래에 재생 막대를 둔다. 없으면 가운데의 단추만 보인다 */
  bar: boolean
  onPlay?: () => void
  ref?: Ref<PlayerHandle>
}): ReactElement {
  const video = useRef<HTMLVideoElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const seen = useRef({ at: 0, on: false })
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(false)
  const [now, setNow] = useState(0)
  const [own, setOwn] = useState(0)
  const [ratio, setRatio] = useState(16 / 9)
  const total = long ?? own

  const toggle = (): void => {
    const v = video.current
    if (!v) return
    if (!v.paused) {
      v.pause()
      return
    }
    onPlay?.()
    void v.play().catch(toastError)
  }
  useImperativeHandle(ref, () => ({ toggle }))
  const go = (to: number): void => {
    const v = video.current
    if (!v) return
    v.currentTime = Math.max(0, Math.min(to, total))
    setNow(v.currentTime)
  }
  // 보는 동안만 장면마다 손잡이를 옮긴다. 화면을 다시 그리지 않고 자리만 고친다
  useEffect(() => {
    if (!playing || !bar) return
    let id = 0
    const step = (): void => {
      track.current?.style.setProperty('--at', String(total ? (video.current?.currentTime ?? 0) / total : 0))
      id = requestAnimationFrame(step)
    }
    step()
    return () => cancelAnimationFrame(id)
  }, [playing, bar, total])
  const keys = (e: KeyboardEvent): void => {
    const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]
    if (by) go(now + by * (e.shiftKey ? 5 : 1))
    else if (e.key === 'Home') go(0)
    else if (e.key === 'End') go(total)
    else if (e.key === ' ') toggle()
    else return
    e.preventDefault()
  }
  const seek = (x: number): void => {
    const r = track.current!.getBoundingClientRect()
    go(seekTo(x - r.left, r.width, total, marks))
  }
  return (
    <div className={s.player} data-bar={bar || undefined} data-playing={playing || undefined}>
      <div className={s.screen} style={{ aspectRatio: Math.max(0.75, Math.min(ratio, 2.2)) }}>
        <video
          ref={video} src={src} preload="metadata" aria-label={label} muted={muted} onClick={toggle}
          onPlay={() => { seen.current.on = true; setPlaying(true) }}
          onPause={(e) => { setPlaying(false); if (e.currentTarget.readyState) seen.current.on = false }}
          onTimeUpdate={(e) => {
            const { currentTime } = e.currentTarget
            if (currentTime) seen.current.at = currentTime
            setNow(currentTime)
          }}
          onLoadedMetadata={(e) => {
            const v = e.currentTarget
            if (v.videoWidth) setRatio(v.videoWidth / v.videoHeight)
            if (Number.isFinite(v.duration)) setOwn(v.duration)
            if (!seen.current.at) return
            v.currentTime = seen.current.at
            if (seen.current.on) void v.play().catch(() => {})
          }}
        />
        {!playing && <button type="button" aria-label={tr('재생')} onClick={toggle}><Play size={20} fill="currentColor" aria-hidden /></button>}
        {!bar && total > 0 && <span className={s.long} aria-hidden="true">{clock(total)}</span>}
      </div>
      {bar && (
        <div className={s.bar}>
          <IconButton icon={playing ? Pause : Play} size="sm" label={playing ? tr('멈추기') : tr('이어 보기')} onClick={toggle} />
          <div
            ref={track} className={s.track} role="slider" tabIndex={0} aria-label={tr('보는 자리')}
            style={{ '--at': total ? now / total : 0 } as CSSProperties}
            aria-valuemin={0} aria-valuemax={Math.round(total)} aria-valuenow={Math.round(now)} aria-valuetext={spoken(now)} onKeyDown={keys}
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); seek(e.clientX) }}
            onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) seek(e.clientX) }}
          >
            <i />
            {total > 0 && marks.map((m) => <b key={m} title={tr('표시 {clock}', { clock: clock(m) })} style={{ left: `${(m / total) * 100}%` }} />)}
            <span />
          </div>
          <span className={s.time}>{clock(now)} / {clock(total)}</span>
          <IconButton icon={muted ? VolumeX : Volume2} size="sm" label={muted ? tr('소리 켜기') : tr('소리 끄기')} onClick={() => setMuted(!muted)} />
        </div>
      )}
    </div>
  )
}
