/** 고르기와 찍은 그림의 계산. 화면과 떼어 둔다 */
import type { Area, Point } from '../../../../../shared/tools/capture-modes'

/** 화면의 점과 그림의 점 사이. 앱을 확대해 두었거나 배율이 다른 모니터에서도 맞는다 */
export interface Fit {
  width: number
  height: number
  /** 화면의 한 점에 든 그림의 점 */
  kx: number
  ky: number
}
export const fitOf = (picture: { width: number; height: number }, view: { width: number; height: number }): Fit => ({
  width: picture.width, height: picture.height, kx: picture.width / view.width, ky: picture.height / view.height
})
const clamp = (n: number, max: number): number => Math.min(max, Math.max(0, n))
/** 화면의 자리 → 그림의 점 */
export const toPicture = (p: Point, f: Fit): Point => ({ x: clamp(Math.round(p.x * f.kx), f.width), y: clamp(Math.round(p.y * f.ky), f.height) })
export const toView = (p: Point, f: Fit): Point => ({ x: p.x / f.kx, y: p.y / f.ky })
export const areaOf = (a: Point, b: Point): Area => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) })
interface Size {
  width: number
  height: number
}
/** 정한 크기의 상자를 가운데에 둔다. 화면보다 크면 화면만큼으로 줄인다 */
export function boxAt(p: Point, box: { w: number; h: number }, { width, height }: Size): Area {
  const w = Math.min(width, box.w)
  const h = Math.min(height, box.h)
  return { x: clamp(Math.round(p.x - w / 2), width - w), y: clamp(Math.round(p.y - h / 2), height - h), w, h }
}
/** 비율을 지키며 끈다. 화면 끝에 닿으면 거기서 멈춘다 */
export function ratioArea(from: Point, to: Point, r: { w: number; h: number }, { width, height }: Size): Area {
  const k = r.w / r.h
  const left = to.x < from.x
  const up = to.y < from.y
  const w = Math.min(Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y) * k), left ? from.x : width - from.x, (up ? from.y : height - from.y) * k)
  const at = { w: Math.round(w), h: Math.round(w / k) }
  return { x: left ? from.x - at.w : from.x, y: up ? from.y - at.h : from.y, ...at }
}
/** 손이 떨려 조금 움직인 것은 고른 것이 아니다 */
export const isClick = (a: Area, f: Fit): boolean => a.w / f.kx < 4 && a.h / f.ky < 4

const KEYS: Record<string, readonly [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
/** 화살표는 한 점, Shift와 함께는 열 점 */
export function step(p: Point, key: string, shift: boolean, f: Fit): Point | null {
  const by = KEYS[key]
  if (!by) return null
  const n = shift ? 10 : 1
  return { x: clamp(p.x + by[0] * n, f.width), y: clamp(p.y + by[1] * n, f.height) }
}
/** 커서 옆에 두되 화면 밖으로 나가면 반대쪽에 둔다 */
export function beside(p: Point, size: number, view: { width: number; height: number }, gap = 20): Point {
  const side = (at: number, room: number): number => (at + gap + size <= room ? at + gap : Math.max(0, at - gap - size))
  return { x: side(p.x, view.width), y: side(p.y, view.height) }
}
