/** 지금 단계의 번호, 글, 앞뒤 */
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { type ReactElement, useRef } from 'react'
import { tr } from '../../../../../../shared/i18n'
import { MOST_TEXT, type Step } from '../../../../../../shared/tools/steps'
import { IconButton, Textarea } from '../../../../ui'
import { go } from '../actions'
import s from '../editor.module.css'
import { change } from '../model'
import { editDoc } from '../store'

export function Words({ step, at, count }: { step: Step; at: number; count: number }): ReactElement {
  const box = useRef<HTMLTextAreaElement>(null)
  return (
    <div className={s.words}>
      <span className={s.badge} aria-hidden="true">{at + 1}</span>
      <Textarea
        ref={box} data-words className={s.text} rows={1} maxLength={MOST_TEXT} value={step.text}
        aria-label={tr('{n}단계의 글', { n: at + 1 })} placeholder={tr('이 단계에서 할 일을 적으세요')}
        onChange={(e) => editDoc((d) => change(d, step.id, { text: e.target.value }), { key: `words:${step.id}` })}
      />
      {count > 1 && (
        <span className={s.turn}>
          <IconButton icon={ChevronLeft} label={tr('앞 단계')} shortcut="PageUp" disabled={at === 0} onClick={() => go(-1)} />
          <span>{at + 1} / {count}</span>
          <IconButton icon={ChevronRight} label={tr('다음 단계')} shortcut="PageDown" disabled={at === count - 1} onClick={() => go(1)} />
        </span>
      )}
    </div>
  )
}
