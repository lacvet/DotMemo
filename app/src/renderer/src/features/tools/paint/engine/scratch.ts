/** 끄는 동안 타일마다 하나씩 되풀이해 쓰는 캔버스 */
import { type Ctx, type Grid, make, originOf, TILE } from './tiles'

export class Scratch {
  private all = new Map<number, Ctx>()

  constructor(private grid: Grid) {}
  /** 비운 캔버스에 그린다. g는 문서 좌표에 맞춰져 있다 */
  tile(k: number, gpu: boolean, draw: (g: Ctx) => void): OffscreenCanvas {
    let g = this.all.get(k)
    if (!g) this.all.set(k, (g = make(TILE, TILE, !gpu)))
    const { x, y } = originOf(this.grid, k)
    g.save()
    g.clearRect(0, 0, TILE, TILE)
    g.beginPath()
    g.rect(0, 0, Math.min(TILE, this.grid.w - x), Math.min(TILE, this.grid.h - y))
    g.clip()
    g.translate(-x, -y)
    draw(g)
    g.restore()
    return g.canvas
  }
  free(): void {
    for (const g of this.all.values()) g.canvas.width = 0
    this.all.clear()
  }
}
