import { tr } from '../../../../../../shared/i18n'
import { mountTool } from '../../common/frame'
import { Editor } from '../Editor'

export function mount(root: HTMLElement): void {
  mountTool(root, () => tr('절차 기록'), () => <Editor />)
}
