/** 기록에 넣을 곳을 묻는다. 캡처의 작은 창과 같은 세 곳이다 */
import { CalendarDays, ListTodo, NotebookText } from 'lucide-react'
import { type ReactElement, useEffect, useState } from 'react'
import { create } from 'zustand'
import type { AddRequest } from '../../../../../../shared/tools/paint'
import { api } from '../../../../lib/api'
import { Button, Dialog } from '../../../../ui'
import { PlaceForm, TaskForm } from '../../common/AttachForms'
import type { Outlook } from '../engine/parts/save'
import { hiddenNote } from './SaveDialog'
import s from './forms.module.css'
import { tr } from '../../../../../../shared/i18n'

type Target = AddRequest['to']
interface Asking {
  outlook: Outlook
  done(to: Target | null): void
}
const useAsking = create<{ now: Asking | null }>(() => ({ now: null }))
/** 취소하면 null */
export const askPlace = (outlook: Outlook): Promise<Target | null> =>
  new Promise((resolve) => useAsking.setState({ now: { outlook, done: (to) => {
    useAsking.setState({ now: null })
    resolve(to)
  } } }))

export function PlaceDialog(): ReactElement | null {
  const now = useAsking((x) => x.now)
  const [asking, setAsking] = useState<'task' | 'entry' | null>(null)
  useEffect(() => { if (now) setAsking(null) }, [now])
  if (!now) return null
  const { gone, blurs, hidden } = now.outlook
  const back = (): void => setAsking(null)
  return (
    <Dialog title={tr('어디에 넣을까요?')} width={440} onClose={() => now.done(null)}>
      {asking === 'task' ? <TaskForm busy={false} onDone={(text) => now.done({ type: 'task', text })} onCancel={back} />
        : asking === 'entry' ? <PlaceForm find={api.paint.places} onDone={(id) => now.done({ type: 'entry', id })} onCancel={back} />
          : (
            <div className={s.places}>
              <Button autoFocus variant="primary" icon={CalendarDays} onClick={() => now.done({ type: 'journal' })}>{tr('오늘 일지에 붙이기')}</Button>
              <Button icon={ListTodo} onClick={() => setAsking('task')}>{tr('할 일로')}</Button>
              <Button icon={NotebookText} onClick={() => setAsking('entry')}>{tr('다른 기록에')}</Button>
            </div>
          )}
      {gone && <p className={s.hint}>{tr('가리거나 잘라 낸 곳은 저장하면 되돌릴 수 없습니다.')}{blurs && tr(' 모자이크한 글자는 맞혀 볼 수 있으니 꼭 숨길 것은 가리기로 덮으세요.')}</p>}
      {hidden > 0 && <p className={s.hint}>{hiddenNote(hidden)}</p>}
    </Dialog>
  )
}
