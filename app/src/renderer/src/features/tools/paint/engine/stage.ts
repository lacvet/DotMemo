/** 합친 타일을 화면의 캔버스에 놓는다. 좌표는 캔버스의 점이다(화면 배율을 곱한 값) */
import type { Box } from '../../common/annotate/model'
import { type Ctx, type Grid, make, originOf, TILE, tilesIn } from './tiles'

export interface View {
  /** 그림의 점 하나가 캔버스의 점 몇 개인지 */
  z: number
  /** 그림의 왼쪽 위가 놓이는 자리 */
  x: number
  y: number
}
/** 테마의 색. 화면에서 읽어 넘긴다 */
export interface Tint {
  back: string
  /** 바탕에 찍는 옅은 점 */
  dot: string
  /** 비치는 곳의 바둑판 */
  light: string
  dark: string
  line: string
  shadow: string
}
/** 바탕의 점 사이. stage.module.css의 .unfold와 같다 */
const GAP = 22
/** 그림자의 폭 */
const SOFT = 20
/** 이 배율부터는 점을 네모로 또렷이 보인다 */
const CRISP = 2

export class Stage {
  readonly g: Ctx
  private board: CanvasPattern | null = null
  private mat: CanvasPattern | null = null
  private shade: Ctx | null = null
  view: View = { z: 1, x: 0, y: 0 }

