/** 떠 있는 막대의 자리 계산. 여러 도구가 함께 쓴다. 화면도 창도 모르는 순수 함수만 둔다 */
import type { Point, Rectangle, Size } from 'electron'

/** 화면 아래에서 띄우는 만큼. 창 안에 그림자 자리가 따로 있다 */
const FOOT = 4
const GAP = 12
const clamp = (n: number, low: number, high: number): number => Math.max(low, Math.min(n, Math.max(low, high)))

/** 막대의 아래쪽 가운데 점 */
export const footOf = (area: Rectangle): Point => ({ x: area.x + area.width / 2, y: area.y + area.height - FOOT })
/** 아래쪽 가운데를 그대로 두고 크기를 바꾼다. 화면 밖으로 나가지 않는다 */
export function barAt(foot: Point, size: Size, area: Rectangle): Rectangle {
  const width = Math.min(Math.round(size.width), area.width)
  const height = Math.min(Math.round(size.height), area.height)
  return {
    x: Math.round(clamp(foot.x - width / 2, area.x, area.x + area.width - width)),
    y: Math.round(clamp(foot.y - height, area.y, area.y + area.height - height)),
    width, height
  }
}
const apart = (a: Rectangle, b: Rectangle): boolean => a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y
/** 막대가 영상에 찍힐 수 있으면 찍는 곳 밖으로 비킨다. 비킬 데가 없으면 null */
export function besides(bar: Rectangle, region: Rectangle, area: Rectangle): Rectangle | null {
  if (apart(bar, region)) return bar
  const inside = (r: Rectangle): boolean => r.x >= area.x && r.y >= area.y && r.x + r.width <= area.x + area.width && r.y + r.height <= area.y + area.height
  const x = clamp(bar.x, area.x, area.x + area.width - bar.width)
  const y = clamp(bar.y, area.y, area.y + area.height - bar.height)
  const spots: Point[] = [
    { x, y: region.y + region.height + GAP }, { x, y: region.y - GAP - bar.height },
    { x: region.x + region.width + GAP, y }, { x: region.x - GAP - bar.width, y }
  ]
  return spots.map((p) => ({ ...bar, x: Math.round(p.x), y: Math.round(p.y) })).find(inside) ?? null
}
