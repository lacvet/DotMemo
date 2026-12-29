/** 녹화 창들의 자리 계산. 화면도 창도 모르는 순수 함수만 둔다 */
import type { Point, Rectangle } from 'electron'
import { type Box, WHOLE } from '../../../shared/tools/record'
import type { Monitor } from '../common/screens'

/** 찍는 곳 둘레의 띠. 영상에 들어가지 않게 바깥에 그린다 */
export const EDGE = 6

export const isWhole = (b: Box): boolean => b.x === WHOLE.x && b.y === WHOLE.y && b.w === WHOLE.w && b.h === WHOLE.h

/** 처음 보이는 영역. 화면 가운데의 열에 여섯 */
export const FIRST_BOX: Box = { x: 0.2, y: 0.2, w: 0.6, h: 0.6 }

/** 모니터 안의 자리 → 운영체제의 좌표 */
export const areaOf = ({ bounds: m }: Pick<Monitor, 'bounds'>, b: Box): Rectangle => ({
  x: Math.round(m.x + b.x * m.width), y: Math.round(m.y + b.y * m.height), width: Math.round(b.w * m.width), height: Math.round(b.h * m.height)
})
/** 찍는 곳에서의 커서. 0에서 1 사이이고, 밖이면 null */
export function cursorIn(p: Point, { bounds: m }: Pick<Monitor, 'bounds'>, b: Box): Point | null {
  const x = ((p.x - m.x) / m.width - b.x) / b.w
  const y = ((p.y - m.y) / m.height - b.y) / b.h
  return x >= 0 && x < 1 && y >= 0 && y < 1 ? { x, y } : null
}
export const edgeOf = (r: Rectangle): Rectangle => ({ x: r.x - EDGE, y: r.y - EDGE, width: r.width + EDGE * 2, height: r.height + EDGE * 2 })