  constructor(readonly canvas: OffscreenCanvas, gpu: boolean, private tint: Tint, private scale: number) {
    this.g = canvas.getContext('2d', gpu ? { alpha: false } : { alpha: false, willReadFrequently: true })!
  }
  size(w: number, h: number, scale: number): void {
    this.canvas.width = Math.max(1, w)
    this.canvas.height = Math.max(1, h)
    if (scale !== this.scale) this.board = this.mat = this.shade = null
    this.scale = scale
  }
  paint(tint: Tint): void {
    this.tint = tint
    this.board = this.mat = this.shade = null
  }
  /** 화면에 보이는 그림의 네모 */
  visible(grid: Grid): Box {
    const { z, x, y } = this.view
    const [left, top] = [Math.max(0, -x / z), Math.max(0, -y / z)]
    return { x: left, y: top, w: Math.min(grid.w, (this.canvas.width - x) / z) - left, h: Math.min(grid.h, (this.canvas.height - y) / z) - top }
  }
  /** 바탕. 점은 그림과 함께 움직인다. hole은 곧 덮을 곳이라 비워 둔다 */
  blank(hole?: Box): void {
    const { g } = this
    if (!this.mat) {
      const c = Math.round(GAP * this.scale)
      const t = make(c, c)
      t.fillStyle = this.tint.back
      t.fillRect(0, 0, c, c)
      t.fillStyle = this.tint.dot
      t.beginPath()
      t.arc(c / 2, c / 2, this.scale, 0, Math.PI * 2)
      t.fill()
      this.mat = g.createPattern(t.canvas, 'repeat')!
    }
    for (const b of around(this.canvas.width, this.canvas.height, hole)) this.tiled(this.mat, b)
  }
  /** 바탕과 그림자, 바둑판까지 모두 다시 그린다. 그림은 draw가 그린다 */
  page(grid: Grid, draw: () => void): void {
    const p = this.rect({ x: 0, y: 0, w: grid.w, h: grid.h })
    this.blank(p)
    this.dropShadow(p)
    this.checker(p)
    draw()
    const { g } = this
    g.strokeStyle = this.tint.line
    g.lineWidth = 1
    g.strokeRect(p.x - 0.5, p.y - 0.5, p.w + 1, p.h + 1)
  }
  /** 타일 하나를 놓는다. 자리를 캔버스의 점에 맞추므로 타일 사이에 틈이 보이지 않는다 */
  tile(grid: Grid, k: number, image: OffscreenCanvas): void {
    const o = originOf(grid, k)
    const [w, h] = [Math.min(TILE, grid.w - o.x), Math.min(TILE, grid.h - o.y)]
    const d = this.rect({ ...o, w, h })
    this.smooth()
    this.g.drawImage(image, 0, 0, w, h, d.x, d.y, d.w, d.h)
  }
  /** 타일 자리를 바둑판으로 되돌린다 */
  clean(grid: Grid, k: number): void {
    const o = originOf(grid, k)
    this.checker(this.rect({ ...o, w: Math.min(TILE, grid.w - o.x), h: Math.min(TILE, grid.h - o.y) }))
  }
  /** 이미 그린 화면에서 타일 하나의 한 부분만 바꾼다 */
  spot(grid: Grid, k: number, image: OffscreenCanvas, area: Box): void {
    const { g } = this
    const o = originOf(grid, k)
    const { z, x, y } = this.view
    // 늘이거나 줄일 때 옆 점이 섞이므로 한 점씩 넓게 잡는다
    const [left, top] = [Math.floor(x + (o.x + area.x - 1) * z) - 1, Math.floor(y + (o.y + area.y - 1) * z) - 1]
    const [right, bottom] = [Math.ceil(x + (o.x + area.x + area.w + 1) * z) + 1, Math.ceil(y + (o.y + area.y + area.h + 1) * z) + 1]
    g.save()
    g.beginPath()
    g.rect(left, top, right - left, bottom - top)
    g.clip()
    this.clean(grid, k)
    this.tile(grid, k, image)
    g.restore()
  }
  /** 작은 그림 하나로 그림 전체를 덮는다 */
  cover(grid: Grid, image: OffscreenCanvas): void {
    const d = this.rect({ x: 0, y: 0, w: grid.w, h: grid.h })
    this.g.imageSmoothingEnabled = true
    this.g.imageSmoothingQuality = 'low'
    this.g.drawImage(image, d.x, d.y, d.w, d.h)
  }
  tiles(grid: Grid): number[] {
    const b = this.visible(grid)
    return b.w > 0 && b.h > 0 ? tilesIn(grid, b) : []
  }
  private rect(b: Box): Box {
    const { z, x, y } = this.view
    const [left, top] = [Math.round(x + b.x * z), Math.round(y + b.y * z)]
    return { x: left, y: top, w: Math.max(1, Math.round(x + (b.x + b.w) * z) - left), h: Math.max(1, Math.round(y + (b.y + b.h) * z) - top) }
  }
  private smooth(): void {
    const { z } = this.view
    this.g.imageSmoothingEnabled = z < CRISP && z !== 1
    // 절반 아래로 줄일 때는 점을 건너뛰지 않게 한다
    this.g.imageSmoothingQuality = z < 0.5 ? 'medium' : 'low'
  }
  private checker(p: Box): void {
    const { g } = this
    if (!this.board) {
      const c = Math.round(11 * this.scale)
      const t = make(c * 2, c * 2)
      t.fillStyle = this.tint.light
      t.fillRect(0, 0, c * 2, c * 2)
      t.fillStyle = this.tint.dark
      t.fillRect(0, 0, c, c)
      t.fillRect(c, c, c, c)
      this.board = g.createPattern(t.canvas, 'repeat')!
    }
    this.tiled(this.board, p)
  }
  /** 무늬로 채운다. 그림의 왼쪽 위에 맞춰 놓는다 */
  private tiled(p: CanvasPattern, b: Box): void {
    p.setTransform(new DOMMatrix([1, 0, 0, 1, Math.round(this.view.x), Math.round(this.view.y)]))
    this.g.fillStyle = p
    this.g.fillRect(b.x, b.y, b.w, b.h)
  }
  /** 흐린 네모를 한 번만 만들고 아홉 조각으로 늘여 쓴다 */
  private dropShadow(p: Box): void {
    const s = Math.round(SOFT * this.scale)
    if (!this.shade) {
      this.shade = make(s * 4 + 1, s * 4 + 1)
      this.shade.filter = `blur(${s / 2}px)`
      this.shade.fillStyle = this.tint.shadow
      this.shade.fillRect(s, s, s * 2 + 1, s * 2 + 1)
    }
    const drop = Math.round(6 * this.scale)
    const c = s * 2
    const [w, h] = [Math.max(p.w, c), Math.max(p.h, c)]
    const [x, y] = [p.x - s, p.y - s + drop]
    const cols = [[0, c, x, c], [c, 1, x + c, w + s * 2 - c * 2], [c + 1, c, x + w + s * 2 - c, c]] as const
    const rows = [[0, c, y, c], [c, 1, y + c, h + s * 2 - c * 2], [c + 1, c, y + h + s * 2 - c, c]] as const
    this.g.imageSmoothingEnabled = false
    for (const [sx, sw, dx, dw] of cols) {
      for (const [sy, sh, dy, dh] of rows) if (dw > 0 && dh > 0) this.g.drawImage(this.shade.canvas, sx, sy, sw, sh, dx, dy, dw, dh)
    }
  }
}
/** w × h에서 가운데 네모를 뺀 네 조각 */
function around(w: number, h: number, hole: Box | undefined): Box[] {
  if (!hole) return [{ x: 0, y: 0, w, h }]
  const within = (v: number, most: number): number => Math.min(Math.max(v, 0), most)
  const [left, right] = [within(hole.x, w), within(hole.x + hole.w, w)]
  const [top, bottom] = [within(hole.y, h), within(hole.y + hole.h, h)]
  return [
    { x: 0, y: 0, w, h: top }, { x: 0, y: bottom, w, h: h - bottom },
    { x: 0, y: top, w: left, h: bottom - top }, { x: right, y: top, w: w - right, h: bottom - top }
  ].filter((b) => b.w > 0 && b.h > 0)
}
