/** 도구 막대 안에서 화살표로 옮기기. 한 줄, 한 칸, 두 칸짜리 격자를 자리만 보고 똑같이 다룬다 */
export interface Box { x: number; y: number; w: number; h: number }
export type Way = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown'

/** 그 방향에서 가장 가까운 것의 번호. 없으면 -1. 곧게 놓인 것을 비스듬한 것보다 먼저 고른다 */
export function nextIn(all: readonly Box[], at: number, way: Way): number {
  const from = all[at]
  if (!from) return -1
  const mid = (b: Box): [number, number] => [b.x + b.w / 2, b.y + b.h / 2]
  const [x, y] = mid(from)
  let best = -1
  let least = Infinity
  all.forEach((b, i) => {
    if (i === at) return
    const [dx, dy] = [mid(b)[0] - x, mid(b)[1] - y]
    const [ahead, aside] = way === 'ArrowRight' ? [dx, dy] : way === 'ArrowLeft' ? [-dx, dy] : way === 'ArrowDown' ? [dy, dx] : [-dy, dx]
    if (ahead <= Math.min(from.w, from.h) / 4) return
    const cost = ahead + Math.abs(aside) * 2
    if (cost < least) [best, least] = [i, cost]
  })
  return best
}
