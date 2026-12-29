/** 그림이 화면의 어디에 얼마나 크게 보이는지. 좌표는 화면의 점(CSS px)이다 */
export interface Viewport {
  /** 그림의 점 하나가 화면의 점 몇 개인지. 1이면 100% */
  z: number
  x: number
  y: number
}
export interface Room {
  w: number
  h: number
}
export const LEAST = 0.02
export const MOST = 32
/** 그림 둘레에 남기는 자리. 아래에는 '바로 하기'가 떠 있다 */
const EDGE = { x: 24, top: 22, bottom: 86 }

export const clampZoom = (z: number): number => Math.max(LEAST, Math.min(MOST, z))
/** 그림 전체가 보이게. 작은 그림은 두 배까지만 키운다 */
export function fitView(doc: Room, room: Room): Viewport {
  const w = Math.max(40, room.w - EDGE.x * 2)
  const h = Math.max(40, room.h - EDGE.top - EDGE.bottom)
  const z = clampZoom(Math.min(w / doc.w, h / doc.h, 2))
  return { z, x: (room.w - doc.w * z) / 2, y: EDGE.top + (h - doc.h * z) / 2 }
}
/** 화면의 (x, y)에 있던 점이 그대로 있게 키우거나 줄인다 */
export function zoomAt(v: Viewport, to: number, x: number, y: number): Viewport {
  const z = clampZoom(to)
  return { z, x: x - ((x - v.x) * z) / v.z, y: y - ((y - v.y) * z) / v.z }
}
/** 그림이 화면 밖으로 다 나가지 않게 잡는다. 적어도 이만큼은 보인다 */
const STAY = 48
export function keep(v: Viewport, doc: Room, room: Room): Viewport {
  const hold = (at: number, size: number, all: number): number => Math.max(Math.min(STAY, all / 2) - size, Math.min(all - Math.min(STAY, all / 2), at))
  return { z: v.z, x: hold(v.x, doc.w * v.z, room.w), y: hold(v.y, doc.h * v.z, room.h) }
}
const STEPS = [0.02, 0.05, 0.1, 0.25, 0.33, 0.5, 0.67, 1, 1.5, 2, 3, 4, 6, 8, 12, 16, 24, 32]
/** 단추와 키로 키우고 줄일 때의 다음 배율 */
export const stepZoom = (z: number, up: boolean): number =>
  (up ? STEPS.find((s) => s > z * 1.01) : STEPS.findLast((s) => s < z / 1.01)) ?? (up ? MOST : LEAST)
/** 확대 막대의 자리 0~1000. 배율은 곱으로 느껴지므로 로그로 놓는다 */
export const toSlider = (z: number): number => Math.round((Math.log(z / LEAST) / Math.log(MOST / LEAST)) * 1000)
export const fromSlider = (n: number): number => LEAST * (MOST / LEAST) ** (n / 1000)
