/** 고른 것의 자리를 그림 위에 보이고, 끌어서 옮기거나 키운다. 확대해 보고 있으면 함께 커진 자리에 놓인다 */
import type { ReactElement } from 'react'
import { change, type Patch } from '../project/edits'
import { type Arrow, clipOf, type Cover, isLive, type MediaClip, type Project, trackOf, type Zoom } from '../project/model'
import { type Rect, through, viewAt } from '../engine/scene'
import { draft, drop, settle } from '../state/edit'
import { useMode } from '../state/mode'
import { useHead, useProject, useVideo } from '../state/store'
import { boxOf, scaled, stretch, within } from './boxes'
import s from './card.module.css'
import { tr } from '../../../../../../shared/i18n'

const round = Math.round

/** 손을 뗄 때까지 끈다. dx, dy는 프로젝트의 점이다 */
function pull(e: React.PointerEvent<Element>, k: number, id: string, what: string, to: (dx: number, dy: number) => Patch): void {
  if (e.button) return
  e.preventDefault()
  e.stopPropagation()
  const el = e.currentTarget
  el.setPointerCapture(e.pointerId)
  const [x, y] = [e.clientX, e.clientY]
  const move = (m: Event): void => {
    const { clientX, clientY } = m as PointerEvent
    draft((p) => change(p, id, to((clientX - x) / k, (clientY - y) / k)))
  }
  const end = (keep: boolean) => (): void => {
    el.removeEventListener('pointermove', move)
    el.removeEventListener('pointerup', up)
    el.removeEventListener('pointercancel', cancel)
    if (keep) settle(what)
    else drop()
  }
  const [up, cancel] = [end(true), end(false)]
  el.addEventListener('pointermove', move)
  el.addEventListener('pointerup', up)
  el.addEventListener('pointercancel', cancel)
}
/** k: 프로젝트의 한 점이 화면에서 몇 px인지 */
export function Hold({ k }: { k: number }): ReactElement | null {
  const p = useProject()
  const sel = useVideo((x) => x.sel)
  const playing = useVideo((x) => x.playing)
  const t = useHead((x) => x.t)
  const expert = useMode((x) => x.expert)
  const c = clipOf(p, sel)
  if (!c || playing || !isLive(c, t)) return null
  const v = viewAt(p, t)
  const at = (r: Rect): Rect => { const q = through(p, v, r); return { x: q.x * k, y: q.y * k, w: q.w * k, h: q.h * k } }
  const z = k * v.scale
  if (c.kind === 'media') return expert && trackOf(p, c.id)?.kind === 'over' ? <Over c={c} p={p} k={k} /> : null
  if (c.kind === 'zoom') return <Pan c={c} p={p} k={k * c.scale} />
  if (c.kind === 'arrow') return <Wire c={c} z={z} at={at} />
  if (c.kind === 'hide' || c.kind === 'blur' || c.kind === 'mosaic' || c.kind === 'spot') return <Box c={c} p={p} z={z} at={at} />
  return null
}
function Pan({ c, p, k }: { c: Zoom; p: Project; k: number }): ReactElement {
  const keep = (v: number, half: number, all: number): number => round(Math.min(all - half, Math.max(half, v)))
  const [hw, hh] = [p.w / 2 / c.scale, p.h / 2 / c.scale]
  // 가장자리에 붙은 채로 끌어도 바로 따라오게, 보이는 자리에서 시작한다
  const [x, y] = [keep(c.x, hw, p.w), keep(c.y, hh, p.h)]
  return (
    <div
      className={s.pan} onPointerDown={(e) => pull(e, k, c.id, tr('확대한 자리 옮기기'), (dx, dy) => ({ x: keep(x - dx, hw, p.w), y: keep(y - dy, hh, p.h) }))}
    ><span>{tr('끌어서 보일 곳을 옮깁니다')}</span></div>
  )
}
const CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const
/** 얹은 것. 확대해도 커지지 않는 화면의 자리에 있다 */
function Over({ c, p, k }: { c: MediaClip; p: Project; k: number }): ReactElement | null {
  const source = p.sources.find((x) => x.id === c.source)
  if (!source) return null
  const box = boxOf(c, source, p)
  return (
    <div
      className={s.hold} data-hold style={{ left: box.x * k, top: box.y * k, width: box.w * k, height: box.h * k }}
      onPointerDown={(e) => pull(e, k, c.id, tr('자리 옮기기'), (dx, dy) => ({ box: { ...box, ...within(p, box, box.x + dx, box.y + dy) } }))}
    >
      {CORNERS.map(([sx, sy]) => (
        <i
          key={`${sx}${sy}`} className={s.grip} style={{ left: sx < 0 ? 0 : '100%', top: sy < 0 ? 0 : '100%', cursor: sx === sy ? 'nwse-resize' : 'nesw-resize' }}
          onPointerDown={(e) => pull(e, k, c.id, tr('크기 바꾸기'), (dx, dy) => ({ box: scaled(box, sx, sy, dx, dy) }))}
        />
      ))}
    </div>
  )
}
function Box({ c, p, z, at }: { c: Cover; p: Project; z: number; at: (r: Rect) => Rect }): ReactElement {
  const r = at(c)
  return (
    <div
      className={s.hold} data-hold style={{ left: r.x, top: r.y, width: r.w, height: r.h }}
      onPointerDown={(e) => pull(e, z, c.id, tr('자리 옮기기'), (dx, dy) => within(p, c, c.x + dx, c.y + dy))}
    >
      {CORNERS.map(([sx, sy]) => (
        <i
          key={`${sx}${sy}`} className={s.grip} style={{ left: sx < 0 ? 0 : '100%', top: sy < 0 ? 0 : '100%', cursor: sx === sy ? 'nwse-resize' : 'nesw-resize' }}
          onPointerDown={(e) => pull(e, z, c.id, tr('크기 바꾸기'), (dx, dy) => stretch(c, sx, sy, dx, dy))}
        />
      ))}
    </div>
  )
}
function Wire({ c, z, at }: { c: Arrow; z: number; at: (r: Rect) => Rect }): ReactElement {
  const tip = at({ x: c.x, y: c.y, w: 0, h: 0 })
  const tail = at({ x: c.tailX, y: c.tailY, w: 0, h: 0 })
  return (
    <>
      <svg className={s.wire} aria-hidden>
        <line
          x1={tip.x} y1={tip.y} x2={tail.x} y2={tail.y}
          onPointerDown={(e) => pull(e, z, c.id, tr('화살표 옮기기'), (dx, dy) => ({ x: round(c.x + dx), y: round(c.y + dy), tailX: round(c.tailX + dx), tailY: round(c.tailY + dy) }))}
        />
      </svg>
      <i
        className={s.grip} data-grip="tip" style={{ left: tip.x, top: tip.y, cursor: 'move' }}
        onPointerDown={(e) => pull(e, z, c.id, tr('가리키는 곳 옮기기'), (dx, dy) => ({ x: round(c.x + dx), y: round(c.y + dy) }))}
      />
      <i
        className={s.grip} data-grip="tail" style={{ left: tail.x, top: tail.y, cursor: 'move' }}
        onPointerDown={(e) => pull(e, z, c.id, tr('화살표 글 옮기기'), (dx, dy) => ({ tailX: round(c.tailX + dx), tailY: round(c.tailY + dy) }))}
      />
    </>
  )
}
