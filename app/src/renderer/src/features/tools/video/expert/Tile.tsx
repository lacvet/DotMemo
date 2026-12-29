/** 고르는 판의 타일. 움직이는 것은 올리거나 초점이 갈 때만 한 번 움직인다 */
import type { LucideIcon } from 'lucide-react'
import { type ReactElement, type ReactNode, type Ref, useEffect, useRef } from 'react'
import { motion } from '../../../../lib/motion'
import { loadFaces } from '../engine/faces'
import { facesIn } from '../project/styles'
import s from './expert.module.css'
import { HIGH, paintSample, type Sample, type Shots, UNSHOT, WIDE } from './sample'

/** 한 번 움직이는 데 걸리는 시간 (ms) */
const RUN = 900
interface Props {
  name: string
  note?: string
  /** 켜고 끄거나 하나를 고르는 타일이면 준다 */
  pressed?: boolean
  dim?: boolean
  title?: string
  onPick: () => void
}
export function Tile({ name, note, pressed, dim, title, onPick, children, ...on }: Props & { children: ReactNode; onPointerEnter?: () => void; onFocus?: () => void; onPointerLeave?: () => void; onBlur?: () => void }): ReactElement {
  return (
    <button type="button" className={s.tile} data-dim={dim || undefined} aria-pressed={pressed} aria-disabled={dim || undefined} title={title} onClick={onPick} {...on}>
      <span className={s.face}>{children}</span>
      <span className={s.name}><span>{name}</span>{note && <small>{note}</small>}</span>
    </button>
  )
}
export const Face = ({ icon: Icon, ref }: { icon?: LucideIcon; ref?: Ref<HTMLCanvasElement> }): ReactElement =>
  (Icon ? <Icon size={22} strokeWidth={1.75} aria-hidden /> : <canvas ref={ref} width={WIDE} height={HIGH} aria-hidden />)

/** 실제로 그린 모습의 타일 */
export function SampleTile({ sample, shots, ...p }: Props & { sample: Sample; shots: Shots }): ReactElement {
  const cv = useRef<HTMLCanvasElement>(null)
  const last = useRef({ sample, shots })
  last.current = { sample, shots }
  const run = useRef(0)
  const wait = useRef<Promise<void> | null>(null)
  const paint = (t: number): void => {
    if (!cv.current || wait.current || last.current.shots === UNSHOT) return
    paintSample(cv.current, last.current.sample, t, last.current.shots)
    cv.current.dataset['ready'] = ''
  }
  const stop = (): void => {
    if (!run.current) return
    cancelAnimationFrame(run.current)
    run.current = 0
    paint(last.current.sample.rest)
  }
  const go = (): void => {
    if (run.current || wait.current || motion() !== 'normal' || p.dim) return
    let start = 0
    const step = (now: number): void => {
      start ||= now
      const { from, to } = last.current.sample
      const k = (now - start) / RUN
      if (k >= 1) {
        stop()
        return
      }
      paint(from + (to - from) * k)
      run.current = requestAnimationFrame(step)
    }
    run.current = requestAnimationFrame(step)
  }
  // biome-ignore lint/correctness/useExhaustiveDependencies: 장면이나 보기가 바뀌면 다시 그린다
  useEffect(() => {
    // 글씨체를 다 읽은 뒤에 그린다. 먼저 그리면 다른 글꼴로 그린 글이 남는다
    const job = loadFaces(facesIn(sample.p))
    wait.current = job
    if (!run.current) paint(sample.rest)
    void job?.then(() => {
      if (wait.current !== job) return
      wait.current = null
      paint(last.current.sample.rest)
    })
    return () => { if (wait.current === job) wait.current = null }
  }, [sample, shots])
  useEffect(() => () => cancelAnimationFrame(run.current), [])
  return <Tile {...p} onPointerEnter={go} onFocus={go} onPointerLeave={stop} onBlur={stop}><Face ref={cv} /></Tile>
}
