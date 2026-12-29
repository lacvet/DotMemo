/** 그림 크기와 바탕 크기를 묻는다 */
import { type FormEvent, type ReactElement, type ReactNode, useState } from 'react'
import { create } from 'zustand'
import { Button, Dialog, Field, Segmented, Switch } from '../../../../ui'
import { NumberField } from '../../../../ui/tool'
import type { Anchor } from '../engine/parts/page'
import { SIDE } from '../model'
import { tellError } from '../refusal'
import { paint, usePaint } from '../store'
import s from './forms.module.css'
import { tr, trLater } from '../../../../../../shared/i18n'

type Which = 'picture' | 'canvas'
const useOpen = create<{ which: Which | null }>(() => ({ which: null }))
export const askSize = (which: Which): void => { if (usePaint.getState().doc) useOpen.setState({ which }) }
const close = (): void => useOpen.setState({ which: null })
export function SizeDialogs(): ReactElement | null {
  const which = useOpen((x) => x.which)
  const doc = usePaint((x) => x.doc)
  if (!which || !doc) return null
  return which === 'picture' ? <PictureSize w={doc.w} h={doc.h} /> : <CanvasSize w={doc.w} h={doc.h} />
}
function Frame({ title, onOk, children }: { title: string; onOk: () => void; children: ReactNode }): ReactElement {
  const submit = (e: FormEvent): void => {
    e.preventDefault()
    close()
    onOk()
  }
  return (
    <Dialog
      title={title} width={380} onClose={close}
      footer={<><Button onClick={close}>{tr('취소')}</Button><Button variant="primary" type="submit" form="paint-size">{tr('바꾸기@@크기')}</Button></>}
    >
      <form id="paint-size" className={s.form} onSubmit={submit}>{children}</form>
    </Dialog>
  )
}
type Pair = readonly [w: number, h: number]
function Sides({ size, onChange, onDone }: { size: Pair; onChange?: (s: Pair, by: 0 | 1) => void; onDone: (s: Pair, by: 0 | 1) => void }): ReactElement {
  const [w, h] = size
  return (
    <div className={s.pair}>
      <NumberField label={tr('폭')} prefix={tr('폭')} unit="px" min={1} max={SIDE} value={w} onChange={(v) => onChange?.([v, h], 0)} onDone={(v) => onDone([v, h], 0)} />
      <NumberField label={tr('높이')} prefix={tr('높이')} unit="px" min={1} max={SIDE} value={h} onChange={(v) => onChange?.([w, v], 1)} onDone={(v) => onDone([w, v], 1)} />
    </div>
  )
}
function PictureSize({ w, h }: { w: number; h: number }): ReactElement {
  const [size, setSize] = useState<Pair>([w, h])
  const [even, setEven] = useState(true)
  const [smooth, setSmooth] = useState(true)
  const side = (n: number): number => Math.max(1, Math.min(SIDE, Math.round(n)))
  /** 비율을 지키면 고친 쪽에 다른 쪽을 맞춘다 */
  const put = ([a, b]: Pair, by: 0 | 1, keep = even): void => setSize(!keep ? [a, b] : by === 0 ? [a, side((a * h) / w)] : [side((b * w) / h), b])
  return (
    <Frame title={tr('그림 크기')} onOk={() => void paint.page.resize(size[0], size[1], smooth).catch(tellError)}>
      <Sides size={size} onChange={put} onDone={put} />
      <label className={s.line}>{tr('비율 지키기')}<Switch checked={even} onChange={(on) => { setEven(on); if (on) put(size, 0, true) }} label={tr('비율 지키기')} />
      </label>
      <Field label={tr('줄이고 키우는 방법')}>
        <Segmented
          label={tr('줄이고 키우는 방법')} value={smooth ? 'smooth' : 'dots'}
          options={[{ value: 'smooth', label: tr('부드럽게') }, { value: 'dots', label: tr('점 그대로') }]}
          onChange={(v) => setSmooth(v === 'smooth')}
        />
      </Field>
    </Frame>
  )
}
const PLACES = [0, 0.5, 1] as const
const NAMES = [[trLater('왼쪽 위'), trLater('위'), trLater('오른쪽 위')], [trLater('왼쪽'), trLater('가운데'), trLater('오른쪽')], [trLater('왼쪽 아래'), trLater('아래'), trLater('오른쪽 아래')]]
function CanvasSize({ w, h }: { w: number; h: number }): ReactElement {
  const [size, setSize] = useState<Pair>([w, h])
  const [at, setAt] = useState<Anchor>([0.5, 0.5])
  return (
    <Frame title={tr('바탕 크기')} onOk={() => void paint.page.canvas(size[0], size[1], at).catch(tellError)}>
      <Sides size={size} onDone={setSize} />
      <Field label={tr('그림을 둘 자리')}>
        <div className={s.anchor} role="radiogroup" aria-label={tr('그림을 둘 자리')}>
          {PLACES.flatMap((y, i) => PLACES.map((x, j) => (
            // biome-ignore lint/a11y/useSemanticElements: 아홉 칸에서 하나를 고르는 단추다
            <button
              key={`${x},${y}`} type="button" role="radio" aria-label={tr(NAMES[i]![j]!)} title={tr(NAMES[i]![j]!)}
              aria-checked={at[0] === x && at[1] === y} onClick={() => setAt([x, y])}
            />
          )))}
        </div>
      </Field>
    </Frame>
  )
}
