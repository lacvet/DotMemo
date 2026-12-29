/** 그림 편집 창 */
import { mountTool } from '../../common/frame'
import { api } from '../../../../lib/api'
import { Editor } from '../Editor'
import { paint, usePaint } from '../store'
import { tr } from '../../../../../../shared/i18n'

export const mount = (root: HTMLElement): void => {
  // 화면 시험이 그림의 점을 읽는 고리. 시험으로 켰을 때(SNOTION_STILL)만 있다
  if (api.still) Object.assign(window, { paintRig: { paint, state: usePaint } })
  mountTool(root, () => tr('그림 편집'), () => <Editor />)
}
