/** 그림 위에 주석을 다는 화면. 저장은 부르는 쪽이 하고, 여기서는 다 그린 그림과 다시 고칠 자료를 준다 */
import {
  type ClipboardEvent, type KeyboardEvent, type ReactElement, type Ref, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState
} from 'react'
import { type Drawn, flatten, type Work } from './flatten'
import { KINDS } from './kinds'
import { actionFor } from './keys'
import type { Box, Doc, Layer, Tool } from './model'
import { Paper, RULER } from './Paper'
import { Layers } from './palette/Layers'
import { Options } from './palette/Options'
import { Tools } from './palette/Tools'
import type { Press } from './palette/table'
import { type Editor, isKind, useEditor } from './useEditor'
import { zoomBy } from './zoom'
import s from './annotate.module.css'
import { tr, trLater } from '../../../../../../shared/i18n'

export interface AnnotatorHandle {
  /** 주석을 그림에 합친다 */
  draw(): Drawn
  /** 연 뒤로 바꾼 것이 있는지 */
  changed(): boolean
  /** 끌어서 그리는 중인지. 놓기 전에 저장하면 화면에 보이던 가리기가 빠진다 */
  drawing(): boolean
}
export interface AnnotatorProps {
  ref?: Ref<AnnotatorHandle>
  work: Work
  /** 열 때 골라 둘 도구. 없으면 지난번에 쓰던 것 */
  tool?: Tool
  onChange?(doc: Doc): void
  /** 되돌리기 줄이 밖에 하나 있다. 주면 여기의 되돌리기 단추를 숨기고 Ctrl+Z를 그쪽에 넘긴다 */
  outer?: Pick<Editor, 'canUndo' | 'canRedo' | 'undo' | 'redo'>
  /** rev가 바뀌면 doc으로 갈아 끼운다. tool을 주면 함께 고른다 */
  external?: { rev: number; doc: Doc; tool?: Tool }
  /** 처음 크게 보일 자리 */
  focus?: Box | null
  /** 그림 위에 점선 원으로 보이기만 하는 자리. 저장하는 그림에는 들어가지 않는다 */
  guide?: Box | null
  /** '테두리와 여백'을 숨긴다 */
  noLook?: boolean
  /** 레이어 목록을 닫고 연다 */
  closed?: boolean
  /** 고른 레이어가 바뀌면 알린다 */
  onPicked?(layers: readonly Layer[]): void
}
/** 이보다 좁거나 낮으면 묶음마다 하나씩만 보인다 */
const NARROW = 760
const LOW = 400
/** 레이어 목록을 열어 두었는지. 다음에 열 때도 그대로다 */
let open: boolean | null = null

