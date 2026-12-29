/** 방식 하나가 하는 일. 고른 것을 그림 한 장과 찍은 자리로 바꾼다. 붙이기와 주석은 어느 방식인지 모른다 */
import type { Area, Choice, LastPlace, Point } from '../../../../shared/tools/capture-modes'
import type { CursorMark, RawPicture } from '../../../../shared/tools/capture'
import type { Monitor } from '../adapter'

/** 얼린 화면 */
export interface Field {
  /** 고른 모니터 */
  here: Monitor
  monitors: readonly Monitor[]
  picture(m: Monitor): Promise<RawPicture>
  last: LastPlace | null
}
export interface Taken {
  picture: RawPicture
  monitor: Monitor
  /** '지난 자리'로 다시 찍을 곳. 없으면 전에 기억한 것을 둔다 */
  area?: Area
  clear?: boolean
  /** 모니터의 점이 그림에서는 어디인지. 그림 밖이면 null */
  mark(m: Monitor, p: Point): CursorMark | null
}
export interface Mode<K extends Choice['mode']> {
  take(choice: Extract<Choice, { mode: K }>, field: Field): Promise<Taken>
}
export const scaleOf = (m: Monitor): number => m.width / m.bounds.width
/** 한 모니터의 한 곳을 잘라 낸 그림에서 커서가 있을 자리 */
export const markIn = (here: Monitor, a: Area): Taken['mark'] => (m, p) => {
  const x = p.x - a.x
  const y = p.y - a.y
  return m.id === here.id && x >= 0 && y >= 0 && x < a.w && y < a.h ? { x, y, scale: scaleOf(here) } : null
}
