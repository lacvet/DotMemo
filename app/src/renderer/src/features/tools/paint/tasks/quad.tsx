/** 원근 바로잡기. 네 점을 종이의 모서리에 맞춘다. 끌거나 화살표 키로 옮기는 동안 돋보기가 보인다 */
import { ScanLine } from 'lucide-react'
import { type KeyboardEvent, type PointerEvent, type ReactElement, useEffect, useRef, useState } from 'react'
import { create } from 'zustand'
import type { Point } from '../../common/annotate/model'
import { toast } from '../../../../lib/toast'
import { type Quad, rectQuad, solve, through } from '../quad'
import { paint, usePaint } from '../store'
import { latest } from '../tools/latest'
import { pan } from '../tools/look'
import { unfolding } from '../view/after'
import { openFx } from '../view/fx'
import { overlay } from '../view/overlay'
import s from './quad.module.css'
import { beginTask, endTask } from './task'
import { original, tr, trLater } from '../../../../../../shared/i18n'

const NAMES = [trLater('왼쪽 위'), trLater('오른쪽 위'), trLater('오른쪽 아래'), trLater('왼쪽 아래')] as const
/** 돋보기에 보이는 점의 수와 화면의 크기 */
const LENS = 23
const WIDE = 138
/** 처음에 그림의 끝에서 떨어진 만큼 */
const INSET = 0.12
const useQuad = create<{ quad: Quad }>()(() => ({ quad: rectQuad(0, 0, 1, 1) }))

