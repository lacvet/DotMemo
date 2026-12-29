/** 붙이거나 저장한 뒤의 카드. 어디에 남았는지와 이어서 할 일을 보인다 */
import { Check } from 'lucide-react'
import type { ReactElement } from 'react'
import type { Attached, Saved } from '../../../../../shared/tools/record'
import { api } from '../../../lib/api'
import { toastError } from '../../../lib/toast'
import { Button } from '../../../ui'
import { Gem } from '../../../ui/Gem'
import { dock } from '../common/Dock'
import { closeBar } from './Notice'
import s from './record.module.css'
import { tr } from '../../../../../shared/i18n'

/** made: 기록에 붙였다 · saved: 파일로 저장했다. name은 원래 녹화의 이름이다 */
export type Done = { made: Attached; task: boolean } | { saved: Saved; name: string }

export function After({ done, back }: { done: Done; back: () => void }): ReactElement {
  const file = 'saved' in done
  const open = (): Promise<void> => (file ? api.record.reveal(done.name, true) : api.record.openEntry(done.made.place.id).then(closeBar))
  return (
    <section className={`${dock.card} ${s.after}`} role="status">
      <Gem icon={Check} tone="good" />
      <div>
        <h2>{file ? tr('파일로 저장했습니다') : done.task ? tr('할 일을 만들었습니다') : tr('붙였습니다')}</h2>
        <p>{file ? done.saved.file : done.made.place.title || tr('제목 없음')}</p>
        {file && <p className={s.dim}>{tr('‘{folder}’ 폴더', { folder: done.saved.folder })}</p>}
        {!file && done.made.linked && <p className={s.dim}>{tr('영상이 커서 첨부하지 않고 링크로 넣었습니다. 영상은 이 컴퓨터에만 있고 백업과 맞추기에 들어가지 않습니다.')}</p>}
        <div className={s.row}>
          <Button variant="primary" autoFocus onClick={() => void open().catch(toastError)}>{file ? tr('폴더에서 보기') : tr('기록 열기')}</Button>
          <Button onClick={closeBar}>{tr('닫기')}</Button>
          {/* 작은 영상은 첨부로 옮겨 가 여기에 없다 */}
          {(file || done.made.linked) && <Button variant="ghost" onClick={back}>{tr('녹화로 돌아가기')}</Button>}
        </div>
      </div>
    </section>
  )
}
