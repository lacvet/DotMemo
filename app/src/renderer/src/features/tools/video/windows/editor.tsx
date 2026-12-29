/** 동영상 편집 창 */
import { api } from '../../../../lib/api'
import { mountTool } from '../../common/frame'
import { Editor } from '../Editor'
import * as desk from '../state/desk'
import { edit } from '../state/edit'
import * as light from '../state/light'
import * as screen from '../state/screen'
import { useHead, useVideo } from '../state/store'
import { tr } from '../../../../../../shared/i18n'

export const mount = (root: HTMLElement): void => {
  // 화면 시험이 상태와 장면을 읽는 고리. 시험으로 켰을 때(SNOTION_STILL)만 있다
  if (api.still) Object.assign(window, { videoRig: { state: useVideo, head: useHead, screen, desk, edit, light } })
  mountTool(root, () => tr('동영상 편집'), () => <Editor />)
}
