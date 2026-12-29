/** 스크롤하며 이어 붙일 자리를 고른다. 고르는 법은 영역과 같다 */
import type { Picker, Stage } from '../stage'
import { pickArea } from './region'
import { tr } from '../../../../../../../shared/i18n'

export const scroll = (st: Stage): Picker => pickArea(st, {
  help: tr('내용이 움직이는 곳만 끌어서 고르세요 · 고른 뒤에 직접 내리면 이어 붙입니다'),
  frame: () => ({ type: 'free' }), choice: (area) => ({ mode: 'scroll', area }), whole: null
})
