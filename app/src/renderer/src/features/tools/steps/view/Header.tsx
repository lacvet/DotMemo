/** 머리줄: 제목, 저장 상태, 되돌리기, 더 찍기, 기록 만들기 */
import { Camera, NotebookPen, Redo2, Undo2 } from 'lucide-react'
import type { ReactElement } from 'react'
import icon from '../../../../../../../build/tools/steps.svg?url'
import { tr } from '../../../../../../shared/i18n'
import { MOST_STEPS, MOST_TITLE, type StepDoc } from '../../../../../../shared/tools/steps'
import { api } from '../../../../lib/api'
import { cx } from '../../../../lib/format'
import { Button, IconButton } from '../../../../ui'
import head from '../../common/head.module.css'
import { Help } from '../../common/Help'
import { useNarrow } from '../../common/narrow'
import { moreNow } from '../actions'
import s from '../editor.module.css'
import { STOPS, stepsKeys } from '../keys'
import { flush, redo, undo, editDoc, useSheet } from '../store'

export function Header({ doc }: { doc: StepDoc | null }): ReactElement {
  const narrow = useNarrow()
  const saving = useSheet((x) => x.saving)
  const canUndo = useSheet((x) => x.past.length > 0)
  const canRedo = useSheet((x) => x.next.length > 0)
  const count = doc?.steps.length ?? 0
  const full = count >= MOST_STEPS
  return (
    <header className={cx(head.head, 'drag')} data-os={api.platform}>
      <div className={head.brand}>
        <img src={icon} alt="" width={22} height={22} draggable={false} />
        {!narrow && tr('절차 기록')}
      </div>
      <input
        className={cx(s.title, 'no-drag')} value={doc?.title ?? ''} maxLength={MOST_TITLE} disabled={!doc} aria-label={tr('절차의 제목')} placeholder={tr('제목 없는 절차')}
        onChange={(e) => editDoc((d) => ({ ...d, title: e.target.value }), { key: 'title' })}
      />
      {saving === 'failed' ? (
        <span className={cx(s.status, s.bad, 'no-drag')} role="alert">
          {tr('저장하지 못했습니다')}
          <button type="button" className={s.textLink} onClick={() => void flush()}>{tr('다시 하기')}</button>
        </span>
      ) : !narrow && doc && <span className={s.status}>{saving === 'saving' ? tr('저장하는 중') : tr('저장됨')}</span>}
      <div className={cx(head.end, 'no-drag')}>
        <IconButton icon={Undo2} label={tr('되돌리기')} shortcut="Ctrl+Z" disabled={!canUndo} onClick={undo} />
        <IconButton icon={Redo2} label={tr('다시 하기')} shortcut="Ctrl+Shift+Z" disabled={!canRedo} onClick={redo} />
        <Help id="steps" name={tr('절차 기록')} groups={stepsKeys} stops={STOPS} ready={count > 0} later={tr('단계가 생기면 볼 수 있습니다')} />
        <span title={full ? tr('200단계까지 넣을 수 있습니다') : undefined}>
          {narrow
            ? <IconButton icon={Camera} label={tr('더 찍기')} disabled={!doc || full} onClick={() => moreNow()} />
            : <Button icon={Camera} disabled={!doc || full} onClick={() => moreNow()}>{tr('더 찍기')}</Button>}
        </span>
        <Button data-tour="make" variant="primary" icon={NotebookPen} disabled={!count} onClick={() => useSheet.setState({ making: true })}>{tr('기록 만들기')}</Button>
      </div>
    </header>
  )
}
