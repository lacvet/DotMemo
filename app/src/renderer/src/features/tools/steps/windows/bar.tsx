import { tr } from '../../../../../../shared/i18n'
import { api } from '../../../../lib/api'
import { mountTool } from '../../common/frame'
import { Bar } from '../Bar'
import { kick } from '../develop'
import s from '../steps.module.css'

export function mount(root: HTMLElement): void {
  document.documentElement.classList.add(s['clear']!)
  // 화면을 다시 그려도 읽던 것은 이어서 만든다
  api.on('tool:changed', () => void kick())
  void kick()
  mountTool(root, () => tr('절차 기록'), () => <Bar />)
}
