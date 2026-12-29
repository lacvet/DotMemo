import { mountTool } from '../../common/frame'
import { Panel } from '../Panel'
import { tr } from '../../../../../../shared/i18n'

export const mount = (root: HTMLElement): void => mountTool(root, () => tr('화면 캡처'), () => <Panel />)
