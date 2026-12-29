/** 그림이 놓인 자리: 확대, 스크롤, 눈금자, 쓰는 중인 글. 긴 그림도 보이는 부분만 그린다 */
import { type ReactElement, type Ref, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Board } from './adapter'
import { cropOf } from './burn'
import { bake } from './flatten'
import { fontOf, type Box } from './model'
import { frameOf } from './look'
import { RulerView } from './RulerView'
import { split } from './split'
import { TextBox } from './TextBox'
import type { Editor } from './useEditor'
import { fitOf, viewOf } from './zoom'
import s from './annotate.module.css'
import { tr } from '../../../../../../shared/i18n'

export interface PaperProps {
  ref: Ref<HTMLDivElement>
  ed: Editor
  source: HTMLCanvasElement
  /** 꼭 맞춘 것의 몇 배로 볼지 */
  zoom: number
  onScale(scale: number): void
  onDrag(on: boolean): void
  onWheelZoom(by: 1 | -1): void
  /** 바뀔 때마다 이 자리가 화면에 차게 맞춘다 */
  focus?: Box | null
  guide?: Box | null
  onAim?(zoom: number): void
}
const EDGE = 16
/** 화면의 점으로 잰 눈금자의 크기 */
export const RULER = { length: 560, width: 64 }

