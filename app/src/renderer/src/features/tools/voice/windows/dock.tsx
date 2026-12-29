import { tr } from '../../../../../../shared/i18n'
import { api } from '../../../../lib/api'
import { mountTool } from '../../common/frame'
import { Dock } from '../Dock'
import s from '../dock.module.css'
import { Session } from '../session'

export function mount(root: HTMLElement): void {
  document.documentElement.classList.add(s['clear']!)
  // 창 하나에 녹음 하나다. 화면을 다시 그려도 이어지게 밖에 둔다
  const session = new Session(api.voice)
  mountTool(root, () => tr('회의 녹음'), () => <Dock session={session} />)
}
