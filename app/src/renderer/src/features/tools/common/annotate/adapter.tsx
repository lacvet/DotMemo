/** konva를 아는 유일한 파일. 레이어를 집고, 옮기고, 새로 긋는다. 그리는 일은 paint.ts가 하고, 그림의 점을 지우는 일은 burn.ts가 한다 */
import type Konva from 'konva/lib/Core'
import 'konva/lib/shapes/Circle'
import 'konva/lib/shapes/Image'
import 'konva/lib/shapes/Rect'
import 'konva/lib/shapes/Transformer'
import type { Transformer as TransformerNode } from 'konva/lib/shapes/Transformer'
import { memo, type ReactElement, useEffect, useMemo, useRef, useState } from 'react'
import { Circle, Group, Image, Layer as Sheet, Rect, Shape, Stage, Transformer } from 'react-konva/lib/ReactKonvaCore'
import { touchedBy } from './eraser'
import { boundsOf, type Env, KINDS } from './kinds'
import { type Box, cropAt, type Layer, meets, normal, type Point } from './model'
import { paintLayer, shade } from './paint'
import { type Brush, type Pull, pulled } from './place'
import { sideNear } from './ruler'
import { type Editor, isKind, resized } from './useEditor'
import { tr } from '../../../../../../shared/i18n'

export interface BoardProps {
  ed: Editor
  /** 가린 바탕 */
  base: HTMLCanvasElement
  /** 바탕에 이미 그려진 레이어. 여기서는 집을 자리만 둔다 */
  burned: ReadonlySet<number>
  /** 화면에 보이는 배율 */
  scale: number
  /** 종이에서 지금 보이는 부분(화면의 점). 긴 그림도 이만큼만 그린다 */
  view: Box
  /** 점선 원으로 보이기만 하는 자리 */
  guide?: Box | null
  /** 끌어서 그리기 시작했거나(true) 끝났다 */
  onDrag(on: boolean): void
}
const PREFIX = 'layer-'
const nameOf = (id: number): string => PREFIX + id
const HANDLE = 'handle'
/** 그림 위의 손잡이 색. 그림에 찍히지 않는다 */
const LINE = '#0090ff'
/** 자를 붙들거나 지울 때 화면의 점으로 이만큼 가까우면 된다 */
const REACH = 24
const RUB = 8

/** 레이어의 그림. 자료가 바뀌지 않으면 다시 만들지 않는다 */
const Mark = memo(({ l, env, slack, ghost = false }: { l: Layer; env: Env; slack: number; ghost?: boolean }): ReactElement => (
  <Shape
    sceneFunc={(c) => { if (!ghost) paintLayer(c._context, l, env) }}
    hitFunc={(c, shape) => {
      const g = c._context
      const spec = KINDS[l.kind]
      g.save()
      g.fillStyle = g.strokeStyle = shape.colorKey
      if (spec.hit) spec.hit(g, l, env, slack)
      else {
        const b = spec.bounds(l, env)
        g.fillRect(b.x, b.y, b.w, b.h)
      }
      g.restore()
    }}
  />
))
/** 손잡이가 두를 네모. 레이어의 자리에서 잰다 */
const frameFor = (l: Layer, env: Env): { x: number; y: number; width: number; height: number } => {
  const b = KINDS[l.kind].form === 'box' ? { x: 0, y: 0, w: l.w, h: l.h } : KINDS[l.kind].bounds(l, env)
  return { x: b.x, y: b.y, width: b.w, height: b.h }
}

