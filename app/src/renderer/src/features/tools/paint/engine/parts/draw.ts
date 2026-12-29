/** 긋기. 부를 때마다 바로 화면에 그린다 */
import { layerOf, replace, withTiles } from '../../model'
import type { Desk } from '../desk'
import { type Dirty, type Move, type Pen, Stroke } from '../stroke'

/** 긋는 것이 이보다 오래 걸리면 화면마다 한 번씩 모아서 그린다 */
const SLOW = 7

export class Draw {
  private stroke: Stroke | null = null
  private pending: Move[] = []
  private slow = false
  private frame = 0

  constructor(private desk: Desk) {
    desk.onHalt(() => {
      this.stroke = null
      this.pending = []
    })
  }
  begin(pen: Pen, first: Move): void {
    this.desk.halt()
    const { doc, comp } = this.desk.session
    const l = this.desk.paintable()
    this.stroke = new Stroke(comp.grid, l, doc.sel, pen)
    comp.touch({ id: l.id, tile: this.stroke.tile })
    this.slow = false
    this.move([first])
  }
  move(moves: Move[]): void {
    if (!this.stroke) return
    this.pending.push(...moves)
    if (!this.slow) this.flush()
    else if (!this.frame) {
      this.frame = requestAnimationFrame(() => {
        this.frame = 0
        this.flush()
      })
    }
  }
  end(label: string, icon: string): void {
    const s = this.stroke
    if (!s) return
    this.flush()
    this.wash(s.finish())
    this.stroke = null
    const { doc, comp } = this.desk.session
    const { id } = comp.live!
    const tiles = s.sealed()
    const l = layerOf(doc, id)
    // 빈 곳을 지우는 것처럼 바뀐 것이 없으면 목록에 남기지 않는다
    if (l?.kind !== 'pixels' || [...tiles].every(([k, t]) => !t && !l.tiles.has(k))) comp.touch(null)
    else this.desk.commit(replace(doc, id, () => ({ ...l, tiles: withTiles(l.tiles, tiles) })), label, icon, tiles.keys())
  }
  private flush(): void {
    if (!this.stroke || !this.pending.length) return
    const at = performance.now()
    const moves = this.pending
    this.pending = []
    this.wash(this.stroke.add(moves))
    this.slow = performance.now() - at > SLOW
  }
  /** 바뀐 네모만 합쳐 바로 화면에 놓는다. 합치기는 메모리에서 한다. 작은 네모는 이쪽이 빠르다 */
  private wash(dirty: Dirty): void {
    const { desk } = this
    const { comp } = desk.session
    const seen = new Set(desk.stage.tiles(comp.grid))
    for (const [k, area] of dirty) {
      const image = comp.tile(k, { soft: true, area })
      // 곧 화면 전체를 다시 그릴 참이면 거기에 맡긴다
      if (seen.has(k) && !desk.drawing) desk.stage.spot(comp.grid, k, image, area)
    }
  }
}
