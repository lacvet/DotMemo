/** 가져오기가 끝난 화면과 되돌린 화면 */
import { Check, Undo2 } from 'lucide-react'
import type { ReactElement } from 'react'
import { tr } from '../../../../shared/i18n'
import { num } from '../../../../shared/i18n/dates'
import type { TableMade, TableUndone } from '../../../../shared/tables'
import { useUi } from '../../lib/store'
import { Button, Gem } from '../../ui'
import s from './table-import.module.css'

export function undoneText(result: TableUndone): string[] {
  return [
    tr('기록 {n}개를 휴지통으로 옮겼습니다.', { n: result.entries }),
    result.edited ? tr('가져온 뒤에 고친 기록 {n}개는 남겼습니다.', { n: result.edited }) : '',
    result.kept.length ? tr('고쳤거나 다른 곳에서도 쓰고 있어 남긴 것: {names}', { names: result.kept.join(', ') }) : '',
    result.cleared && result.entries ? tr('휴지통에서 되살려도 함께 지운 새 속성의 값은 돌아오지 않습니다.') : ''
  ].filter(Boolean)
}

export function Done({ made, project, busy, onUndo, onClose }: {
  made: TableMade; project: string; busy: boolean; onUndo(): void; onClose(): void
}): ReactElement {
  const open = (): void => {
    useUi.getState().open({ type: 'collection', scope: `project:${made.projectId}` })
    onClose()
  }
  return (
    <div className={s.done} role="status">
      <Gem icon={Check} tone="good" />
      <strong>{tr('기록 {n}개를 만들었습니다', { n: made.entries })}</strong>
      <p>
        {made.projectId
          ? tr('‘{name}’ 프로젝트에 넣었습니다. 앱을 끌 때까지 ‘가져오기’에서 되돌릴 수 있습니다.', { name: project })
          : tr('미분류에 넣었습니다. 앱을 끌 때까지 ‘가져오기’에서 되돌릴 수 있습니다.')}
      </p>
      <div>
        <Button icon={Undo2} disabled={busy} onClick={onUndo}>{tr('되돌리기')}</Button>
        {made.projectId
          ? <Button variant="primary" autoFocus disabled={busy} onClick={open}>{tr('프로젝트 열기')}</Button>
          : <Button variant="primary" autoFocus disabled={busy} onClick={onClose}>{tr('확인')}</Button>}
      </div>
    </div>
  )
}

export function Undone({ result, onClose }: { result: TableUndone; onClose(): void }): ReactElement {
  return (
    <div className={s.done} role="status">
      <Gem icon={Undo2} />
      <strong>{tr('되돌렸습니다')}</strong>
      {undoneText(result).map((line) => <p key={line} className="selectable">{line}</p>)}
      <div><Button variant="primary" autoFocus onClick={onClose}>{tr('닫기')}</Button></div>
    </div>
  )
}
