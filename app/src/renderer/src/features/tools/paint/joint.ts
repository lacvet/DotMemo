/** 이어 붙일 그림들의 자리. 미리 보기와 엔진이 같은 계산을 쓴다 */
import type { Box } from '../common/annotate/model'

export interface JoinOptions {
  /** 아래로 잇는다. 아니면 옆으로 */
  down: boolean
  gap: number
  /** 높이(아래로 이을 때는 너비)를 기준 그림에 맞춘다 */
  fit: boolean
}
export interface Size {
  w: number
  h: number
}
/** base번째 그림의 크기는 바꾸지 않는다. 맞추지 않으면 위나 왼쪽을 맞춰 놓는다 */
export function placesOf(sizes: readonly Size[], base: number, { down, gap, fit }: JoinOptions): { boxes: Box[]; w: number; h: number } {
  const same = sizes[base]!
  let at = 0
  const boxes = sizes.map((s, i): Box => {
    const by = !fit || i === base ? 1 : down ? same.w / s.w : same.h / s.h
    // 맞추는 변은 반올림으로 한 점이 비지 않게 기준 그림의 것을 그대로 쓴다
    const w = fit && down ? same.w : Math.max(1, Math.round(s.w * by))
    const h = fit && !down ? same.h : Math.max(1, Math.round(s.h * by))
    const b = down ? { x: 0, y: at, w, h } : { x: at, y: 0, w, h }
    at += (down ? h : w) + gap
    return b
  })
  return { boxes, w: Math.max(...boxes.map((b) => b.x + b.w)), h: Math.max(...boxes.map((b) => b.y + b.h)) }
}
