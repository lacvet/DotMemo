/** 장면의 빠르기. 화면 만들기와 재생기가 함께 쓴다 */
import type { Point } from './view'

/** 커서가 움직이는 모양. 천천히 떠나 천천히 닿는다 */
export const ease = (x: number): number => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2)

export const PACE = {
  /** 자막이 나오고 커서가 움직이기까지. 먼저 읽을 틈을 준다 */
  lead: 900,
  /** 커서가 닿은 뒤 누르기까지 */
  aim: 420,
  /** 누르고 있는 동안 */
  hold: 180,
  /** 하나를 끝내고 다음 것을 하기까지 */
  between: 380,
  /** 이어서 바뀌는 화면 사이에 두는 시간의 한도. 앱이 일하느라 멈춘 시간은 줄인다 */
  gap: 120,
  /** 마지막 화면을 보여 주는 동안 */
  tail: 1100,
  /** 글자 하나 */
  letter: 75,
  /** 단축키를 보여 주는 동안 */
  key: 1000,
  /** 확대하거나 되돌리는 동안 */
  zoom: 650,
  /** 끄는 동안의 화면 수와 간격 */
  dragSteps: 16,
  dragStep: 55
} as const

/** 커서가 가는 데 걸리는 시간 */
export const travel = (a: Point, b: Point): number => Math.round(Math.min(950, 320 + Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.7))
/** 자막을 읽는 데 걸리는 시간. 표기(‘’, [[ ]])는 세지 않는다 */
export const reading = (say: string): number => 1100 + say.replace(/[[\]`‘’]/g, '').length * 85
