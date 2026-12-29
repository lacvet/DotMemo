/** 배율과 보이는 자리의 계산. 긴 그림은 폭에 맞추고, 화면에 보이는 만큼만 그린다 */
import type { Box } from './model'

export const ZOOMS = [1, 1.5, 2, 3, 4, 6, 8] as const
/** 화면에 꼭 맞는 배율. 전체를 넣으면 글자를 읽을 수 없게 작아지는 긴 그림은 폭에만 맞춘다 */
export function fitOf(width: number, height: number, room: { w: number; h: number }, dpr: number): number {
  const wide = Math.min(1 / dpr, room.w / width)
  const all = Math.min(wide, room.h / height)
  return Math.max(0, all < wide * 0.4 ? wide : all)
}
/** 배율을 한 단계 바꾼다 */
export function zoomBy(now: number, by: 1 | -1): number {
  const at = ZOOMS.findIndex((z) => z >= now - 0.01)
  return ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, (at < 0 ? ZOOMS.length - 1 : at) + by))]!
}

/** 보이는 곳 둘레에 미리 그려 두는 폭. 이만큼 스크롤할 때까지 다시 그리지 않는다 */
const AHEAD = 200
/** 종이 가운데 그릴 부분. 스크롤할 때마다 바뀌지 않도록 성기게 끊는다 */
export function viewOf(seen: Box, w: number, h: number): Box {
  const cut = (from: number, size: number, all: number): [number, number] => {
    const a = Math.max(0, Math.floor((from - AHEAD) / AHEAD) * AHEAD)
    const b = Math.min(all, Math.ceil((from + size + AHEAD) / AHEAD) * AHEAD)
    return [Math.min(a, all), Math.max(1, b - Math.min(a, all))]
  }
  const [x, vw] = cut(seen.x, seen.w, w)
  const [y, vh] = cut(seen.y, seen.h, h)
  return { x, y, w: vw, h: vh }
}