interface Live extends Pull {
  /** 지우개가 지나간 선 */
  gone: readonly number[]
}
export function Board({ ed, base, burned, scale, view, guide, onDrag }: BoardProps): ReactElement {
  const { doc, env, tool, picked, chosen, ruler } = ed
  const stage = useRef<Konva.Stage>(null)
  const grips = useRef<TransformerNode>(null)
  const grabbed = useRef<number | null>(null)
  const [live, setLive] = useState<Live | null>(null)
  const { width, height } = base
  const px = 1 / scale
  const [busy, gone] = [ed.writing?.id, live?.gone]
  const shown = useMemo(() => doc.layers.filter((l) => !l.hidden && l.id !== busy && !gone?.includes(l.id)), [doc.layers, busy, gone])
  const holes = shown.filter((l) => KINDS[l.kind].veil && !burned.has(l.id))
  const only = chosen.length === 1 ? chosen[0]! : null
  const ends = only && KINDS[only.kind].form === 'ends' && !only.locked && !only.hidden ? only : null
  const brush: Brush | null = isKind(tool) ? { kind: tool, ...ed.brushes[tool] } : null
  const draft = live && brush ? pulled(brush, live, ruler, doc.unit) : null

  // biome-ignore lint/correctness/useExhaustiveDependencies: 레이어가 바뀌면 손잡이도 다시 맞춘다
  useEffect(() => {
    const nodes = ends ? [] : picked.flatMap((id) => stage.current?.findOne(`#${nameOf(id)}`) ?? [])
    grips.current?.nodes(nodes)
  }, [picked, shown, scale, tool, ends])

  const at = (): Point => stage.current!.getRelativePointerPosition() ?? { x: 0, y: 0 }
  const down = (e: Konva.KonvaEventObject<PointerEvent>): void => {
    if (e.evt.button !== 0 || e.target.findAncestor('Transformer', true) || e.target.hasName(HANDLE)) return
    if (tool === 'select' && e.target.findAncestor((n: Konva.Node) => n.id().startsWith(PREFIX), true)) return
    if (tool === 'select' && !e.evt.shiftKey) ed.pick([])
    // 그림 밖으로 끌고 나가도 끝까지 따라온다
    ;(e.evt.target as Element).setPointerCapture?.(e.evt.pointerId)
    const p = at()
    const form = brush && KINDS[brush.kind].form
    const side = ruler && (form === 'stroke' || form === 'ends') ? sideNear(ruler, p, REACH * px) : null
    setLive({ from: p, to: p, path: [p], straight: e.evt.shiftKey, side, gone: tool === 'eraser' ? touchedBy(doc, p, RUB * px) : [] })
    onDrag(true)
  }
  const move = (e: Konva.KonvaEventObject<PointerEvent>): void => {
    if (!live) return
    const p = at()
    const path = brush && KINDS[brush.kind].form === 'stroke' ? [...live.path, ...between(e.evt, p)] : live.path
    const gone = tool === 'eraser' ? [...new Set([...live.gone, ...touchedBy(doc, p, RUB * px)])] : live.gone
    setLive({ ...live, to: p, path, straight: e.evt.shiftKey, gone: gone.length === live.gone.length ? live.gone : gone })
  }
  /** 빠르게 그을 때 화면을 그리는 사이에 지난 점도 넣는다. 마지막 점이 지금 자리다 */
  const between = (e: PointerEvent, last: Point): Point[] =>
    (e.getCoalescedEvents?.() ?? []).slice(0, -1)
      .map((x) => ({ x: last.x + (x.clientX - e.clientX) * px, y: last.y + (x.clientY - e.clientY) * px })).concat(last)
  const stop = (): void => {
    setLive(null)
    onDrag(false)
  }
  const up = (e: Konva.KonvaEventObject<PointerEvent>): void => {
    if (!live) return
    stop()
    const b = normal({ ...live.from, w: live.to.x - live.from.x, h: live.to.y - live.from.y })
    if (draft) ed.place(draft)
    else if (tool === 'eraser') {
      if (live.gone.length) ed.drop(live.gone)
    } else if (tool === 'crop') {
      const area = cropAt(b, width, height)
      if (area) ed.crop(area)
      else ed.say(tr('자를 자리를 그림 안에서 더 크게 끌어 주세요.'))
    } else if (b.w > 3 * px || b.h > 3 * px) ed.pick(shown.filter((l) => !l.locked && meets(boundsOf(l, env), b)).map((l) => l.id), e.evt.shiftKey)
  }

  const canGrab = tool === 'select'
  /** 고르기 도구일 때만 집을 수 있다. 다른 도구로는 이미 있는 가리기를 실수로 옮기지 않는다 */
  const holder = (l: Layer): ReactElement => (
    <Group
      key={l.id} id={nameOf(l.id)} x={l.x} y={l.y} draggable={canGrab && !l.locked} listening={canGrab && !l.locked}
      onPointerDown={(e) => {
        grabbed.current = l.id
        if (e.evt.shiftKey || !picked.includes(l.id)) ed.pick([l.id], e.evt.shiftKey)
      }}
      // 함께 고른 것은 konva가 같이 옮기고 저마다 끝났다고 알린다. 누른 것 하나만 듣는다
      onDragEnd={(e) => {
        if (e.target.id() !== nameOf(l.id) || grabbed.current !== l.id) return
        const [dx, dy] = [e.target.x() - l.x, e.target.y() - l.y]
        ed.patch(picked.includes(l.id) ? picked : [l.id], (x) => ({ x: x.x + dx, y: x.y + dy }))
      }}
      onDblClick={() => ed.edit(l.id)}
      onTransformEnd={(e) => {
        const node = e.target
        const [kx, ky] = [node.scaleX(), node.scaleY()]
        node.scale({ x: 1, y: 1 })
        ed.patch([l.id], (x) => ({ x: node.x(), y: node.y(), ...resized(x, Math.max(doc.unit, x.w * kx), Math.max(doc.unit, x.h * ky)) }))
      }}
    >
      <Rect {...frameFor(l, env)} listening={false} />
      <Mark l={l} env={env} slack={12 * px} ghost={burned.has(l.id) || !!KINDS[l.kind].veil} />
    </Group>
  )
  const form = only && KINDS[only.kind].form
  const canResize = only && !only.locked && (form === 'box' || form === 'stroke')
  const area = tool === 'crop' && live ? normal({ ...live.from, w: live.to.x - live.from.x, h: live.to.y - live.from.y }) : doc.crop
  const page = { x: 0, y: 0, w: width, h: height }
  // 비추기를 새로 끄는 동안에도 다른 비춘 곳과 함께 어두워진다
  const lit = draft?.kind === 'spot' ? [...holes, { ...draft, id: 0 }] : holes
  const veilAt = holes[0]?.id
  return (
    <Stage
      ref={stage} width={view.w} height={view.h} x={-view.x} y={-view.y} scaleX={scale} scaleY={scale}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={stop}
    >
      <Sheet listening={false}>
        <Image image={base} width={width} height={height} />
      </Sheet>
      <Sheet>
        {shown.map((l) => (l.id === veilAt ? [<Veil key="veil" holes={lit} page={page} unit={doc.unit} />, holder(l)] : holder(l)))}
        {!veilAt && lit.length > 0 && <Veil holes={lit} page={page} unit={doc.unit} />}
        {ends && <Ends l={ends} px={px} onChange={(p) => ed.patch([ends.id], p)} />}
        <Transformer
          ref={grips} rotateEnabled={false} flipEnabled={false} keepRatio={only?.kind === 'picture'} ignoreStroke
          enabledAnchors={!canResize ? [] : only.kind === 'picture' ? CORNERS : undefined} borderEnabled={!only?.hidden}
          anchorSize={10} anchorCornerRadius={5} anchorStroke={LINE} borderStroke={LINE} borderDash={[4, 3]} padding={form === 'box' ? 0 : 3}
        />
      </Sheet>
      <Sheet listening={false}>
        {draft && draft.kind !== 'spot' && draft.kind !== 'text' && (
          <Group x={draft.x} y={draft.y}><Mark l={{ ...draft, id: 0 }} env={env} slack={0} ghost={draft.kind === 'number'} /></Group>
        )}
        {live && tool === 'select' && (
          <Rect
            x={Math.min(live.from.x, live.to.x)} y={Math.min(live.from.y, live.to.y)}
            width={Math.abs(live.to.x - live.from.x)} height={Math.abs(live.to.y - live.from.y)}
            stroke={LINE} strokeWidth={px} fill="rgba(0, 144, 255, 0.12)"
          />
        )}
        {guide && <Guide at={guide} px={px} />}
        {area && <Shade area={area} width={width} height={height} px={px} />}
      </Sheet>
    </Stage>
  )
}
const CORNERS = ['top-left', 'top-right', 'bottom-left', 'bottom-right']

