/** 그림 위의 상자를 옮기고 키우는 계산. 화면도 상태도 모른다 */
import { fit, type Rect } from '../engine/scene'
import { FAR, type MediaClip, type Project, type Source } from '../project/model'

/** 가장 작은 상자 (프로젝트의 점) */
export const LEAST = 16
const round = Math.round

/** 모서리를 끈 상자. 뒤집히지 않게 한다 */
export function stretch(b: Rect, sx: -1 | 1, sy: -1 | 1, dx: number, dy: number): Rect {
  const w = Math.min(FAR, Math.max(LEAST, b.w + sx * dx))
  const h = Math.min(FAR, Math.max(LEAST, b.h + sy * dy))
  return { x: round(sx < 0 ? b.x + b.w - w : b.x), y: round(sy < 0 ? b.y + b.h - h : b.y), w: round(w), h: round(h) }
}
/** 비율을 지키며 몇 배까지 키울 수 있는지 */
export const mostTimes = (b: Rect): number => FAR / Math.max(b.w, b.h)
/** 비율과 가운데를 지키며 너비를 바꾼다 */
export function sized(b: Rect, wide: number): Rect {
  const k = Math.min(mostTimes(b), Math.max(LEAST, wide) / b.w)
  const [w, h] = [Math.max(1, round(b.w * k)), Math.max(1, round(b.h * k))]
  return { x: round(b.x + (b.w - w) / 2), y: round(b.y + (b.h - h) / 2), w, h }
}
/** 비율을 지키며 모서리를 끈다. 가로와 세로 가운데 더 많이 끈 쪽을 따른다 */
export function scaled(b: Rect, sx: -1 | 1, sy: -1 | 1, dx: number, dy: number): Rect {
  const by = [(b.w + sx * dx) / b.w, (b.h + sy * dy) / b.h] as const
  const k = Math.min(mostTimes(b), Math.max(LEAST / Math.min(b.w, b.h), Math.abs(by[0] - 1) > Math.abs(by[1] - 1) ? by[0] : by[1]))
  const [w, h] = [Math.max(1, round(b.w * k)), Math.max(1, round(b.h * k))]
  return { x: round(sx < 0 ? b.x + b.w - w : b.x), y: round(sy < 0 ? b.y + b.h - h : b.y), w, h }
}
/** 상자가 화면 밖으로 다 나가 잃어버리지 않게 한다 */
export const within = (p: Pick<Project, 'w' | 'h'>, b: Rect, x: number, y: number): { x: number; y: number } =>
  ({ x: round(Math.min(p.w - LEAST, Math.max(LEAST - b.w, x))), y: round(Math.min(p.h - LEAST, Math.max(LEAST - b.h, y))) })
/** 얹은 것의 자리. 정하지 않았으면 화면에 꽉 차게 맞춘 자리다 */
export const boxOf = (c: MediaClip, s: Pick<Source, 'w' | 'h'>, p: Pick<Project, 'w' | 'h'>): Rect => c.box ?? fit(s.w || p.w, s.h || p.h, { x: 0, y: 0, w: p.w, h: p.h })
