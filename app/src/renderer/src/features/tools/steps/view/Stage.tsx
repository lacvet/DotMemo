/** 지금 단계의 그림과 주석. 글만 있는 단계는 화면을 찍어 넣는 단추를 보인다 */
import { Camera, EyeOff, Type } from 'lucide-react'
import { type ReactElement, useCallback, useEffect, useRef, useState } from 'react'
import { tr } from '../../../../../../shared/i18n'
import { type Step, type StepBox, viewBox } from '../../../../../../shared/tools/steps'
import { Button } from '../../../../ui'
import { BarNote, FloatBar } from '../../../../ui/tool'
import { Annotator } from '../../common/annotate/Annotator'
import type { Doc, Layer } from '../../common/annotate/model'
import { coverAll, moreNow } from '../actions'
import s from '../editor.module.css'
import { change, coverTargets, isCover, pointerAt, sameBox } from '../model'
import { type Picture, usePicture } from '../pictures'
import { edit, ensure, redo, undo, useSheet } from '../store'

export function Stage({ step }: { step: Step }): ReactElement {
  const marks = useSheet((x) => x.now?.marks[step.id])
  const covering = useSheet((x) => x.covering)
  const picture = usePicture(step.shot?.id ?? null)
  // biome-ignore lint/correctness/useExhaustiveDependencies: 단계나 그림이 바뀔 때만 읽는다
  useEffect(() => { if (step.shot) void ensure(step.id) }, [step.id, step.shot?.id, marks === undefined])
  if (!step.shot) {
    return (
      <div className={s.textOnly}>
        <Type size={24} aria-hidden />
        <p>{tr('글만 있는 단계입니다')}</p>
        <Button icon={Camera} onClick={() => moreNow(step.id)}>{tr('화면 찍어 넣기')}</Button>
      </div>
    )
  }
  if (!picture || !marks) return <div className={s.canvas} aria-busy="true" />
  return <Sheet key={`${step.id}:${covering ? 'cover' : ''}:${picture.id}`} step={step} picture={picture} marks={marks} covering={covering} />
}

function Sheet({ step, picture, marks, covering }: { step: Step; picture: Picture; marks: Doc; covering: boolean }): ReactElement {
  const rev = useSheet((x) => x.rev)
  const pointer = useSheet((x) => x.pointer)
  const canUndo = useSheet((x) => x.past.length > 0)
  const canRedo = useSheet((x) => x.next.length > 0)
  const count = useSheet((x) => (x.now && step.shot ? coverTargets(x.now.doc, step.shot).ids.length : 0))
  const offer = useSheet((x) => (x.offer?.step === step.id ? x.offer.layer : null))
  const shown = (): Doc => ({ ...marks, crop: covering ? null : viewBox(step) })
  const [work] = useState(() => ({ source: picture.source, bytes: picture.bytes, doc: shown() }))
  const [focus, setFocus] = useState<StepBox | null>(() => (covering ? null : viewBox(step)))
  // biome-ignore lint/correctness/useExhaustiveDependencies: 밖에서 바꿨을 때만 다시 맞춘다
  useEffect(() => setFocus(covering ? null : viewBox(step)), [rev])

  const at = useRef(step)
  at.current = step
  // '직접'을 고르면 자르기 도구를 켠다
  const view = useRef(step.view)
  const toCrop = step.view === 'own' && view.current !== 'own'
  useEffect(() => { view.current = step.view })
  const onChange = useCallback((doc: Doc) => changed(at.current, doc, covering), [covering])
  const onPicked = useCallback((layers: readonly Layer[]) => {
    const cover = layers.length === 1 && isCover(layers[0]!) ? layers[0]! : null
    useSheet.setState({ offer: cover ? { step: at.current.id, layer: cover.id } : null })
  }, [])
  // 6초 뒤에 거둔다. 초점이 있으면 둔다
  useEffect(() => {
    if (offer === null) return
    const t = setTimeout(() => {
      if (!document.activeElement?.closest(`.${s.float}`)) useSheet.setState({ offer: null })
    }, 6000)
    return () => clearTimeout(t)
  }, [offer])
  const spread = (): void => {
    const layer = marks.layers.find((l) => l.id === offer)
    if (layer) void coverAll(layer, step, false)
  }
  return (
    <div className={s.canvas} data-tour="paper">
      <Annotator
        work={work} tool={covering ? 'cover' : 'select'} onChange={onChange} onPicked={covering ? undefined : onPicked} noLook closed
        outer={{ canUndo, canRedo, undo, redo }} external={{ rev, doc: shown(), tool: covering ? 'cover' : toCrop ? 'crop' : undefined }} focus={focus}
        guide={pointer ? pointerAt(step.shot) : null}
      />
      {covering ? (
        <FloatBar label={tr('모든 단계 가리기')} className={s.float}>
          <BarNote>{tr('가릴 곳을 끌어 덮으세요. 그림이 있는 단계 {n}개에 모두 가려집니다', { n: count })}</BarNote>
          <Button size="sm" variant="ghost" onClick={() => useSheet.setState({ covering: false })}>{tr('그만두기@@시작 전')}</Button>
        </FloatBar>
      ) : offer !== null && count > 1 ? (
        <FloatBar label={tr('모든 단계에 같은 자리 가리기')} className={s.float}>
          <Button size="sm" variant="ghost" icon={EyeOff} onClick={spread}>{tr('모든 단계에 같은 자리 가리기')}</Button>
        </FloatBar>
      ) : null}
    </div>
  )
}

/** 주석 화면이 바뀌었다고 알린다. 레이어는 주석 파일에, 자르기는 단계의 보이는 곳에 적는다 */
function changed(step: Step, doc: Doc, covering: boolean): void {
  const x = useSheet.getState()
  const had = x.now?.marks[step.id]
  if (!x.now || !had) return
  const now = x.now.doc.steps.find((s) => s.id === step.id)
  if (!now?.shot) return
  const crop = doc.crop && { x: Math.round(doc.crop.x), y: Math.round(doc.crop.y), w: Math.round(doc.crop.w), h: Math.round(doc.crop.h) }
  const drawn = doc.layers !== had.layers || doc.look !== had.look
  const cut = !covering && !sameBox(crop, viewBox(now))
  if (!drawn && !cut) return
  const added = doc.layers.filter((l) => !had.layers.some((o) => o.id === l.id))
  // 글자를 치는 동안의 것만 한 번으로 묶는다
  const typing = drawn && !cut && !added.length && doc.layers.length === had.layers.length
    && doc.layers.every((l, i) => l === had.layers[i] || l.text !== had.layers[i]!.text)
  edit((snap) => ({
    doc: change(snap.doc, step.id, { ...(drawn && { marks: 'own' as const }), ...(cut && { view: crop ? ('own' as const) : ('all' as const), crop }) }),
    marks: drawn ? { ...snap.marks, [step.id]: { ...doc, crop: null } } : snap.marks
  }), { key: typing ? `text:${step.id}` : '' })
  const cover = added.find(isCover)
  if (!cover) return
  if (covering) void coverAll(cover, now, true)
  else useSheet.setState({ offer: { step: step.id, layer: cover.id } })
}
