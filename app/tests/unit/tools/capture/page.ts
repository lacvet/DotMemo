/** 이어 붙이기 시험에 쓰는 지어낸 쪽. 줄마다 글자처럼 생긴 무늬를 찍고, 그 가운데 한 화면을 잘라 준다 */
export interface Picture {
  data: Uint8ClampedArray<ArrayBuffer>
  width: number
  height: number
}
/** 씨앗이 같으면 늘 같은 수가 나온다 */
export function random(seed: number): () => number {
  let s = seed
  return () => {
    s = (s * 1_103_515_245 + 12_345) & 0x7fffffff
    return s / 0x7fffffff
  }
}
export function blank(width: number, height: number, shade = 255): Picture {
  return { data: new Uint8ClampedArray(width * height * 4).fill(shade), width, height }
}
/** 네모 하나를 채운다 */
export function fill({ data, width, height }: Picture, x: number, y: number, w: number, h: number, shade: number): void {
  for (let j = Math.max(0, y); j < Math.min(height, y + h); j++) {
    for (let i = Math.max(0, x); i < Math.min(width, x + w); i++) data.fill(shade, (j * width + i) * 4, (j * width + i) * 4 + 3)
  }
}
/** (x, y)에 글자 같은 무늬를 n개 찍는다 */
export function write(p: Picture, x: number, y: number, n: number, next: () => number): void {
  for (let g = 0; g < n; g++) {
    for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if (next() < 0.5) fill(p, x + g * 9 + i * 2, y + j * 2, 2, 2, 40)
  }
}
export const ROW = 24
interface Table {
  rows: number
  width?: number
  seed?: number
  /** 이 줄의 글. 주지 않으면 줄마다 다르다 */
  seedOf?: (row: number) => number
}
/** 줄이 이어지는 표 */
export function table({ rows, width = 480, seed = 7, seedOf = (r) => seed * 1000 + r }: Table): Picture {
  const p = blank(width, rows * ROW)
  for (let r = 0; r < rows; r++) {
    const next = random(seedOf(r) + 1)
    for (let x = 12; x < width - 100; x += 120) write(p, x, r * ROW + 6, 9, next)
    fill(p, 0, r * ROW + ROW - 1, width, 1, 215)
  }
  return p
}
/** 번호가 없고 값이 드물게만 다른 표. 멀리 떨어진 줄들이 우연히 이어 맞는 일이 많다 */
export function rare(rows: number, seed: number, often = 0.25): Picture {
  const width = 480
  const p = blank(width, rows * ROW)
  // 위의 random은 짧게 되풀이되어 표가 통째로 되풀이된다
  let s = seed
  const next = (): number => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), s | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < 3; c++) write(p, 12 + c * 150, r * ROW + 6, 6, random((c && next() < often ? 50 : 20) + c))
    fill(p, 0, r * ROW + ROW - 1, width, 1, 215)
  }
  return p
}
/** 쪽을 y만큼 내렸을 때의 한 화면 */
export function view(p: Picture, y: number, height: number): Picture {
  return { data: p.data.slice(y * p.width * 4, (y + height) * p.width * 4), width: p.width, height }
}
/** 그림 위에 그림을 얹는다. 화면에 붙어 있는 머리글을 흉내 낸다 */
export function lay(on: Picture, top: Picture, y: number): Picture {
  on.data.set(top.data, y * on.width * 4)
  return on
}
