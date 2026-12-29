/** 새 그림의 크기와 바탕을 묻는다 */
import { type FormEvent, type ReactElement, useState } from 'react'
import { create } from 'zustand'
import { Button, Dialog, Field, Segmented } from '../../../../ui'
import { NumberField } from '../../../../ui/tool'
import { SIDE } from '../model'
import { tellError } from '../refusal'
import { paint } from '../store'
import s from './forms.module.css'
import { named, tr, trLater } from '../../../../../../shared/i18n'

const useOpen = create<{ open: boolean }>(() => ({ open: false }))
export const newPicture = (): void => useOpen.setState({ open: true })
const BACKS = [{ value: 'white', label: trLater('흰색') }, { value: 'clear', label: trLater('비침') }] as const

export function NewPicture(): ReactElement | null {
  const open = useOpen((x) => x.open)
  const [w, setW] = useState(1280)
  const [h, setH] = useState(800)
  const [back, setBack] = useState<(typeof BACKS)[number]['value']>('white')
  if (!open) return null
  const close = (): void => useOpen.setState({ open: false })
  const make = (e: FormEvent): void => {
    e.preventDefault()
    close()
    paint.files.create(tr('새 그림'), w, h, back === 'white' ? '#ffffff' : null).catch(tellError)
  }
  return (
    <Dialog
      title={tr('새 그림')} width={360} onClose={close}
      footer={(
        <>
          <Button onClick={close}>{tr('취소')}</Button>
          <Button variant="primary" type="submit" form="new-picture">{tr('만들기')}</Button>
        </>
      )}
    >
      <form id="new-picture" className={s.form} onSubmit={make}>
        <div className={s.pair}>
          <NumberField label={tr('폭')} prefix={tr('폭')} unit="px" min={1} max={SIDE} value={w} onDone={setW} />
          <NumberField label={tr('높이')} prefix={tr('높이')} unit="px" min={1} max={SIDE} value={h} onDone={setH} />
        </div>
        <Field label={tr('바탕')}><Segmented label={tr('바탕')} value={back} options={named(BACKS)} onChange={setBack} /></Field>
      </form>
    </Dialog>
  )
}
