/** 그림판. 그리는 것은 작업자가 하고, 여기서는 손의 움직임을 도구에 넘긴다 */
import { type ReactElement, type ReactNode, useEffect, useRef } from 'react'
import { envOf } from '../../common/annotate/paint'
import { useSettings } from '../../../../lib/queries'
import { toastError } from '../../../../lib/toast'
import type { Fonts } from '../engine/marks'
import { look, paint, usePaint } from '../store'
import { toolOf } from '../tools'
import { pan } from '../tools/look'
import { runTools } from '../tools/run'
import type { Drag, Hands, Press } from '../tools/types'
import { glowing } from './after'
import { outline } from './outline'
import { overlay } from './overlay'
import s from './stage.module.css'
import { fitView, zoomAt } from './viewport'
import { WritingBox } from './WritingBox'
import { tr } from '../../../../../../shared/i18n'

const { getState: now } = usePaint

function pressOf(e: PointerEvent, box: DOMRect): Press {
  const { view } = now()
  const [sx, sy] = [e.clientX - box.left, e.clientY - box.top]
  return {
    sx, sy, x: (sx - view.x) / view.z, y: (sy - view.y) / view.z, second: e.button === 2 || (e.buttons & 2) !== 0, shift: e.shiftKey,
    ctrl: e.ctrlKey || e.metaKey, alt: e.altKey, pressure: e.pressure, type: e.pointerType
  }
}
/** 지금 손을 받는 것 */
const handsNow = (): Hands => now().task?.hands ?? toolOf(now().tool)
const fontsOf = (): Fonts => {
  const { font, mono } = envOf(1)
  return { ui: font, mono }
}
/** 테마의 색을 작업자가 쓸 수 있는 글로 바꾼다 */
function tintOf(root: HTMLElement): Parameters<typeof paint.desk.tint>[0] {
  const probe = document.createElement('i')
  root.append(probe)
  const read = (name: string): string => {
    probe.style.color = `var(${name})`
    return getComputedStyle(probe).color
  }
  const tint = { back: read('--mat'), dot: read('--dot'), light: read('--check-1'), dark: read('--check-2'), line: read('--border'), shadow: read('--drop') }
  probe.remove()
  return tint
}

