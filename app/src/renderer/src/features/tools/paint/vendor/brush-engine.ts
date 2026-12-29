/*
 * 붓. miniPaint 5.0.1의 src/js/libs/brush-engine.js와 retouch.js의 get_dab_strength를 TypeScript로 옮겼다.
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
 * 바꾼 것: 타입을 붙이고, 투명도를 필압으로 바꾸는 부분과 add_capsule을 뺐다. 자국의 그림은 OffscreenCanvas로 만든다.
 */

/** size는 그 자리에서 붓의 지름이다 */
export interface Dab {
  x: number
  y: number
  size: number
}

/** 필압을 굵기의 배수로 바꾼다. 보통 세기(0.5)가 1이다 */
export class Pressure {
  private value: number | null = null

  add(type: string, pressure: number): number {
    // 필압이 없는 기기는 늘 0, 0.5, 1을 준다. 펜을 떼는 순간의 1도 믿지 않는다
    if (type !== 'mouse' && pressure > 0 && pressure < 1 && (pressure !== 0.5 || this.value !== null)) this.value = pressure
    return this.value === null ? 1 : Math.max(0.02, this.value * 2)
  }
}
/** 흔들림 줄이기. 붓이 length만큼 뒤에서 끌려온다 */
export class Stabilizer {
  private pointer: Dab | null = null
  private brush: Dab | null = null

  constructor(private length: number) {}

  add(point: Dab): Dab[] {
    const from = this.pointer
    this.pointer = point
    if (!from || !(this.length > 0)) {
      this.brush = point
      return [point]
    }
    const distance = Math.hypot(point.x - from.x, point.y - from.y)
    if (distance === 0) return []
    const { length } = this
    const lagX = ((point.x - from.x) / distance) * length
    const lagY = ((point.y - from.y) / distance) * length
    const offX = this.brush!.x - from.x + lagX
    const offY = this.brush!.y - from.y + lagY
    const count = Math.min(200, Math.ceil(distance / Math.max(1, length / 4)))
    const out: Dab[] = []
    for (let i = 1; i <= count; i++) {
      const t = i / count
      const decay = Math.exp((-distance * t) / length)
      out.push({
        x: from.x + (point.x - from.x) * t - lagX + offX * decay, y: from.y + (point.y - from.y) * t - lagY + offY * decay,
        size: from.size + (point.size - from.size) * t
      })
    }
    this.brush = out.at(-1)!
    return out
  }
  /** 뗄 때 남은 거리를 마저 간다 */
  finish(): Dab[] {
    if (!this.pointer || this.brush === this.pointer) return []
    this.brush = this.pointer
    return [this.pointer]
  }
}
/** 점과 점 사이를 부드러운 곡선으로 잇는다 */
export class Curve {
  private last: Dab | null = null
  private end: Dab | null = null

  constructor(private tolerance = 0.05) {}

  add(point: Dab): Dab[] {
    const control = this.last
    this.last = point
    if (!control) {
      this.end = point
      return [point]
    }
    const from = this.end!
    const to = { x: (control.x + point.x) / 2, y: (control.y + point.y) / 2, size: (control.size + point.size) / 2 }
    this.end = to
    const bend = Math.hypot(from.x - 2 * control.x + to.x, from.y - 2 * control.y + to.y) / 4
    const count = Math.min(50, Math.max(1, Math.ceil(Math.sqrt(bend / this.tolerance))))
    const out: Dab[] = []
    for (let i = 1; i < count; i++) {
      const t = i / count
      const [a, b, c] = [(1 - t) * (1 - t), 2 * t * (1 - t), t * t]
      out.push({
        x: from.x * a + control.x * b + to.x * c, y: from.y * a + control.y * b + to.y * c, size: from.size * a + control.size * b + to.size * c
      })
    }
    out.push(to)
    return out
  }
  tail(): Dab[] {
    return !this.last || this.last === this.end ? [] : [this.last]
  }
}
/** 길을 따라 같은 간격으로 붓 자국을 놓는다 */
export class DabWalker {
  private last: Dab | null = null
  private left = 0

  constructor(private spacing: number, private least = 1) {}

  add(point: Dab): Dab[] {
    const from = this.last
    this.last = point
    if (!from) {
      this.left = this.gap(point.size)
      return [point]
    }
    const length = Math.hypot(point.x - from.x, point.y - from.y)
    let at = 0
    const out: Dab[] = []
    while (this.left <= length - at) {
      at += this.left
      const t = at / length
      const size = from.size + (point.size - from.size) * t
      out.push({ x: from.x + (point.x - from.x) * t, y: from.y + (point.y - from.y) * t, size })
      this.left = this.gap(size)
    }
    this.left -= length - at
    return out
  }
  private gap(size: number): number {
    return Math.max(this.least, size * this.spacing)
  }
}

function strength(distance: number, hardness: number): number {
  if (distance >= 1) return 0
  if (distance <= hardness) return 1
  const t = (1 - distance) / (1 - hardness)
  return t * t * (3 - 2 * t)
}
interface Sprite {
  canvas: OffscreenCanvas
  radius: number
}
const MAX_SPRITES = 60
const MAX_RADIUS = 512
const sprites = new Map<string, Sprite>()

function spriteOf(size: number, hard: number, color: string): Sprite {
  const radius = Math.min(MAX_RADIUS, 2 ** (Math.ceil(Math.log2(Math.max(0.5, size)) * 2) / 2))
  const key = `${radius}|${hard}|${color}`
  const known = sprites.get(key)
  if (known) return known
  // 가장자리는 적어도 한 점은 부드럽다
  const hardness = Math.max(0, Math.min(hard, 1 - 1 / Math.max(1, radius)))
  const side = Math.ceil(radius + 1) * 2
  const canvas = new OffscreenCanvas(side, side)
  const g = canvas.getContext('2d', { willReadFrequently: true })!
  const image = g.createImageData(side, side)
  const [r, gr, b] = [1, 3, 5].map((i) => Number.parseInt(color.slice(i, i + 2), 16) || 0) as [number, number, number]
  const samples = radius < 16 ? 4 : 1
  for (let y = 0, i = 0; y < side; y++) {
    for (let x = 0; x < side; x++, i += 4) {
      let sum = 0
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          sum += strength(Math.hypot(x + (sx + 0.5) / samples - side / 2, y + (sy + 0.5) / samples - side / 2) / radius, hardness)
        }
      }
      image.data[i] = r
      image.data[i + 1] = gr
      image.data[i + 2] = b
      image.data[i + 3] = Math.round((sum / (samples * samples)) * 255)
    }
  }
  g.putImageData(image, 0, 0)
  if (sprites.size >= MAX_SPRITES) sprites.delete(sprites.keys().next().value!)
  const sprite = { canvas, radius }
  sprites.set(key, sprite)
  return sprite
}
export function drawDab(g: OffscreenCanvasRenderingContext2D, dab: Dab, hardness: number, color: string): void {
  const radius = dab.size / 2
  if (hardness >= 1) {
    g.fillStyle = color
    g.beginPath()
    g.arc(dab.x, dab.y, radius, 0, Math.PI * 2)
    g.fill()
    return
  }
  const sprite = spriteOf(radius, hardness, color)
  const side = (sprite.canvas.width * radius) / sprite.radius
  g.drawImage(sprite.canvas, dab.x - side / 2, dab.y - side / 2, side, side)
}
