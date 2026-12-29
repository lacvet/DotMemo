/**
 * 가리기와 모자이크를 그림의 점에 바로 적는다. 이 파일을 지난 그림에는 원래 점이 남지 않는다.
 * 화면에 보여 줄 때도 저장할 때도 이 함수를 쓴다. 그래서 화면에서 가려 보이는데 파일에는 남는 일이 없다.
 */
import type { Pixels } from '../picture'
import { type Box, cropAt, type Doc, holds, inside, type Kind, type Layer, meets } from './model'

/** 점을 읽고 쓸 그림. 화면에서는 캔버스이고 시험에서는 배열이다 */
export interface Surface {
  width: number
  height: number
  read(b: Box): Pixels
  write(b: Box, p: Pixels): void
  /** 가리기에 덮여 함께 굳히는 레이어를 그린다 */
  draw(l: Layer): void
}

/** 조금이라도 걸친 점은 모두 넣는다. 가장자리가 옅게 섞여 비치지 않는다 */
export function outward(b: Box, width: number, height: number): Box | null {
  const n = inside(b, width, height)
  if (!n) return null
  const x = Math.floor(n.x)
  const y = Math.floor(n.y)
  return { x, y, w: Math.min(width, Math.ceil(n.x + n.w)) - x, h: Math.min(height, Math.ceil(n.y + n.h)) - y }
}
type Rgb = readonly [number, number, number]
const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)) as unknown as Rgb

function solid({ w: width, h: height }: Box, [r, g, b]: Rgb): Pixels {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < data.length; i += 4) {
    data[i] = r
    data[i + 1] = g
    data[i + 2] = b
    data[i + 3] = 255
  }
  return { data, width, height }
}

/** 0 이상 1 미만의 무작위 값(mulberry32). 씨앗이 같으면 차례도 같다 */
function randomOf(seed: number): () => number {
  let a = seed | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
/** 모자이크 한 칸은 적어도 이만큼이다. 작을수록 글자를 맞혀 보기 쉽다 */
const CELL = 20
const STEP = 32
export const cellOf = (b: Box, unit: number): number => Math.round(Math.max(CELL * unit, Math.min(b.w, b.h) / 8))

/**
 * 칸의 평균에서 색을 여덟 단계로 줄이고 조금씩 어긋나게 한다. 그래도 글자는 맞혀 볼 수 있으므로 가리기를 써야 한다.
 * p는 그림에서 b만큼 읽은 것이다. covers는 단색으로 가릴 곳, area는 자르고 남길 곳이다.
 * 가리거나 잘라 낼 점이 칸의 색에 섞이면 옆에서 짐작할 수 있으므로 평균에 넣지 않는다. 가릴 곳에는 적지도 않는다
 */
function mosaic({ data, width }: Pixels, b: Box, cell: number, random: () => number, covers: readonly Box[], area: Box | null): void {
  const covered = (x: number, y: number): boolean => covers.some((c) => holds(c, x + b.x, y + b.y))
  const cutOff = (x: number, y: number): boolean => !!area && !holds(area, x + b.x, y + b.y)
  for (let y = 0; y < b.h; y += cell) {
    for (let x = 0; x < b.w; x += cell) {
      const [right, bottom] = [Math.min(x + cell, b.w), Math.min(y + cell, b.h)]
      const sum = [0, 0, 0]
      let n = 0
      for (let v = y; v < bottom; v++) {
        for (let u = x; u < right; u++) {
          if (covered(u, v) || cutOff(u, v)) continue
          const i = (v * width + u) * 4
          for (let k = 0; k < 3; k++) sum[k]! += data[i + k]!
          n++
        }
      }
      const mixed = sum.map((s) => {
        const mean = s / Math.max(1, n) + (random() - 0.5) * STEP
        return Math.min(255, Math.max(0, Math.round(mean / STEP) * STEP))
      })
      for (let v = y; v < bottom; v++) {
        for (let u = x; u < right; u++) {
          if (!covered(u, v)) data.set([mixed[0]!, mixed[1]!, mixed[2]!, 255], (v * width + u) * 4)
        }
      }
    }
  }
}

/** 굳힐 레이어를 아래에서 위로 적는다. all은 숨은 것까지 모두 든 자료이고, 모자이크가 피할 자리를 여기서 읽는다 */
export function burn(on: Surface, burned: readonly Layer[], all: Doc): void {
  const { width, height } = on
  const area = cropOf(all, width, height)
  const covers = boxesOf(all, 'cover', width, height)
  for (const l of burned) {
    if (l.kind !== 'cover' && l.kind !== 'mosaic') {
      on.draw(l)
      continue
    }
    const b = outward(l, width, height)
    if (!b) continue
    if (l.kind === 'cover') {
      on.write(b, solid(b, rgb(l.ink)))
      continue
    }
    const p = on.read(b)
    mosaic(p, b, cellOf(b, all.unit), randomOf(l.seed ?? 0), covers.filter((c) => meets(c, b)), area)
    on.write(b, p)
  }
}
const boxesOf = (doc: Doc, kind: Kind, width: number, height: number): Box[] => doc.layers.flatMap((l) => (l.kind === kind && outward(l, width, height)) || [])
/** 자를 자리. 점에 맞춰 안쪽으로 잡는다. 자르고 남길 곳 밖의 점이 한 줄도 들어오지 않는다 */
export const cropOf = (doc: Doc, width: number, height: number): Box | null => doc.crop && cropAt(doc.crop, width, height)
/** 저장하면 원래 그림의 내용이 없어지는지. 그림 밖에 있어 아무것도 가리지 않는 것은 세지 않는다 */
export const hides = (doc: Doc, width: number, height: number): boolean =>
  !!cropOf(doc, width, height) || (['cover', 'mosaic'] as const).some((k) => boxesOf(doc, k, width, height).length > 0)
export const blurs = (doc: Doc, width: number, height: number): boolean => boxesOf(doc, 'mosaic', width, height).length > 0