/** 종이의 밖을 어둡게 하고, 안에는 삼등분한 선을 원근에 맞춰 긋는다 */
function show(): void {
  const { quad } = useQuad.getState()
  const { w, h } = usePaint.getState().doc!
  const m = solve(rectQuad(0, 0, 1, 1), quad)
  overlay.show('quad', (g, v) => {
    g.translate(v.x, v.y)
    g.scale(v.z, v.z)
    const edge = new Path2D()
    quad.forEach((p, i) => { if (i) edge.lineTo(p.x, p.y); else edge.moveTo(p.x, p.y) })
    edge.closePath()
    const out = new Path2D(edge)
    out.rect(0, 0, w, h)
    g.fillStyle = 'rgb(10 12 20 / 0.42)'
    g.fill(out, 'evenodd')
    const lines = new Path2D(edge)
    for (const t of m ? [1 / 3, 2 / 3] : []) {
      for (const [a, b] of [[through(m!, t, 0), through(m!, t, 1)], [through(m!, 0, t), through(m!, 1, t)]] as const) {
        lines.moveTo(a.x, a.y)
        lines.lineTo(b.x, b.y)
      }
    }
    // 종이도 사진도 색을 알 수 없어, 어떤 색 위에서도 보이는 두 겹으로 긋는다
    g.strokeStyle = 'rgb(17 17 17 / 0.35)'
    g.lineWidth = 3 / v.z
    g.stroke(edge)
    g.strokeStyle = '#ffffff'
    g.lineWidth = 1 / v.z
    g.globalAlpha = 0.7
    g.stroke(lines)
    g.globalAlpha = 1
    g.lineWidth = 1.6 / v.z
    g.stroke(edge)
  })
}
function put(i: number, p: Point): void {
  const { w, h } = usePaint.getState().doc!
  const at = { x: Math.max(0, Math.min(w, p.x)), y: Math.max(0, Math.min(h, p.y)) }
  useQuad.setState(({ quad }) => ({ quad: quad.with(i, at) as unknown as Quad }))
  show()
}
function close(): void {
  overlay.show('quad', null)
  endTask('quad')
}
export function beginQuad(): void {
  const { w, h, sel } = usePaint.getState().doc!
  const b = sel?.box ?? { x: w * INSET, y: h * INSET, w: w * (1 - INSET * 2), h: h * (1 - INSET * 2) }
  useQuad.setState({ quad: rectQuad(b.x, b.y, b.w, b.h) })
  show()
  beginTask({
    id: 'quad', icon: ScanLine, ok: tr('바로잡기'), say: tr('네 점을 종이의 모서리에 맞추세요'), more: tr('점을 끌면 돋보기가 보입니다'), Over: Points, cursor: 'grab', hands: { press: pan },
    async run() {
      const { quad } = useQuad.getState()
      await unfolding(quad, async () => {
        overlay.show('quad', null)
        try {
          await paint.straight.run(quad)
        } catch (e) {
          show()
          throw e
        }
      })
      close()
      toast(tr('원근을 바로잡았습니다. 한쪽이 어두우면 종이를 희게 할 수 있습니다.'), { label: tr('문서 또렷하게'), run: () => openFx('tone') })
    },
    cancel: close
  })
}
function Points(): ReactElement | null {
  const quad = useQuad((x) => x.quad)
  const view = usePaint((x) => x.view)
  const [held, setHeld] = useState(-1)
  const from = useRef<Point>({ x: 0, y: 0 })
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => root.current?.querySelector<HTMLElement>('button')?.focus({ focusVisible: false }), [])
  const at = (e: PointerEvent): Point => {
    const b = root.current!.parentElement!.getBoundingClientRect()
    return { x: (e.clientX - b.left - view.x) / view.z, y: (e.clientY - b.top - view.y) / view.z }
  }
  const key = (e: KeyboardEvent, i: number): void => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (!d) return
    const by = e.shiftKey ? 10 : 1
    put(i, { x: quad[i]!.x + d[0]! * by, y: quad[i]!.y + d[1]! * by })
    setHeld(i)
    e.preventDefault()
    e.stopPropagation()
  }
  return (
    <div ref={root} className={s.points} data-float>
      {quad.map((p, i) => (
        <button
          key={original(NAMES[i]!)} type="button" className={s.point} data-held={held === i} aria-label={tr('{name} 점', { name: tr(NAMES[i]!) })} title={tr('끌거나 화살표 키로 옮깁니다')}
          style={{ translate: `${p.x * view.z + view.x}px ${p.y * view.z + view.y}px` }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            const m = at(e)
            from.current = { x: p.x - m.x, y: p.y - m.y }
            setHeld(i)
          }}
          onPointerMove={(e) => {
            if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
            const m = at(e)
            put(i, { x: m.x + from.current.x, y: m.y + from.current.y })
          }}
          onPointerUp={() => setHeld(-1)} onPointerCancel={() => setHeld(-1)} onBlur={() => setHeld((h) => (h === i ? -1 : h))} onKeyDown={(e) => key(e, i)}
        />
      ))}
      {held >= 0 && <Loupe p={quad[held]!} sx={quad[held]!.x * view.z + view.x} sy={quad[held]!.y * view.z + view.y} />}
    </div>
  )
}
/** 손가락과 점에 가려지지 않게 비켜서 보인다 */
function Loupe({ p, sx, sy }: { p: Point; sx: number; sy: number }): ReactElement {
  const room = usePaint((x) => x.room)
  const c = useRef<HTMLCanvasElement>(null)
  const [send] = useState(() => latest(async (q: Point) => {
    const image = await paint.read.around(q.x, q.y, LENS)
    const g = c.current?.getContext('2d')
    if (g) {
      g.imageSmoothingEnabled = false
      g.clearRect(0, 0, WIDE, WIDE)
      g.drawImage(image, 0, 0, WIDE, WIDE)
    }
    image.close()
  }))
  useEffect(() => send.push(p), [p, send])
  const x = sx + 28 + WIDE > room.w ? sx - 28 - WIDE : sx + 28
  const y = sy - 28 - WIDE < 0 ? sy + 28 : sy - 28 - WIDE
  return (
    <div className={s.loupe} style={{ translate: `${x}px ${y}px` }} aria-hidden>
      <canvas ref={c} width={WIDE} height={WIDE} />
    </div>
  )
}
