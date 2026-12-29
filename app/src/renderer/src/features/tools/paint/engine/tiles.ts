/**
 * 그림을 512×512 타일로 나누어 둔다. 한 번 문서에 들어간 타일은 다시 그리지 않는다. 고칠 때는 새 타일을 만든다.
 * 원본은 메모리 캔버스다. GPU 프로세스가 죽으면 GPU 캔버스의 점이 사라지므로 GPU에는 보여 줄 사본만 둔다
 */
import type { Box } from '../../common/annotate/model'
import type { Tiles } from '../model'
import { tr } from '../../../../../../shared/i18n'

export const TILE = 512
export type Ctx = OffscreenCanvasRenderingContext2D
/** soft면 메모리에, 아니면 GPU에 둔다(GPU가 없으면 메모리에 놓인다) */
export function make(w: number, h: number, soft = true): Ctx {
  const g = new OffscreenCanvas(Math.max(1, w), Math.max(1, h)).getContext('2d', soft ? { willReadFrequently: true } : {})
  if (!g) throw new Error(tr('그림을 그릴 메모리가 모자랍니다. 다른 그림을 닫고 다시 해 보세요.'))
  return g
}

export interface Grid {
  w: number
  h: number
  cols: number
  rows: number
}
export const gridOf = (w: number, h: number): Grid => ({ w, h, cols: Math.ceil(w / TILE), rows: Math.ceil(h / TILE) })
export const originOf = (g: Grid, k: number): { x: number; y: number } => ({ x: (k % g.cols) * TILE, y: Math.floor(k / g.cols) * TILE })
export const everyTile = (g: Grid): number[] => Array.from({ length: g.cols * g.rows }, (_, k) => k)
/** 네모에 걸친 타일의 자리 */
export function tilesIn(g: Grid, b: Box): number[] {
  const out: number[] = []
  const right = Math.min(g.cols - 1, Math.floor((b.x + b.w - 0.001) / TILE))
  const bottom = Math.min(g.rows - 1, Math.floor((b.y + b.h - 0.001) / TILE))
  for (let r = Math.max(0, Math.floor(b.y / TILE)); r <= bottom; r++) {
    for (let c = Math.max(0, Math.floor(b.x / TILE)); c <= right; c++) out.push(r * g.cols + c)
  }
  return out
}

let seq = 0
export class Tile {
  /** 같은 번호면 같은 점이다 */
  readonly id = ++seq
  /** 줄여 둔 것. 되돌리기 목록에만 있는 타일은 이것만 남는다 */
  packed: Blob | null = null
  /** 메모리에 두지 않고 이어 하기 파일에서 읽어 오는 길 */
  away: (() => Promise<Blob>) | null = null
  private raw: OffscreenCanvas | null
  private copy: Ctx | null = null
  static count = 0

  constructor(canvas: OffscreenCanvas | null, packed: Blob | null = null) {
    this.raw = canvas
    this.packed = packed
    if (canvas) Tile.count++
  }
  /** 다시 볼 수 있는지. 어느 문서에도 없어 버린 타일은 아니다 */
  get alive(): boolean {
    return !!(this.raw ?? this.packed ?? this.away)
  }
  get ready(): boolean {
    return this.raw !== null
  }
  get canvas(): OffscreenCanvas {
    if (!this.raw) throw new Error(tr('아직 풀지 않은 타일입니다.'))
    return this.raw
  }
  /** 합칠 때 쓰는 그림 */
  image(gpu: boolean): OffscreenCanvas {
    if (!gpu) return this.canvas
    if (!this.copy) {
      this.copy = make(TILE, TILE, false)
      this.copy.drawImage(this.canvas, 0, 0)
    }
    return this.copy.canvas
  }
  dropCopy(): void {
    if (this.copy) this.copy.canvas.width = 0
    this.copy = null
  }
  /** 날것을 버린다. 줄여 둔 것이 있으면 다시 풀 수 있다 */
  drop(): void {
    this.dropCopy()
    if (!this.raw) return
    this.raw.width = 0
    this.raw = null
    Tile.count--
  }
  /** 점을 하나도 바꾸지 않고 줄인다 */
  async pack(by: (c: OffscreenCanvas) => Promise<Blob>): Promise<Blob> {
    return (this.packed ??= await (this.raw ? by(this.raw) : this.away!()))
  }
  async unpack(): Promise<void> {
    if (this.raw) return
    // 미리 곱하게 두면 반투명한 점의 색이 틀어진다
    const image = await createImageBitmap(this.packed ?? (await this.away!()), { premultiplyAlpha: 'none' })
    if (this.raw) return image.close()
    const g = make(TILE, TILE)
    g.drawImage(image, 0, 0)
    image.close()
    this.raw = g.canvas
    Tile.count++
  }
}

const isEmpty = (g: Ctx): boolean => new Uint32Array(g.getImageData(0, 0, TILE, TILE).data.buffer).every((v) => v === 0)
/** 빈 타일은 두지 않는다 */
export const sealed = (g: Ctx): Tile | null => (isEmpty(g) ? null : new Tile(g.canvas))

/** 그림 밖에는 그려지지 않는 빈 타일. 밖에 남은 점은 보이지 않다가 바탕을 넓히면 드러난다 */
export function inside(grid: Grid, k: number): Ctx {
  const { x, y } = originOf(grid, k)
  const g = make(TILE, TILE)
  g.beginPath()
  g.rect(0, 0, Math.min(TILE, grid.w - x), Math.min(TILE, grid.h - y))
  g.clip()
  return g
}
/** 타일마다 그려서 새 타일을 만든다. g는 문서 좌표에 맞춰져 있고 그림 밖은 그려지지 않는다 */
export function render(grid: Grid, draw: (g: Ctx, k: number) => void, only: readonly number[] = everyTile(grid)): Map<number, Tile> {
  const out = new Map<number, Tile>()
  for (const k of only) {
    const { x, y } = originOf(grid, k)
    const g = inside(grid, k)
    g.translate(-x, -y)
    draw(g, k)
    const t = sealed(g)
    if (t) out.set(k, t)
  }
  return out
}
/** 문서 좌표에 맞춘 g에 타일을 그린다 */
export function drawTiles(g: Ctx, grid: Grid, tiles: Tiles<Tile>, area?: Box): void {
  for (const k of area ? tilesIn(grid, area) : tiles.keys()) {
    const t = tiles.get(k)
    const { x, y } = originOf(grid, k)
    if (t) g.drawImage(t.canvas, x, y)
  }
}
/** 네모만큼 이어 붙인 그림 */
export function joined(grid: Grid, tiles: Tiles<Tile>, area: Box = { x: 0, y: 0, w: grid.w, h: grid.h }): Ctx {
  const g = make(area.w, area.h)
  g.translate(-area.x, -area.y)
  drawTiles(g, grid, tiles, area)
  g.setTransform(1, 0, 0, 1, 0, 0)
  return g
}