export function Paper({ ref, ed, source, zoom, onScale, onDrag, onWheelZoom, focus, guide, onAim }: PaperProps): ReactElement {
  const { doc, env, tool, writing } = ed
  const { width, height } = source
  const area = useRef<HTMLDivElement>(null)
  const paper = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState(0)
  const [view, setView] = useState<Box | null>(null)
  const frame = frameOf(doc.look, doc.unit)
  const around = frame.pad + frame.border
  const scale = fit * zoom

  // 가리는 것과 그 아래 깔린 것이 바뀔 때만 바탕을 다시 만든다. 레이어는 바뀌지 않으므로 같은 것인지로 견준다
  const { burned } = useMemo(() => split(doc, width, height, env), [doc, width, height, env])
  const last = useRef<{ key: readonly unknown[]; base: HTMLCanvasElement } | null>(null)
  const crop = burned.some((l) => l.kind === 'mosaic') ? doc.crop : null
  const key = [source, crop, ...burned]
  if (!last.current || key.length !== last.current.key.length || key.some((x, i) => x !== last.current!.key[i])) {
    last.current = { key, base: bake(source, doc, burned, env) }
  }
  const ids = useMemo(() => new Set(burned.map((l) => l.id)), [burned])

  useLayoutEffect(() => {
    const el = area.current!
    const measure = (): void => {
      const room = { w: el.clientWidth - 2 * EDGE, h: el.clientHeight - 2 * EDGE }
      setFit(fitOf(width + 2 * around, height + 2 * around, room, devicePixelRatio))
    }
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    measure()
    return () => watch.disconnect()
  }, [width, height, around])

  /** 지금 보이는 부분을 다시 잰다 */
  const look = useCallback((): void => {
    if (!scale) return
    // 창이 커지며 열리는 동안에도 맞도록 화면 좌표가 아니라 놓인 자리로 잰다
    const [a, p] = [area.current!, paper.current!]
    const [left, top] = [a.scrollLeft - p.offsetLeft, a.scrollTop - p.offsetTop]
    const x = Math.max(0, left)
    const y = Math.max(0, top)
    const seen = { x, y, w: Math.max(1, Math.min(p.offsetWidth, left + a.clientWidth) - x), h: Math.max(1, Math.min(p.offsetHeight, top + a.clientHeight) - y) }
    ed.seen.current = { x: seen.x / scale, y: seen.y / scale, w: seen.w / scale, h: seen.h / scale }
    const next = viewOf(seen, width * scale, height * scale)
    setView((old) => (old && old.x === next.x && old.y === next.y && old.w === next.w && old.h === next.h ? old : next))
  }, [scale, width, height, ed.seen])
  const centre = useRef({ x: 0.5, y: 0 })
  const aimed = useRef<string | null>(null)
  const goal = focus === undefined ? null : focus ? `${focus.x},${focus.y},${focus.w},${focus.h}` : 'all'
  // biome-ignore lint/correctness/useExhaustiveDependencies: 맞출 자리가 바뀔 때만 맞춘다
  useLayoutEffect(() => {
    if (!fit || goal === null || goal === aimed.current) return
    aimed.current = goal
    const el = area.current!
    const room = { w: el.clientWidth - 2 * (EDGE + 8), h: el.clientHeight - 2 * (EDGE + 8) }
    const z = focus ? Math.max(1, fitOf(focus.w, focus.h, room, devicePixelRatio) / fit) : 1
    centre.current = focus ? { x: (focus.x + focus.w / 2) / width, y: (focus.y + focus.h / 2) / height } : { x: 0.5, y: 0 }
    onAim?.(z)
  }, [fit, goal])
  useLayoutEffect(() => {
    // 확대해도 보던 자리가 가운데에 남는다
    const el = area.current!
    el.scrollLeft = centre.current.x * el.scrollWidth - el.clientWidth / 2
    el.scrollTop = centre.current.y * el.scrollHeight - el.clientHeight / 2
    look()
  }, [look])
  useEffect(() => { if (scale) onScale(scale) }, [scale, onScale])
  const onScroll = (): void => {
    const el = area.current!
    centre.current = { x: (el.scrollLeft + el.clientWidth / 2) / el.scrollWidth, y: (el.scrollTop + el.clientHeight / 2) / el.scrollHeight }
    look()
  }
  const wheel = useRef(onWheelZoom)
  wheel.current = onWheelZoom
  useEffect(() => {
    const el = area.current!
    // React는 휠을 막을 수 없게 듣는다
    const onWheel = (e: WheelEvent): void => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      wheel.current(e.deltaY < 0 ? 1 : -1)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  const text = writing && (doc.layers.find((l) => l.id === writing.id) ?? { ...ed.brushes.text, mono: ed.mono })
  const cropped = cropOf(doc, width, height)
  return (
    <div
      ref={(el) => {
        area.current = el
        if (typeof ref === 'function') ref(el)
        else if (ref) ref.current = el
      }}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: 화살표 키로 레이어를 옮기는 자리다
      className={s.area} tabIndex={0} role="application" aria-label={tr('주석을 다는 그림')} aria-describedby="annotate-help" data-tool={tool} onScroll={onScroll}
    >
      <div className={s.mat} style={{ padding: frame.pad * scale, background: frame.pad ? doc.look.back : undefined }}>
        <div
          ref={paper} className={s.paper} data-plain={!frame.border && !frame.blur} data-cropped={!!cropped}
          style={{
            width: width * scale, height: height * scale, margin: frame.border * scale,
            boxShadow: [
              frame.border && `0 0 0 ${frame.border * scale}px ${doc.look.border}`,
              frame.blur && `0 ${frame.drop * scale}px ${frame.blur * scale}px rgba(0, 0, 0, 0.35)`
            ].filter(Boolean).join(', ') || undefined
          }}
        >
          {view && scale > 0 && (
            <div className={s.board} style={{ left: view.x, top: view.y }}>
              <Board ed={ed} base={last.current.base} burned={ids} scale={scale} view={view} onDrag={onDrag} guide={guide} />
            </div>
          )}
          {ed.ruler && scale > 0 && <RulerView ruler={ed.ruler} scale={scale} width={width} height={height} onChange={ed.setRuler} />}
          {writing && text && (
            <TextBox
              writing={writing} ink={text.ink} font={fontOf(text.size, doc.unit) * scale} mono={!!text.mono} scale={scale}
              onText={(t) => ed.write({ ...writing, text: t })} onDone={() => { ed.finish(); area.current?.focus() }}
            />
          )}
        </div>
      </div>
    </div>
  )
}
