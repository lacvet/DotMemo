import { api } from '../../../../lib/api'
import { mountTool } from '../../common/frame'
import { Bar } from '../Bar'
import s from '../record.module.css'
import { Session } from '../session'
import { tr } from '../../../../../../shared/i18n'

export function mount(root: HTMLElement): void {
  document.documentElement.classList.add(s['clear']!)
  // 창 하나에 녹화 하나다. 화면을 다시 그려도 이어지게 밖에 둔다
  const session = new Session(api.record)
  mountTool(root, () => tr('화면 녹화'), () => <Bar session={session} />)
}
