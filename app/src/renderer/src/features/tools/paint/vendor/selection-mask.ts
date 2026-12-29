/*
 * 고르기 가림판. miniPaint 5.0.1의 src/js/libs/selection-mask.js를 TypeScript로 옮겼다.
 * https://github.com/viliusle/miniPaint (fc921f0)
 * Copyright (c) ViliusL
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files
 * (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge,
 * publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so,
 * subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
 * MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR
 * ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH
 * THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 *
 * 바꾼 것: 타입을 붙이고, 쓰지 않는 함수(is_rect, soften, border, to_canvas, from_path)를 뺐다. 화면을 부르는 것이 없다.
 */

/** 그림 좌표의 가림판. 0은 고르지 않은 점, 255는 고른 점이다. 고치지 않고 새로 만든다. 아무것도 고르지 않았으면 null이다 */
export interface Mask {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
  readonly data: Uint8Array<ArrayBuffer>
}
export type Combine = 'replace' | 'add' | 'subtract' | 'intersect'
/** 이 값부터 고른 곳으로 보고 테두리를 두른다 */
const EDGE = 128

export const createMask = (x: number, y: number, width: number, height: number, data = new Uint8Array(width * height)): Mask => ({ x, y, width, height, data })

export function clipRect(x: number, y: number, width: number, height: number, w: number, h: number): Omit<Mask, 'data'> | null {
  const left = Math.max(0, Math.round(Math.min(x, x + width)))
  const top = Math.max(0, Math.round(Math.min(y, y + height)))
  const right = Math.min(w, Math.round(Math.max(x, x + width)))
  const bottom = Math.min(h, Math.round(Math.max(y, y + height)))
  return right <= left || bottom <= top ? null : { x: left, y: top, width: right - left, height: bottom - top }
}
export function fromRect(x: number, y: number, width: number, height: number, w: number, h: number): Mask | null {
  const r = clipRect(x, y, width, height, w, h)
  return r && createMask(r.x, r.y, r.width, r.height, new Uint8Array(r.width * r.height).fill(255))
}
export function valueAt(mask: Mask | null, x: number, y: number): number {
  if (!mask) return 0
  const px = Math.floor(x) - mask.x
  const py = Math.floor(y) - mask.y
  return px < 0 || py < 0 || px >= mask.width || py >= mask.height ? 0 : mask.data[py * mask.width + px]!
}
/** 둘레의 빈 곳을 잘라 낸다. 고른 점이 없으면 null */
export function trim(mask: Mask | null): Mask | null {
  if (!mask) return null
  const { width, height, data } = mask
  let left = width
  let right = -1
  let top = -1
  let bottom = -1
  for (let y = 0; y < height; y++) {
    const row = y * width
    let first = -1
    for (let x = 0; x < width; x++) {
      if (data[row + x] !== 0) {
        first = x
        break
      }
    }
    if (first < 0) continue
    if (top < 0) top = y
    bottom = y
    if (first < left) left = first
    for (let x = width - 1; x > right; x--) {
      if (data[row + x] !== 0) {
        right = x
        break
      }
    }
  }
  if (top < 0) return null
  if (left === 0 && top === 0 && right === width - 1 && bottom === height - 1) return mask
  return crop(mask, mask.x + left, mask.y + top, right - left + 1, bottom - top + 1)
}
export function crop(mask: Mask | null, x: number, y: number, width: number, height: number): Mask {
  const out = createMask(x, y, width, height)
  if (!mask) return out
  const left = Math.max(x, mask.x)
  const top = Math.max(y, mask.y)
  const right = Math.min(x + width, mask.x + mask.width)
  const bottom = Math.min(y + height, mask.y + mask.height)
  if (right <= left || bottom <= top) return out
  for (let row = top; row < bottom; row++) {
    const from = (row - mask.y) * mask.width + (left - mask.x)
    out.data.set(mask.data.subarray(from, from + right - left), (row - y) * width + (left - x))
  }
  return out
}
export function combine(base: Mask | null, shape: Mask | null, mode: Combine): Mask | null {
  if (mode === 'replace') return trim(shape)
  if (mode === 'add') {
    if (!base) return trim(shape)
    if (!shape) return base
    const x = Math.min(base.x, shape.x)
    const y = Math.min(base.y, shape.y)
    const width = Math.max(base.x + base.width, shape.x + shape.width) - x
    const height = Math.max(base.y + base.height, shape.y + shape.height) - y
    const out = crop(base, x, y, width, height)
    merge(out, shape, (a, b) => Math.max(a, b))
    return trim(out)
  }
  if (!base) return null
  if (mode === 'subtract') {
    if (!shape) return base
    const out = crop(base, base.x, base.y, base.width, base.height)
    merge(out, shape, (a, b) => Math.round((a * (255 - b)) / 255))
    return trim(out)
  }
  if (!shape) return null
  const x = Math.max(base.x, shape.x)
  const y = Math.max(base.y, shape.y)
  const width = Math.min(base.x + base.width, shape.x + shape.width) - x
  const height = Math.min(base.y + base.height, shape.y + shape.height) - y
  if (width <= 0 || height <= 0) return null
  const out = crop(base, x, y, width, height)
  merge(out, shape, (a, b) => Math.min(a, b))
  return trim(out)
}
function merge(target: Mask, source: Mask, fn: (a: number, b: number) => number): void {
  const left = Math.max(target.x, source.x)
  const top = Math.max(target.y, source.y)
  const right = Math.min(target.x + target.width, source.x + source.width)
  const bottom = Math.min(target.y + target.height, source.y + source.height)
  for (let row = top; row < bottom; row++) {
    let t = (row - target.y) * target.width + (left - target.x)
    let s = (row - source.y) * source.width + (left - source.x)
    for (let col = left; col < right; col++, t++, s++) target.data[t] = fn(target.data[t]!, source.data[s]!)
  }
}
export function invert(mask: Mask | null, w: number, h: number): Mask | null {
  const out = crop(mask, 0, 0, w, h)
  for (let i = 0; i < out.data.length; i++) out.data[i] = 255 - out.data[i]!
  return trim(out)
}

