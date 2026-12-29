/** 연 그림이 없을 때. 기록을 보지 않고도 여기서 시작해 파일로 끝낼 수 있다 */
import { ClipboardPaste, FilePlus, FolderOpen, Images } from 'lucide-react'
import type { ReactElement } from 'react'
import { Button, Gem, Kbd } from '../../../../ui'
import { guard, openFiles, pastePicture } from '../actions'
import { beginQuick } from '../quick'
import { QUICK } from '../tasks'
import { newPicture } from './NewPicture'
import { Shelf } from './Shelf'
import { VIGNETTES } from './vignettes'
import s from '../../common/welcome.module.css'
import quick from './quick.module.css'
import { tr } from '../../../../../../shared/i18n'

export function Start(): ReactElement {
  return (
    <div className={s.start} data-float>
      <div className={s.page}>
        <section className={s.hero} aria-labelledby="paint-start">
          <Gem icon={Images} />
          <h1 id="paint-start">{tr('고칠 그림을 열어 주세요')}</h1>
          <p>{tr('여기로 끌어다 놓아도 됩니다. 연 파일은 골라서 저장할 때만 바뀝니다.')}</p>
          <div className={s.ways}>
            <Button variant="primary" icon={FolderOpen} onClick={() => void openFiles()}>{tr('파일 열기')}<Kbd>Ctrl+O</Kbd></Button>
            <Button icon={ClipboardPaste} onClick={() => void pastePicture(true)}>{tr('붙여넣기')}<Kbd>Ctrl+V</Kbd></Button>
            <Button icon={FilePlus} onClick={newPicture}>{tr('새 그림')}<Kbd>Ctrl+N</Kbd></Button>
          </div>
        </section>
        <section className={quick.quick} aria-label={tr('바로 하기')}>
          {QUICK.map((q) => (
            <button key={q.id} type="button" onClick={() => void guard(beginQuick(q))}>
              {VIGNETTES[q.id]}
              <span><b>{tr(q.label)}</b><small>{tr(q.note)}</small></span>
            </button>
          ))}
        </section>
        <Shelf />
      </div>
    </div>
  )
}
