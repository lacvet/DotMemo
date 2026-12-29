/** 보이는 곳과, 모든 단계에 하는 일 */
import { Camera, CopyCheck, EyeOff, MousePointerClick } from 'lucide-react'
import type { ReactElement } from 'react'
import { tr } from '../../../../../../shared/i18n'
import { type Step, type StepView, VIEWS } from '../../../../../../shared/tools/steps'
import { Button, IconButton, Segmented } from '../../../../ui'
import { applyViewAll, moreNow } from '../actions'
import s from '../editor.module.css'
import { togglePointer } from '../keys'
import { change, viewOf } from '../model'
import { editDoc, useSheet } from '../store'

export function Foot({ step, count }: { step: Step; count: number }): ReactElement | null {
  const covering = useSheet((x) => x.covering)
  const pointer = useSheet((x) => x.pointer)
  if (!step.shot) return null
  const label = { all: tr('전체@@보이는 곳'), wide: tr('넓게'), near: tr('가깝게'), own: tr('직접') } satisfies Record<StepView, string>
  return (
    <div className={s.foot} data-tour="view">
      <span className={s.footName}>{tr('보이는 곳')}</span>
      <Segmented
        label={tr('보이는 곳')} value={step.view} options={VIEWS.map((v) => ({ value: v, label: label[v] }))}
        onChange={(v) => editDoc((d) => change(d, step.id, viewOf(step, v)), { outside: true })}
      />
      {count > 1 && <Button size="sm" variant="ghost" icon={CopyCheck} onClick={() => applyViewAll(step.id)}>{tr('모든 단계에')}</Button>}
      <span className={s.space} />
      {count > 1 && (
        <Button size="sm" icon={EyeOff} aria-pressed={covering} onClick={() => useSheet.setState({ covering: !covering, offer: null })}>{tr('모든 단계 가리기')}</Button>
      )}
      {step.shot.at && <IconButton icon={MousePointerClick} label={tr('마우스가 있던 자리 보기')} shortcut="Space" active={pointer} onClick={togglePointer} />}
      <IconButton icon={Camera} label={tr('화면만 다시 찍기')} onClick={() => moreNow(step.id)} />
    </div>
  )
}