/** 고른 곳의 둘레를 선분 [x1, y1, x2, y2, …]으로 준다. 이어지는 선은 하나로 묶는다 */
export function outline(mask: Mask | null): number[] {
  const out: number[] = []
  if (!mask) return out
  const { width, height, data, x: ox, y: oy } = mask
  let above = new Uint8Array(width)
  let row = new Uint8Array(width)
  const from = new Int32Array(width + 1).fill(-1)
  for (let y = 0; y <= height; y++) {
    if (y < height) for (let x = 0; x < width; x++) row[x] = data[y * width + x]! >= EDGE ? 1 : 0
    else row.fill(0)
    let start = -1
    for (let x = 0; x <= width; x++) {
      const edge = x < width && above[x] !== row[x]
      if (edge && start < 0) start = x
      else if (!edge && start >= 0) {
        out.push(ox + start, oy + y, ox + x, oy + y)
        start = -1
      }
    }
    let left = 0
    for (let x = 0; x <= width; x++) {
      const value = x < width ? row[x]! : 0
      const edge = y < height && left !== value
      if (edge && from[x]! < 0) from[x] = y
      else if (!edge && from[x]! >= 0) {
        out.push(ox + x, oy + from[x]!, ox + x, oy + y)
        from[x] = -1
      }
      left = value
    }
    const swap = above
    above = row
    row = swap
  }
  return out
}

/** 색이 비슷한 점을 고른다. seed가 있으면 거기서 이어진 곳만, 없으면 그림 전체에서 고른다 */
export function fromColor(
  pixels: Uint8ClampedArray, w: number, h: number, color: ArrayLike<number>, tolerance: number, seed: { x: number; y: number } | null
): Mask | null {
  const [r, g, b, a] = [color[0]!, color[1]!, color[2]!, color[3]!]
  const t = Math.max(0, tolerance)
  const same = (i: number): boolean => {
    const k = i * 4
    return Math.abs(pixels[k]! - r) <= t && Math.abs(pixels[k + 1]! - g) <= t && Math.abs(pixels[k + 2]! - b) <= t && Math.abs(pixels[k + 3]! - a) <= t
  }
  const mask = createMask(0, 0, w, h)
  const { data } = mask
  if (!seed) {
    for (let i = 0; i < data.length; i++) if (same(i)) data[i] = 255
    return trim(mask)
  }
  const sx = Math.floor(seed.x)
  const sy = Math.floor(seed.y)
  if (sx < 0 || sy < 0 || sx >= w || sy >= h || !same(sy * w + sx)) return null
  // 한 줄씩 채운다
  const stack = [sx, sy]
  while (stack.length) {
    const y = stack.pop()!
    const x = stack.pop()!
    const row = y * w
    if (data[row + x] !== 0) continue
    let left = x
    while (left > 0 && data[row + left - 1] === 0 && same(row + left - 1)) left--
    let right = x
    while (right < w - 1 && data[row + right + 1] === 0 && same(row + right + 1)) right++
    data.fill(255, row + left, row + right + 1)
    for (let ny = y - 1; ny <= y + 1; ny += 2) {
      if (ny < 0 || ny >= h) continue
      const near = ny * w
      let inside = false
      for (let nx = left; nx <= right; nx++) {
        const ok = data[near + nx] === 0 && same(near + nx)
        if (ok && !inside) stack.push(nx, ny)
        inside = ok
      }
    }
  }
  return trim(mask)
}

const padded = (m: Mask, by: number, w: number, h: number): Omit<Mask, 'data'> | null => clipRect(m.x - by, m.y - by, m.width + by * 2, m.height + by * 2, w, h)

