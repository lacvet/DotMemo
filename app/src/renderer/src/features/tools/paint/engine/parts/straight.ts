/** 원근 바로잡기. 네 점 안의 그림을 펴서 새 그림으로 만든다 */
import type { Layer } from '../../model'
import { flatSize, isConvex, type Quad, rectQuad, solve, warpInto } from '../../quad'
import type { Desk } from '../desk'
import { everyTile, gridOf, joined, make, originOf, sealed, TILE, type Tile } from '../tiles'
import type { Page } from './page'
import { tr } from '../../../../../../../shared/i18n'

export class Straight {
  constructor(private desk: Desk, private page: Page) {}

  /** 숨긴 레이어까지 모두 함께 편다. 글과 도형은 점으로 바뀐다 */
  async run(quad: Quad): Promise<void> {
    const { desk, page } = this
    desk.halt()
    if (!isConvex(quad)) throw new Error(tr('네 점이 엇갈렸습니다. 종이의 네 모서리에 하나씩 맞추세요.'))
    const from = desk.doc
    const { w, h } = flatSize(quad, from)
    desk.check(w, h, from.layers.length)
    const m = solve(rectQuad(0, 0, w, h), quad)
    if (!m) throw new Error(tr('네 점이 너무 가깝습니다. 종이의 네 모서리에 하나씩 맞추세요.'))
    const doc = page.burnt(from)
    const grid = gridOf(doc.w, doc.h)
    const to = gridOf(w, h)
    const keys = everyTile(to)
    const work = desk.long(tr('원근 바로잡기'))
    try {
      const layers: Layer<Tile>[] = []
      let done = 0
      for (const l of doc.layers) {
        const p = page.dots(doc, l)
        const g = joined(grid, p.tiles)
        const src = g.getImageData(0, 0, doc.w, doc.h)
        g.canvas.width = 0
        const tiles = new Map<number, Tile>()
        for (const k of keys) {
          const o = originOf(to, k)
          const out = new ImageData(Math.min(TILE, w - o.x), Math.min(TILE, h - o.y))
          warpInto(out, o.x, o.y, src, m)
          const t = make(TILE, TILE)
          t.putImageData(out, 0, 0)
          const made = sealed(t)
          if (made) tiles.set(k, made)
          if (++done % 6 === 0) await work.step(done / keys.length / doc.layers.length)
        }
        layers.push({ ...p, tiles })
      }
      desk.commit({ ...doc, w, h, layers, sel: null }, tr('원근 바로잡기'), 'scan')
    } finally {
      work.end()
    }
  }
}
