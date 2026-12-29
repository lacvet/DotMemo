/** 영상의 크기와 자를 곳. 순수 함수만 둔다 */
import type { Box } from '../../../../../shared/tools/record'
import { sentences, tr } from '../../../../../shared/i18n'

export const FPS = 30
/** 1초에 한 번은 바로 시작할 수 있는 장면을 둔다. 앞뒤 자르기가 이 간격으로 맞는다 */
export const KEY_EVERY = 1
/** 하드웨어 인코더가 있을 때와 없을 때의 가장 큰 넓이 */
const MOST = { hard: 2560 * 1440, soft: 1920 * 1080 }
const MBPS = 1e6

export interface Shape {
  /** 영상의 크기. 둘 다 짝수 */
  width: number
  height: number
  /** 받은 장에서 잘라 낼 곳(점). 전체면 받은 장의 크기 */
  from: { x: number; y: number; w: number; h: number }
  /** 크기를 정할 때 받은 장. 찍는 중에 창의 크기가 바뀌면 이것과 달라진다 */
  frame: { width: number; height: number }
  bitrate: number
}
export const even = (n: number): number => Math.max(16, Math.floor(n / 2) * 2)

/** frame: 받은 장의 크기 */
export function shapeOf(frame: { width: number; height: number }, box: Box | null, hard: boolean): Shape {
  const b = box ?? { x: 0, y: 0, w: 1, h: 1 }
  const x = Math.round(b.x * frame.width)
  const y = Math.round(b.y * frame.height)
  // 홀수 폭이면 마지막 한 줄을 버린다. 늘이면 글자가 흐려진다
  const w = Math.min(even(b.w * frame.width), frame.width - x)
  const h = Math.min(even(b.h * frame.height), frame.height - y)
  const most = hard ? MOST.hard : MOST.soft
  const scale = Math.min(1, Math.sqrt(most / (w * h)))
  const width = even(w * scale)
  const height = even(h * scale)
  // 화면은 움직임이 적다. 1080p에 4Mbps를 넓이에 맞춰 늘리고 줄인다
  const bitrate = Math.round(Math.min(8, Math.max(1.2, (4 * width * height) / (1920 * 1080))) * MBPS)
  return { width, height, from: { x, y, w, h }, frame, bitrate }
}

/**
 * 받은 장에서 잘라 낼 곳과 그것을 그릴 자리. 찍는 중에 해상도나 창의 크기가 바뀌면 처음 고른 곳을 같은 비율로 옮긴다.
 * 고르지 않은 곳은 담지 않는다. 모양이 달라지면 비율을 지켜 안에 넣는다
 */
export function cutOf({ width, height, from, frame }: Shape, w: number, h: number): { from: Shape['from']; to: Shape['from'] } {
  const [kx, ky] = [w / frame.width, h / frame.height]
  const cut = { x: from.x * kx, y: from.y * ky, w: from.w * kx, h: from.h * ky }
  if (kx === ky) return { from: cut, to: { x: 0, y: 0, w: width, h: height } }
  const k = Math.min(width / cut.w, height / cut.h)
  return { from: cut, to: { x: (width - cut.w * k) / 2, y: (height - cut.h * k) / 2, w: cut.w * k, h: cut.h * k } }
}

/** 00:08, 1:02:03 */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  const two = (n: number): string => String(n).padStart(2, '0')
  const h = Math.floor(s / 3600)
  return `${h ? `${h}:` : ''}${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`
}
/** 0.1초까지 보인다. 00:08.4 */
export function fine(seconds: number): string {
  const tenths = Math.max(0, Math.round(seconds * 10))
  return `${clock(Math.floor(tenths / 10))}.${tenths % 10}`
}
/** 화면을 읽어 주는 프로그램이 읽을 길이 */
export function spoken(seconds: number): string {
  const s = Math.round(seconds)
  return sentences(s >= 60 && tr('{n}분', { n: Math.floor(s / 60) }), (s % 60 || s < 60) && tr('{n}초', { n: s % 60 }))
}

/** 화살표로 옮기고 Shift와 함께 누르면 크기를 바꾼다. step은 점이고 size는 모니터의 점. 화살표가 아니면 null */
export function nudge(box: Box, key: string, resize: boolean, step: number, size: { width: number; height: number }): Box | null {
  const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[key]
  if (!by) return null
  const dx = (by[0]! * step) / size.width
  const dy = (by[1]! * step) / size.height
  if (!resize) return { ...box, x: keep(box.x + dx, 0, 1 - box.w), y: keep(box.y + dy, 0, 1 - box.h) }
  return { ...box, w: keep(box.w + dx, LEAST / size.width, 1 - box.x), h: keep(box.h + dy, LEAST / size.height, 1 - box.y) }
}
/** 고를 수 있는 가장 작은 변(점) */
export const LEAST = 32
const keep = (n: number, low: number, high: number): number => Math.max(low, Math.min(n, high))
/** 두 점을 양 끝으로 하는 자리. 모두 0에서 1 사이 */
export function boxBetween(a: { x: number; y: number }, b: { x: number; y: number }): Box {
  const [x1, x2] = [keep(Math.min(a.x, b.x), 0, 1), keep(Math.max(a.x, b.x), 0, 1)]
  const [y1, y2] = [keep(Math.min(a.y, b.y), 0, 1), keep(Math.max(a.y, b.y), 0, 1)]
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 }
}
export const moved = (b: Box, dx: number, dy: number): Box => ({ ...b, x: keep(b.x + dx, 0, 1 - b.w), y: keep(b.y + dy, 0, 1 - b.h) })

/** 이 가까이를 누르면 표시한 곳으로 간다(px) */
const NEAR = 6
/** 누른 자리의 시각. 표시 가까이면 그 표시로 맞춘다. x와 width는 px */
export function seekTo(x: number, width: number, long: number, marks: readonly number[]): number {
  const to = Math.max(0, Math.min(1, x / width)) * long
  const near = marks.toSorted((a, b) => Math.abs(a - to) - Math.abs(b - to))[0]
  return near !== undefined && (Math.abs(near - to) / long) * width <= NEAR ? near : to
}
/** 카드에서 영상을 뺀 나머지(제목, 단추, 그림자)의 높이 */
const AROUND = 260
/** 크게 볼 때 영상의 높이. 배율이 높은 작은 화면에서도 아래 단추가 잘리지 않는다 */
export const tallest = (room: number): number => Math.min(400, Math.max(160, room - AROUND))
