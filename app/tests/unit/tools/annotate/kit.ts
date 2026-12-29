/** 주석 시험이 함께 쓰는 것: 점마다 값이 다른 그림, 배열로 된 그림판, 레이어 만들기 */
import { type Surface } from '../../../../src/renderer/src/features/tools/common/annotate/burn'
import { type Env, KINDS } from '../../../../src/renderer/src/features/tools/common/annotate/kinds'
import { type Box, blank, type Doc, type Layer } from '../../../../src/renderer/src/features/tools/common/annotate/model'
import type { Pixels } from '../../../../src/renderer/src/features/tools/common/picture'

export const W = 120
export const H = 80
export const ENV: Env = { unit: 1, font: 'sans', mono: 'mono', width: (_, t) => t.length * 10 }
/** 한 점이라도 새면 알 수 있다 */
export function picture(secret = 0): Pixels {
  const data = new Uint8ClampedArray(W * H * 4)
  for (let i = 0; i < W * H; i++) data.set([(i * 7 + secret) % 251, (i * 13 + secret * 3) % 241, (i * 29 + secret * 5) % 239, 255], i * 4)
  return { data, width: W, height: H }
}
export const at = (p: Pixels, x: number, y: number): number[] => [...p.data.subarray((y * p.width + x) * 4, (y * p.width + x) * 4 + 4)]
export const layer = (kind: Layer['kind'], b: Box, o: Partial<Layer> = {}): Layer =>
  ({ id: 1, kind, ink: KINDS[kind].ink, size: 1, ...(kind === 'mosaic' && { seed: 7 }), ...b, ...o })
export const docOf = (...layers: Layer[]): Doc => ({ ...blank(W), layers: layers.map((l, i) => ({ ...l, id: i + 1 })) })
/** 캔버스 대신 배열에 읽고 쓴다. drawn에는 함께 굳힌 레이어가 차례대로 남는다 */
export function board(source: Pixels): Surface & { out: Pixels; drawn: number[] } {
  const out: Pixels = { ...source, data: new Uint8ClampedArray(source.data) }
  const drawn: number[] = []
  const row = (b: Box, y: number): number => ((b.y + y) * source.width + b.x) * 4
  return {
    out, drawn, width: source.width, height: source.height,
    read(b) {
      const data = new Uint8ClampedArray(b.w * b.h * 4)
      for (let y = 0; y < b.h; y++) data.set(out.data.subarray(row(b, y), row(b, y) + b.w * 4), y * b.w * 4)
      return { data, width: b.w, height: b.h }
    },
    write(b, p) {
      for (let y = 0; y < b.h; y++) out.data.set(p.data.subarray(y * b.w * 4, (y + 1) * b.w * 4), row(b, y))
    },
    draw: (l) => void drawn.push(l.id)
  }
}
