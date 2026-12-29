/** 앞뒤 자르기. 다시 인코드하지 않아 시작은 1초마다 있는 자리에 맞춘다 */
import { Play } from 'lucide-react'
import { type ReactElement, useEffect, useRef, useState } from 'react'
import { toastError } from '../../../lib/toast'
import { Button } from '../../../ui'
import { useKeys } from '../common/Dock'
import { fine, spoken, tallest } from './geometry'
import s from './record.module.css'
import type { Session, Take } from './session'
import { drawStrip } from './strip'
import { tr } from '../../../../../shared/i18n'

/** 남기는 가장 짧은 길이(초) */
const LEAST = 1
type End = 'start' | 'end'
const clamp = (n: number, low: number, high: number): number => Math.max(low, Math.min(n, high))

export function Trimmer({ take, session, onDone, onCancel }: { take: Take; session: Session; onDone: (t: Take) => void; onCancel: () => void }): ReactElement {
  const long = take.duration
  const [at, setAt] = useState({ start: 0, end: long })
  const [progress, setProgress] = useState<number | null>(null)
  const video = useRef<HTMLVideoElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const media = useRef<Awaited<ReturnType<Session['scan']>> | null>(null)
  const until = useRef<number | null>(null)
  const strip = useRef<HTMLCanvasElement>(null)
  /** 장면을 그리는 일. 자르기 시작하면 멈추고 파일을 놓는다 */
  const drawing = useRef<AbortController | null>(null)
  useEffect(() => {
    const stop = new AbortController()
    drawing.current = stop
    // 그리지 못해도 자를 수 있다
    drawStrip(strip.current!, take.clip.url, stop.signal).catch(() => {})
    return () => stop.abort()
  }, [take])
  useEffect(() => { track.current?.querySelector<HTMLElement>('[data-end="start"]')?.focus() }, [])
  useEffect(() => {
    let gone = false
    session.scan(take.clip).then((m) => {
      if (gone) m.close()
      else media.current = m
    }, toastError)
    return () => {
      gone = true
      media.current?.close()
      media.current = null
    }
  }, [session, take])

  const show = (t: number): void => {
    const v = video.current
    if (!v) return
    v.pause()
    v.currentTime = t
  }
  const move = (which: End, to: number): void => {
    if (which === 'end') {
      const end = clamp(to, at.start + LEAST, long)
      setAt({ ...at, end })
      show(end)
      return
    }
    // 바로 시작할 수 있는 장면으로 맞춘다
    from(media.current?.startAt(clamp(to, 0, Math.max(0, at.end - LEAST))))
  }
  const from = (found: Promise<number | null> | undefined): void => void found?.then((start) => {
    if (start === null || start > at.end - LEAST) return
    setAt((x) => ({ ...x, start }))
    show(start)
  }, toastError)
  /** 글쇠로 한 번에 한 장면씩 옮긴다. 1초씩 더하면 장면이 1초보다 조금 뒤에 있을 때 제자리로 돌아온다 */
  const step = (which: End, by: number, wide: boolean): void => {
    if (which === 'end') move(which, at.end + by * (wide ? 1 : 0.5))
    else from(by > 0 ? media.current?.startAfter(at.start) : media.current?.startAt(Math.max(0, at.start - 0.01)))
  }
  const timeAt = (x: number): number => {
    const r = track.current!.getBoundingClientRect()
    return ((x - r.left) / r.width) * long
  }
  const play = (): void => {
    const v = video.current!
    if (!v.paused) {
      v.pause()
      return
    }
    if (v.currentTime < at.start || v.currentTime >= at.end - 0.1) v.currentTime = at.start
    until.current = at.end
    void v.play().catch(toastError)
  }
  const save = async (): Promise<void> => {
    if (progress !== null) return
    drawing.current?.abort()
    media.current?.close()
    media.current = null
    video.current?.pause()
    setProgress(0)
    try {
      onDone(await session.trim(take.clip, at.start, at.end, setProgress))
    } catch (e) {
      setProgress(null)
      toastError(e)
    }
  }
  useKeys({ Escape: () => { if (progress === null) onCancel() }, Space: play })
  const same = at.start === 0 && at.end >= long - 0.05

  const handle = (which: End): ReactElement => {
    const now = at[which]
    return (
      <div
        className={s.handle} data-end={which} role="slider" tabIndex={0} aria-label={which === 'start' ? tr('시작') : tr('끝')}
        aria-valuemin={0} aria-valuemax={Math.round(long)}
        aria-valuenow={Math.round(now)} aria-valuetext={spoken(now)} style={{ left: `${(now / long) * 100}%` }}
        onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) move(which, timeAt(e.clientX)) }}
        onKeyDown={(e) => {
          const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]
          if (by) step(which, by, e.shiftKey)
          else if (e.key === 'Home') move(which, 0)
          else if (e.key === 'End') move(which, long)
          else return
          e.preventDefault()
        }}
      />
    )
  }
  return (
    <div className={s.trim}>
      {/* biome-ignore lint/a11y/useMediaCaption: 방금 찍은 화면이라 자막이 없다 */}
      <video
        ref={video} src={take.clip.url} preload="auto" aria-label={tr('다듬을 영상')} onClick={play}
        style={{ aspectRatio: Math.max(1.4, take.width / take.height), maxHeight: tallest(screen.availHeight) }}
        onTimeUpdate={(e) => { if (until.current !== null && e.currentTarget.currentTime >= until.current) { e.currentTarget.pause(); until.current = null } }}
      />
      <div ref={track} className={s.track}>
        <canvas ref={strip} />
        <i style={{ left: 0, width: `${(at.start / long) * 100}%` }} />
        <i style={{ right: 0, width: `${100 - (at.end / long) * 100}%` }} />
        <span style={{ left: `${(at.start / long) * 100}%`, right: `${100 - (at.end / long) * 100}%` }} />
        {handle('start')}
        {handle('end')}
      </div>
      <p className={s.dim} role="status">
        {progress === null
          ? tr('{fine}부터 {fine2}까지 · 길이 {fine3}', { fine: fine(at.start), fine2: fine(at.end), fine3: fine(at.end - at.start) })
          : tr('자르는 중 {n}%', { n: Math.round(progress * 100) })}
      </p>
      <div className={s.row}>
        <Button variant="primary" disabled={same || progress !== null} onClick={() => void save()}>{tr('잘라서 새로 저장')}</Button>
        <Button icon={Play} disabled={progress !== null} onClick={play}>{tr('재생')}</Button>
        <Button variant="ghost" disabled={progress !== null} onClick={onCancel}>{tr('취소')}</Button>
        <span className={s.dim}>{tr('원래 영상은 그대로 둡니다.')}</span>
      </div>
    </div>
  )
}