function boxBlur(data: Uint8Array, width: number, height: number, radius: number, passes: number): void {
  const size = radius * 2 + 1
  const line = new Uint8Array(Math.max(width, height))
  const run = (offset: number, step: number, n: number): void => {
    for (let i = 0; i < n; i++) line[i] = data[offset + i * step]!
    let sum = 0
    for (let i = 0; i < radius && i < n; i++) sum += line[i]!
    for (let i = 0; i < n; i++) {
      if (i + radius < n) sum += line[i + radius]!
      if (i - radius - 1 >= 0) sum -= line[i - radius - 1]!
      data[offset + i * step] = Math.round(sum / size)
    }
  }
  for (let pass = 0; pass < passes; pass++) {
    for (let y = 0; y < height; y++) run(y * width, 1, width)
    for (let x = 0; x < width; x++) run(x, width, height)
  }
}
/** 가장자리를 부드럽게 */
export function feather(mask: Mask | null, by: number, w: number, h: number): Mask | null {
  const radius = Math.max(0, Math.round(by))
  if (!mask || !radius) return mask
  // 상자 흐림 세 번. 상자의 반지름이 k이면 분산은 k(k+1)이다
  const k = Math.max(1, Math.round((Math.sqrt(1 + radius * radius) - 1) / 2))
  const r = padded(mask, k * 3, w, h)
  if (!r) return null
  const out = crop(mask, r.x, r.y, r.width, r.height)
  boxBlur(out.data, out.width, out.height, k, 3)
  return trim(out)
}

/** 0인 점까지 거리의 제곱(Felzenszwalb, Huttenlocher) */
function distances(grid: Float64Array, width: number, height: number): void {
  const length = Math.max(width, height)
  const f = new Float64Array(length)
  const d = new Float64Array(length)
  const v = new Int32Array(length)
  const z = new Float64Array(length + 1)
  const cross = (q: number, k: number): number => (f[q]! + q * q - (f[v[k]!]! + v[k]! * v[k]!)) / (2 * q - 2 * v[k]!)
  const one = (n: number): void => {
    let k = 0
    v[0] = 0
    z[0] = -Infinity
    z[1] = Infinity
    for (let q = 1; q < n; q++) {
      if (f[q] === Infinity) continue
      if (f[v[k]!] === Infinity) {
        v[k] = q
        continue
      }
      let s = cross(q, k)
      while (s <= z[k]!) {
        k--
        s = cross(q, k)
      }
      k++
      v[k] = q
      z[k] = s
      z[k + 1] = Infinity
    }
    if (f[v[0]!] === Infinity) {
      for (let q = 0; q < n; q++) d[q] = Infinity
      return
    }
    k = 0
    for (let q = 0; q < n; q++) {
      while (z[k + 1]! < q) k++
      const dq = q - v[k]!
      d[q] = dq * dq + f[v[k]!]!
    }
  }
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) f[y] = grid[y * width + x]!
    one(height)
    for (let y = 0; y < height; y++) grid[y * width + x] = d[y]!
  }
  for (let y = 0; y < height; y++) {
    const row = y * width
    for (let x = 0; x < width; x++) f[x] = grid[row + x]!
    one(width)
    for (let x = 0; x < width; x++) grid[row + x] = d[x]!
  }
}
export function expand(mask: Mask | null, radius: number, w: number, h: number): Mask | null {
  if (!mask || !(radius > 0)) return mask
  const r = padded(mask, Math.ceil(radius) + 1, w, h)
  if (!r) return null
  const out = crop(mask, r.x, r.y, r.width, r.height)
  const { data } = out
  const grid = new Float64Array(data.length)
  for (let i = 0; i < data.length; i++) grid[i] = data[i]! >= EDGE ? 0 : Infinity
  distances(grid, out.width, out.height)
  for (let i = 0; i < data.length; i++) {
    const value = Math.round((radius + 1 - Math.sqrt(grid[i]!)) * 255)
    if (value > data[i]!) data[i] = Math.min(255, value)
  }
  return trim(out)
}
export function contract(mask: Mask | null, radius: number, w: number, h: number): Mask | null {
  if (!mask || !(radius > 0)) return mask
  const out = crop(mask, mask.x - 1, mask.y - 1, mask.width + 2, mask.height + 2)
  const { width, height, data } = out
  const grid = new Float64Array(data.length)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      const off = out.x + x < 0 || out.y + y < 0 || out.x + x >= w || out.y + y >= h
      grid[i] = data[i]! < EDGE || off ? 0 : Infinity
      if (off) data[i] = 0
    }
  }
  distances(grid, width, height)
  for (let i = 0; i < data.length; i++) {
    if (data[i] === 0) continue
    const value = Math.round((Math.sqrt(grid[i]!) - radius) * 255)
    if (value < data[i]!) data[i] = Math.max(0, value)
  }
  return trim(out)
}
/** 점 단위로 옮긴다. 그림 밖으로 나간 곳은 사라진다 */
export function shifted(mask: Mask | null, dx: number, dy: number, w: number, h: number): Mask | null {
  if (!mask) return null
  const moved = createMask(mask.x + Math.round(dx), mask.y + Math.round(dy), mask.width, mask.height, mask.data)
  const r = clipRect(moved.x, moved.y, moved.width, moved.height, w, h)
  return r && trim(crop(moved, r.x, r.y, r.width, r.height))
}
