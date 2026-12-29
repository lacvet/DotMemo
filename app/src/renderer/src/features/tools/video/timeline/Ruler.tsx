/** 눈금. 보이는 데만 그린다 */
import { type ReactElement, useEffect, useRef } from 'react'
import { clock, ticks } from '../project/time'
import s from './timeline.module.css'

const STEPS = [0.5, 1, 2, 5, 10, 30, 60, 120, 300, 600, 1800]
/** 글자가 붙지 않을 폭 (px) */
const LEAST = 62
export const RULER = 24

/** at: 붙어 있을 왼쪽 자리 */
export function Ruler({ pps, left, wide, at }: { pps: number; left: number; wide: number; at: number }): ReactElement {
  const cv = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const draw = (): void => {
      const c = cv.current
      if (!c || !wide) return
      const d = devicePixelRatio
      Object.assign(c, { width: Math.round(wide * d), height: RULER * d })
      const g = c.getContext('2d')!
      const css = getComputedStyle(document.documentElement)
      g.scale(d, d)
      g.font = `11px ${getComputedStyle(document.body).fontFamily}`
      g.fillStyle = css.getPropertyValue('--faint')
      g.strokeStyle = css.getPropertyValue('--control')
      const step = STEPS.find((x) => x * pps > LEAST) ?? 3600
      for (let n = Math.floor(left / pps / step); n * step * pps < left + wide; n++) {
        const t = n * step
        const x = Math.round(t * pps - left) + 0.5
        g.globalAlpha = 1
        if (t % 1 === 0) g.fillText(clock(ticks(t)), x + 4, 13)
        g.globalAlpha = 0.6
        g.beginPath()
        g.moveTo(x, 6)
        g.lineTo(x, RULER)
        for (let k = 1; k < 5; k++) {
          const y = Math.round((t + (step * k) / 5) * pps - left) + 0.5
          g.moveTo(y, 19)
          g.lineTo(y, RULER)
        }
        g.stroke()
      }
    }
    draw()
    const theme = new MutationObserver(draw)
    theme.observe(document.documentElement, { attributeFilter: ['data-theme'] })
    return () => theme.disconnect()
  }, [pps, left, wide])
  return <canvas ref={cv} className={s.ruler} aria-hidden style={{ width: wide, left: at }} />
}