function Veil({ holes, page, unit }: { holes: readonly Layer[]; page: Box; unit: number }): ReactElement {
  return <Shape listening={false} sceneFunc={(c) => shade(c._context, holes, page, unit)} />
}
/** 밝은 화면과 어두운 화면에서 모두 보이게 흰 점과 검은 점을 번갈아 잇는다 */
function Guide({ at, px }: { at: Box; px: number }): ReactElement {
  const dash = 5 * px
  const ring = { x: at.x + at.w / 2, y: at.y + at.h / 2, radius: at.w / 2, strokeWidth: 2 * px, dash: [dash, dash], opacity: 0.6 }
  return (
    <>
      <Circle {...ring} stroke="#ffffff" />
      <Circle {...ring} stroke="#111113" dashOffset={dash} />
    </>
  )
}
/** 자르고 남길 곳 밖을 어둡게 보인다 */
function Shade({ area: a, width, height, px }: { area: Box; width: number; height: number; px: number }): ReactElement {
  const dark = { fill: '#000000', opacity: 0.55 }
  return (
    <>
      <Rect {...dark} width={width} height={a.y} />
      <Rect {...dark} y={a.y + a.h} width={width} height={Math.max(0, height - a.y - a.h)} />
      <Rect {...dark} y={a.y} width={a.x} height={a.h} />
      <Rect {...dark} x={a.x + a.w} y={a.y} width={Math.max(0, width - a.x - a.w)} height={a.h} />
      <Rect x={a.x} y={a.y} width={a.w} height={a.h} stroke="#ffffff" strokeWidth={2 * px} dash={[6 * px, 4 * px]} />
    </>
  )
}
/** 화살표, 선, 치수선의 두 끝 */
function Ends({ l, px, onChange }: { l: Layer; px: number; onChange: (patch: Partial<Layer>) => void }): ReactElement {
  const common = { name: HANDLE, radius: 6 * px, fill: '#ffffff', stroke: LINE, strokeWidth: 2 * px, draggable: true }
  const tail = (e: Konva.KonvaEventObject<DragEvent>): void => {
    const [x, y] = [e.target.x(), e.target.y()]
    onChange({ x, y, w: l.x + l.w - x, h: l.y + l.h - y })
  }
  return (
    <>
      <Circle {...common} x={l.x} y={l.y} onDragEnd={tail} />
      <Circle {...common} x={l.x + l.w} y={l.y + l.h} onDragEnd={(e) => onChange({ w: e.target.x() - l.x, h: e.target.y() - l.y })} />
    </>
  )
}
