/** 화면을 읽는 운영체제 쪽. 캡처 방지로 가려진 것은 가려진 채로 받으며, 피하려고 하지 않는다 */
import { reader, type ScreenReader, UNSEEN } from '../common/screens'

export interface StepsAdapter extends ScreenReader {
  /** 우리 창이 찍은 것에 들지 않는 운영체제인지 */
  readonly unseen: boolean
}
export const real: StepsAdapter = { ...reader, unseen: UNSEEN }
