/** 말풍선을 둘 자리. 화면 밖으로 나가면 맞은편에 두고, 그래도 넘치면 안으로 민다 */
export interface Box { x: number; y: number; w: number; h: number }
export type Side = 'top' | 'right' | 'bottom' | 'left'
export interface Placed {
  x: number
  y: number
  /** 말풍선이 짚는 것의 어느 쪽에 있는지 */
  side: Side
  /** 뾰족한 끝의 자리. 위아래에 있으면 왼쪽에서, 양옆에 있으면 위에서 잰다 */
  point: number
}
const GAP = 14
const EDGE = 12
/** 둥근 모서리와 겹치지 않는 가장 끝 */
const CORNER = 22
const OTHER: Record<Side, Side> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' }
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v))

export function placeTip(to: Box, tip: { w: number; h: number }, want: Side, win: { w: number; h: number }): Placed {
  const fits = (s: Side): boolean =>
    s === 'top' ? to.y - GAP - tip.h >= EDGE
      : s === 'bottom' ? to.y + to.h + GAP + tip.h <= win.h - EDGE
        : s === 'left' ? to.x - GAP - tip.w >= EDGE
          : to.x + to.w + GAP + tip.w <= win.w - EDGE
  const side = ([want, OTHER[want], 'bottom', 'top', 'right', 'left'] as const).find(fits) ?? want
  const flat = side === 'top' || side === 'bottom'
  const [cx, cy] = [to.x + to.w / 2, to.y + to.h / 2]
  const wantX = flat ? cx - tip.w / 2 : side === 'left' ? to.x - GAP - tip.w : to.x + to.w + GAP
  // 길게 선 것(도구 막대)은 가운데가 아니라 위쪽을 짚는다
  const wantY = flat ? (side === 'top' ? to.y - GAP - tip.h : to.y + to.h + GAP) : Math.min(cy - tip.h / 2, to.y + 12)
  const x = clamp(wantX, EDGE, Math.max(EDGE, win.w - tip.w - EDGE))
  const y = clamp(wantY, EDGE, Math.max(EDGE, win.h - tip.h - EDGE))
  const point = flat ? clamp(cx - x, CORNER, tip.w - CORNER) : clamp(Math.min(cy, to.y + 44) - y, CORNER, tip.h - CORNER)
  return { x: Math.round(x), y: Math.round(y), side, point: Math.round(point) }
}
