/** 얼린 화면 위에서 고르는 방법 하나가 보는 것과 하는 일 */
import type { Palette } from '../../../../../../shared/tools/capture'
import type { Choice, Point } from '../../../../../../shared/tools/capture-modes'
import type { Fit } from '../model'

export interface Stage {
  readonly root: HTMLElement
  /** 화면의 크기와 배율. 창의 크기가 바뀌면 새로 정한다 */
  fit: Fit
  /** 겨눈 점. 그림의 점으로 센다 */
  at: Point
  /** 커서가 이 모니터에 있는지 */
  here: boolean
  /** 팔레트가 있는 모니터인지 */
  readonly active: boolean
  palette: Palette
  /** 다음 그리기에 한 번 다시 그린다 */
  later(): void
  /** 화면을 읽어 주는 프로그램에 알린다 */
  say(text: string): void
  /** 고른 대로 할 수 없는 까닭을 막대 위에 보인다 */
  warn(text: string): void
  send(choice: Choice): void
  /** 고르는 동안 팔레트가 화면을 가리지 않게 한다 */
  busy(on: boolean): void
}
export interface Picker {
  help: string
  /** 확대경으로 끝을 맞출 때인지 */
  readonly lens: boolean
  /** 그리고, 확대경 밑에 적을 글을 돌려준다 */
  draw(): string
  down?(): void
  move?(): void
  up?(): void
  enter?(): void
  /** 초점이 얼린 화면으로 왔을 때 대신 받을 것이 있으면 옮긴다 */
  focus?(): void
  /** 이 방식만 쓰는 키. 썼으면 true */
  key?(e: KeyboardEvent): boolean
  /** 다른 방식으로 바꾸거나 닫을 때 그린 것을 치운다 */
  leave(): void
}
