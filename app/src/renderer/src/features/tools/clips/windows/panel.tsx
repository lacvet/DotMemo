import { tr } from '../../../../../../shared/i18n'
import { mountTool } from '../../common/frame'
import { Panel } from '../Panel'
import s from '../clips.module.css'

export function mount(root: HTMLElement): void {
  document.documentElement.classList.add(s['clear']!)
  mountTool(root, () => tr('클립보드 모음'), () => <Panel />)
}
