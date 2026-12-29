/** 조각 안의 장면 띠와 파형. 보이는 데만 그린다 */
import { type ReactElement, useEffect, useRef } from 'react'
import { WAVE_RATE } from '../engine/looks'
import type { MediaClip, Source } from '../project/model'
import { longest, onFilm, shotNear, sourceAt, stepFor, TALL, waveFor, wantShots } from './shots'
import { WAVE } from './lanes'

interface Props {
  clip: MediaClip
  source: Source
  pps: number
  /** 조각 안에서 보이는 부분 (px) */
  from: number
  to: number
  tall: number
  /** 장면을 보이지 않는다 */
  sound?: boolean
}
const css = (name: string): string => getComputedStyle(document.documentElement).getPropertyValue(name).trim()

function draw(cv: HTMLCanvasElement, { clip, source, pps, from, to, tall, sound }: Props): void {
  const d = devicePixelRatio
  const w = Math.max(1, to - from)
  const [cw, ch] = [Math.round(w * d), Math.round(tall * d)]
  if (cv.width !== cw || cv.height !== ch) Object.assign(cv, { width: cw, height: ch })
  const g = cv.getContext('2d')!
  g.setTransform(d, 0, 0, d, 0, 0)
  g.clearRect(0, 0, w, tall)
  const wave = sound || source.sound
  const film = sound ? 0 : wave ? tall - WAVE : tall
  if (film) {
    const tile = film * Math.min(2.4, Math.max(0.5, source.w / source.h || 16 / 9))
    const step = stepFor((tile / pps) * clip.speed)
    const want: number[] = []
    g.imageSmoothingQuality = 'medium'
    for (let i = Math.floor(from / tile); i * tile < to; i++) {
      const x = i * tile - from
      const at = source.kind === 'image' ? 0 : Math.min(Math.max(0, Math.round(sourceAt(clip, (i + 0.5) * tile / pps) / step) * step), Math.max(0, longest(source) - 0.05))
      want.push(at)
      const shot = shotNear(source.id, at)
      if (!shot) continue
      const { image, w: sw } = shot.strip
      g.drawImage(image, shot.n * sw, 0, sw, TALL, x, 0, tile - 1, film)
    }
    wantShots(source, want)
  }
  if (!wave) return
  g.fillStyle = css('--bg-elev')
  if (!sound) g.fillRect(0, film, w, WAVE)
  g.fillStyle = css(sound ? '--info' : '--success')
  const peaks = clip.speed === 1 ? waveFor(source) : null
  const [top, room] = sound ? [14, tall - 16] : [film, WAVE - 4]
  for (let x = -(from % 3); x < w; x += 3) {
    const t = (from + x) / pps
    const a = Math.floor(sourceAt(clip, t) * WAVE_RATE)
    const b = Math.max(a + 1, Math.floor(sourceAt(clip, t + 3 / pps) * WAVE_RATE))
    let v = 0
    if (peaks) for (let i = Math.max(0, a); i < Math.min(b, peaks.length); i++) v = Math.max(v, peaks[i]!)
    // 작은 소리도 보이게 키운다
    const h = Math.max(1.5, Math.min(1, Math.sqrt(v / 255) * Math.sqrt(clip.gain)) * room)
    g.fillRect(x, top + (sound ? room - h : 2 + (room - h) / 2), 2, h)
  }
}
export function Film(p: Props): ReactElement {
  const cv = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const again = (): void => { if (cv.current) draw(cv.current, p) }
    again()
    let waiting = 0
    const off = onFilm(() => { waiting ||= requestAnimationFrame(() => { waiting = 0; again() }) })
    // 테마를 바꾸면 파형의 색도 바뀐다
    const theme = new MutationObserver(again)
    theme.observe(document.documentElement, { attributeFilter: ['data-theme'] })
    return () => {
      off()
      theme.disconnect()
      cancelAnimationFrame(waiting)
    }
  })
  return <canvas ref={cv} aria-hidden style={{ left: p.from, width: p.to - p.from, height: p.tall }} />
}
