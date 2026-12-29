/** 배경 지우기. 네 모서리와 이어진 비슷한 색을 고르고, 누른 곳을 더하거나 뺀다 */
import { type PixelLayer, replace, withTiles } from '../../model'
import { combine, fromColor, type Mask, valueAt } from '../../vendor/selection-mask'
import type { Desk } from '../desk'
import { sheetOf } from '../lift'
import { selOf } from '../session'
import { stretch } from '../sheets'
import type { SelState } from '../state'
import { joined, make, originOf, sealed, TILE, type Tile } from '../tiles'
import { tr } from '../../../../../../../shared/i18n'

export interface CutState {
  sel: SelState | null
  /** 지울 곳이 그림에서 차지하는 만큼 0~1 */
  share: number
}
export interface Spot {
  x: number
  y: number
  /** 빼는 점 */
  off: boolean
}
/** 모서리에서 이만큼 안쪽을 본다. 사진의 맨 끝 점은 옅거나 어두운 때가 있다 */
const INSET = 3
/** 지운 가장자리를 이만큼 흐려 계단이 보이지 않게 한다 */
const SOFT = 0.7
const PAD = 4

export class Cut {
  private on: { l: PixelLayer<Tile>; dots: ImageData; mask: Mask | null } | null = null

  constructor(private desk: Desk) {
    desk.onHalt(() => { this.on = null })
  }
  open(tolerance: number): CutState {
    const { desk } = this
    desk.halt()
    const l = desk.paintable(tr('글과 도형에는 지울 배경이 없습니다. 레이어 목록에서 그림 레이어를 고르세요.'))
    if (!l.tiles.size) throw new Error(tr('빈 레이어입니다. 그림이 있는 레이어를 고르세요.'))
    const { grid } = desk.session.comp
    const g = joined(grid, l.tiles)
    this.on = { l, dots: g.getImageData(0, 0, grid.w, grid.h), mask: null }
    g.canvas.width = 0
    return this.pick(tolerance, [])
  }
  pick(tolerance: number, spots: readonly Spot[]): CutState {
    const { on } = this
    if (!on) return { sel: null, share: 0 }
    const { data, width: w, height: h } = on.dots
    const from = (x: number, y: number): Mask | null => {
      const i = (y * w + x) * 4
      return fromColor(data, w, h, data.slice(i, i + 4), tolerance, { x, y })
    }
    let mask: Mask | null = null
    const [right, bottom] = [Math.max(0, w - 1 - INSET), Math.max(0, h - 1 - INSET)]
    for (const [x, y] of [[Math.min(INSET, right), Math.min(INSET, bottom)], [right, Math.min(INSET, bottom)],
      [Math.min(INSET, right), bottom], [right, bottom]
    ] as const) {
      // 이미 고른 곳이면 다시 채우지 않는다
      if (!valueAt(mask, x, y)) mask = combine(mask, from(x, y), 'add')
    }
    for (const { x, y, off } of spots) mask = combine(mask, from(Math.floor(x), Math.floor(y)), off ? 'subtract' : 'add')
    if (this.desk.doc.sel) mask = combine(mask, this.desk.doc.sel, 'intersect')
    on.mask = mask
    return { sel: selOf(mask), share: mask ? mask.data.reduce((n, v) => n + (v ? 1 : 0), 0) / (w * h) : 0 }
  }
  apply(): void {
    const { desk, on } = this
    if (!on?.mask) throw new Error(tr('지울 곳이 없습니다. 허용 오차를 올리거나 지울 곳을 누르세요.'))
    const { l, mask } = on
    const { grid } = desk.session.comp
    const soft = softened(mask, grid.w, grid.h)
    const changed = new Map<number, Tile | null>()
    for (const [k, t] of l.tiles) {
      const o = originOf(grid, k)
      const g = make(TILE, TILE)
      g.drawImage(t.canvas, 0, 0)
      g.globalCompositeOperation = 'destination-out'
      g.drawImage(soft, -o.x - PAD, -o.y - PAD)
      changed.set(k, sealed(g))
    }
    soft.width = 0
    desk.halt()
    desk.commit(replace(desk.doc, l.id, () => ({ ...l, tiles: withTiles(l.tiles, changed) })), tr('배경 지우기'), 'eraser')
  }
}
/** 그림의 가장자리는 옅어지지 않게 밖으로 늘여 흐린다. 둘레에 PAD만큼 넓은 그림을 돌려준다 */
function softened(m: Mask, w: number, h: number): OffscreenCanvas {
  const g = make(w + PAD * 2, h + PAD * 2)
  g.drawImage(sheetOf(m), m.x + PAD, m.y + PAD)
  stretch(g, { x: PAD, y: PAD, w, h })
  const out = make(g.canvas.width, g.canvas.height)
  out.filter = `blur(${SOFT}px)`
  out.drawImage(g.canvas, 0, 0)
  g.canvas.width = 0
  return out.canvas
}