export function Stage({ children }: { children?: ReactNode }): ReactElement {
  const root = useRef<HTMLElement>(null)
  const over = useRef<HTMLCanvasElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const tool = usePaint((x) => toolOf(x.tool))
  const busy = usePaint((x) => !!x.task?.hands)
  const cursor = usePaint((x) => x.task?.cursor)
  const settings = useSettings()

  // 캔버스는 한 번만 넘길 수 있어, 리액트가 다시 부르더라도 새로 만든다
  useEffect(() => {
    const el = root.current!
    const c = document.createElement('canvas')
    c.className = s.art!
    el.prepend(c)
    const off = c.transferControlToOffscreen()
    const size = (): { w: number; h: number; k: number } => {
      const k = devicePixelRatio
      return { w: Math.round(el.clientWidth * k), h: Math.round(el.clientHeight * k), k }
    }
    const first = size()
    usePaint.setState({ room: { w: el.clientWidth, h: el.clientHeight } })
    const gpu = new URLSearchParams(location.search).get('gpu')
    paint.desk.start({ canvas: off, w: first.w, h: first.h, scale: first.k, tint: tintOf(el), fonts: fontsOf(), ...(gpu && { gpu: gpu === 'on' }) })
      .then(() => usePaint.setState({ ready: true }), toastError)
    const watch = new ResizeObserver(() => {
      const { doc, view, room } = now()
      const next = { w: el.clientWidth, h: el.clientHeight }
      const whole = doc && Math.abs(fitView(doc, room).z - view.z) < 0.001
      usePaint.setState({ room: next })
      const { w, h, k } = size()
      const v = whole ? fitView(doc, next) : view
      usePaint.setState({ view: v })
      void paint.send.desk.size(w, h, k, { z: v.z * k, x: v.x * k, y: v.y * k })
      overlay.redraw()
    })
    watch.observe(el)
    overlay.attach(over.current)
    return () => {
      watch.disconnect()
      overlay.attach(null)
      c.remove()
    }
  }, [])
  // 테마가 바뀌면 바둑판과 바탕의 색을 다시 읽는다
  // biome-ignore lint/correctness/useExhaustiveDependencies: 설정이 바뀐 뒤에 읽는다
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      void paint.send.desk.tint(tintOf(root.current!))
      void paint.send.desk.fonts(fontsOf())
    })
    return () => cancelAnimationFrame(id)
  }, [settings])
  useEffect(runTools, [])
  useEffect(() => usePaint.subscribe((x, was) => { if (x.done !== was.done) glowing() }), [])
  useEffect(() => {
    let last: unknown = null
    const follow = (): void => {
      const { view, doc } = now()
      overlay.look(view)
      if (doc?.sel === last) return
      last = doc?.sel
      outline(doc?.sel ?? null)
    }
    follow()
    const focus = (): void => overlay.redraw()
    window.addEventListener('focus', focus)
    const off = usePaint.subscribe(follow)
    return () => {
      off()
      window.removeEventListener('focus', focus)
    }
  }, [])

  useEffect(() => {
    const el = root.current!
    let drag: Drag | null = null
    let id = -1
    let opened = false
    const down = (e: PointerEvent): void => {
      if (drag || !now().doc || (e.target as Element).closest('[data-float]')) return
      const p = pressOf(e, el.getBoundingClientRect())
      const hand = e.button === 1 || el.dataset['space'] === 'true'
      const { writing } = now()
      drag = (hand ? pan(p) : handsNow().press?.(p)) ?? null
      opened = !writing && !!now().writing
      if (!drag) return
      id = e.pointerId
      el.setPointerCapture(id)
      el.dataset['drag'] = String(hand)
    }
    // 방금 연 글 상자에서 초점을 거두지 않게 한다. 바로 이어 친 글자가 빠지거나 단축키가 된다
    const hold = (e: MouseEvent): void => {
      if (opened) e.preventDefault()
      opened = false
    }
    const move = (e: PointerEvent): void => {
      if (!drag || e.pointerId !== id) return
      const box = el.getBoundingClientRect()
      const all = e.getCoalescedEvents().map((x) => pressOf(x, box))
      drag.move?.(pressOf(e, box), all.length ? all : [pressOf(e, box)])
    }
    const end = (e: PointerEvent): void => {
      if (!drag || e.pointerId !== id) return
      const d = drag
      drag = null
      delete el.dataset['drag']
      if (e.type === 'pointerup') d.up?.(pressOf(e, el.getBoundingClientRect()))
      else d.cancel?.()
    }
    const follow = (e: PointerEvent): void => {
      const box = el.getBoundingClientRect()
      ring.current!.style.translate = `${e.clientX - box.left}px ${e.clientY - box.top}px`
      if (drag || !now().doc) return
      const { task, tool: id } = now()
      el.style.setProperty('--cursor', handsNow().hover?.(pressOf(e, box)) ?? task?.cursor ?? toolOf(id).cursor)
    }
    const wheel = (e: WheelEvent): void => {
      if (!now().doc || (e.target as Element).closest('[data-float]')) return
      e.preventDefault()
      const { view } = now()
      const box = el.getBoundingClientRect()
      const by = Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) / 220)
      if (e.ctrlKey || e.metaKey) look(zoomAt(view, view.z * by, e.clientX - box.left, e.clientY - box.top))
      else look({ ...view, x: view.x - (e.shiftKey ? e.deltaY : e.deltaX), y: view.y - (e.shiftKey ? 0 : e.deltaY) })
    }
    const twice = (e: MouseEvent): void => {
      const box = el.getBoundingClientRect()
      if (now().doc && !(e.target as Element).closest('[data-float]')) handsNow().twice?.(pressOf(e as PointerEvent, box))
    }
    const esc = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || !drag) return
      e.stopPropagation()
      const d = drag
      drag = null
      delete el.dataset['drag']
      d.cancel?.()
    }
    // 화면마다 한 번 모아서 오는 pointermove보다 먼저 온다
    const raw = 'onpointerrawupdate' in window ? 'pointerrawupdate' : 'pointermove'
    el.addEventListener('pointerdown', down)
    el.addEventListener('mousedown', hold)
    el.addEventListener(raw as 'pointermove', move)
    el.addEventListener('pointermove', follow)
    el.addEventListener('pointerup', end)
    el.addEventListener('pointercancel', end)
    el.addEventListener('lostpointercapture', end)
    el.addEventListener('dblclick', twice)
    el.addEventListener('wheel', wheel, { passive: false })
    window.addEventListener('keydown', esc, true)
    return () => {
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('mousedown', hold)
      el.removeEventListener(raw as 'pointermove', move)
      el.removeEventListener('pointermove', follow)
      el.removeEventListener('pointerup', end)
      el.removeEventListener('pointercancel', end)
      el.removeEventListener('lostpointercapture', end)
      el.removeEventListener('dblclick', twice)
      el.removeEventListener('wheel', wheel)
      window.removeEventListener('keydown', esc, true)
    }
  }, [])
  return (
    <section
      ref={root} className={s.stage} aria-label={tr('그림')} data-ring={!!tool.ring && !busy} style={{ '--cursor': cursor ?? tool.cursor } as React.CSSProperties}
      onContextMenu={(e) => e.preventDefault()}
    >
      <canvas ref={over} className={s.over} />
      <Ring of={ring} />
      <WritingBox />
      {children}
    </section>
  )
}
/** 붓이 닿을 크기 */
function Ring({ of }: { of: React.RefObject<HTMLDivElement | null> }): ReactElement {
  const size = usePaint((x) => Math.max(3, x.opts.size * x.view.z))
  return <div ref={of} className={s.ring} style={{ width: size, height: size, margin: -size / 2 }} aria-hidden />
}