export function Annotator({ ref, work, tool, onChange, outer, external, focus, guide, noLook, closed, onPicked }: AnnotatorProps): ReactElement {
  const own = useEditor(work, onChange, tool)
  const ed: Editor = outer ? { ...own, ...outer } : own
  const root = useRef<HTMLDivElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const area = useRef<HTMLDivElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const drawing = useRef(false)
  const [compact, setCompact] = useState(false)
  const [layers, setLayers] = useState(closed ? false : open)
  const [zoom, setZoom] = useState(1)
  const [scale, setScale] = useState(1)
  const listed = layers ?? !compact

  // 열자마자 글자 키와 화살표를 쓸 수 있게 한다. 글 칸에서 쓰던 사람의 초점은 빼앗지 않는다
  // biome-ignore lint/correctness/useExhaustiveDependencies: 처음 한 번만 본다
  useEffect(() => { if (!outer || document.activeElement === document.body) area.current?.focus() }, [])
  const rev = useRef(external?.rev)
  // biome-ignore lint/correctness/useExhaustiveDependencies: rev가 바뀔 때만 갈아 끼운다
  useLayoutEffect(() => {
    if (!external || external.rev === rev.current) return
    rev.current = external.rev
    own.reset(external.doc)
    if (external.tool) own.use(external.tool)
  }, [external?.rev])
  // biome-ignore lint/correctness/useExhaustiveDependencies: 고른 것이 바뀔 때만 알린다
  useEffect(() => onPicked?.(ed.chosen), [ed.picked])
  useLayoutEffect(() => {
    const el = body.current!
    const watch = new ResizeObserver(() => setCompact(el.clientWidth < NARROW || el.clientHeight < LOW))
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  // 묶거나 지우면 초점이 있던 줄이 사라진다. 키보드로 이어서 다룰 수 있게 고른 줄이나 그림으로 옮긴다
  const inside = useRef(false)
  // biome-ignore lint/correctness/useExhaustiveDependencies: 레이어나 눈금자가 바뀐 뒤에만 본다
  useLayoutEffect(() => {
    if (!inside.current || document.activeElement !== document.body) return
    ;(root.current!.querySelector<HTMLElement>('button[data-row][tabindex="0"]') ?? area.current)?.focus()
  }, [ed.doc.layers, ed.ruler === null])
  const { settled, env } = ed
  useImperativeHandle(ref, () => ({
    // 쓰던 글을 끝내지 않고 저장해도 그 글이 빠지지 않는다
    draw: () => flatten({ ...work, doc: settled() }, env),
    changed: () => settled() !== work.doc,
    drawing: () => drawing.current
  }), [settled, work, env])

  const press = (id: Press): void => {
    if (id === 'picture') file.current!.click()
    else if (id === 'ruler') toggleRuler()
    else ed.use(id)
  }
  const toggleRuler = (): void => {
    const at = ed.seen.current
    // 보이는 곳보다 길면 두 끝을 잡을 수 없다
    const size = { length: Math.min(RULER.length / scale, at.w * 0.8), width: RULER.width / scale }
    ed.setRuler(ed.ruler ? null : { x: at.x + at.w / 2, y: at.y + at.h / 2, angle: 0, ...size })
  }
  const zoomTo = useCallback((by: 1 | -1 | 0): void => setZoom((z) => (by ? zoomBy(z, by) : 1)), [])
  const onKey = (e: KeyboardEvent): void => {
    if (e.nativeEvent.isComposing || (e.target as Element).matches('textarea, input:not([type="range"])')) return
    // 펼친 메뉴의 키는 메뉴가 쓴다
    if (!root.current!.contains(e.target as Node)) return
    const onPaper = e.target === area.current
    const run = actionFor({ ed, onPaper, zoom: zoomTo, press: (id) => { press(id); if (id !== 'picture') area.current?.focus() } }, e)
    if (!run) return
    e.preventDefault()
    e.stopPropagation()
    run()
  }
  const onPaste = (e: ClipboardEvent): void => {
    const image = [...e.clipboardData.files].find((f) => /^image\/(?:png|jpeg|webp)$/.test(f.type))
    if (!image) return
    e.preventDefault()
    void ed.addPicture(image)
  }
  const showLayers = (): void => {
    open = !listed
    setLayers(open)
  }
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: 도구 막대, 그림, 레이어 목록이 함께 쓰는 키를 한곳에서 받는다
    <div ref={root} className={s.root} onFocus={() => { inside.current = true }} onKeyDown={onKey} onPaste={onPaste}>
      <Options ed={ed} zoom={zoom} scale={scale} layers={listed} noUndo={!!outer} noLook={noLook} onZoom={zoomTo} onLayers={showLayers} />
      <div ref={body} className={s.body} data-compact={compact}>
        <Tools ed={ed} compact={compact} onPress={press} />
        <Paper
          ref={area} ed={ed} source={work.source} zoom={zoom} onScale={setScale} onDrag={(on) => { drawing.current = on }}
          onWheelZoom={(by) => setZoom((z) => zoomBy(z, by))} focus={focus} onAim={setZoom} guide={guide}
        />
        {listed && <Layers ed={ed} source={work.source} />}
      </div>
      <input
        ref={file} type="file" hidden accept="image/png,image/jpeg,image/webp" aria-label={tr('얹을 그림')}
        onChange={(e) => {
          const [one] = e.target.files ?? []
          e.target.value = ''
          if (one) void ed.addPicture(one)
        }}
      />
      <p id="annotate-help" className={s.help}>{ed.ruler && isKind(ed.tool) && KINDS[ed.tool].form !== 'box' ? tr(RULER_HELP) : helpOf(ed.tool)}</p>
      <p className={s.said} role="status">{ed.said}</p>
    </div>
  )
}
const RULER_HELP = trLater('눈금자의 모서리 가까이에서 그으면 자를 따라 그어집니다. 휠이나 Alt와 화살표로 돌립니다.')
const HELP = {
  crop: trLater('남길 곳을 끌어서 정합니다. 나머지는 저장할 때 버립니다.'),
  select: trLater('레이어를 눌러 옮기거나 크기를 바꿉니다. Shift를 누르면 여럿을 고릅니다.'),
  eraser: trLater('펜과 형광펜으로 그은 선 위를 지나가면 지워집니다.')
}
const helpOf = (t: Tool): string => (isKind(t) ? tr(KINDS[t].help) : tr(HELP[t]))
