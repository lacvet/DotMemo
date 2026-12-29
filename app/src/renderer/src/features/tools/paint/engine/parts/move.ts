/** 고른 것이나 레이어를 옮기고 키우고 돌린다. 테두리만 옮길 수도 있다 */
import type { Box } from '../../../common/annotate/model'
import { type Doc, layerOf, type MarkLayer, replace } from '../../model'
import { type Pose, poseOf } from '../../pose'
import type { Desk } from '../desk'
import { covering } from '../hiding'
import { Lift, inkBox, movedMask } from '../lift'
import { boxOf } from '../mask'
import { Scratch } from '../scratch'
import type { Tile } from '../tiles'
import { tr } from '../../../../../../../shared/i18n'

/** 화면에 손잡이를 놓을 자리. even이면 비율을 지켜서만 커진다 */
export interface Handles {
  pose: Pose
  even: boolean
  /** 돌릴 수 있다. 가리기는 늘 반듯한 네모다 */
  turns?: boolean
}
type Held =
  | { type: 'pixels'; id: number; lift: Lift; box: Box; sel: Doc<Tile>['sel'] }
  | { type: 'mark'; id: number; mark: MarkLayer; box: Box }

export class Move {
  private held: Held | null = null
  /** 놓은 자리와 그때의 문서. 이어서 끌면 처음에 들어 올린 것에서 다시 그린다 */
  private rested: { doc: Doc<Tile>; pose: Pose } | null = null
  private scratch: Scratch | null = null
  private pose: Pose | null = null

  constructor(private desk: Desk) {
    desk.onHalt(() => {
      this.pose = null
      this.scratch?.free()
      this.scratch = null
    })
    desk.onRest(() => this.forget())
  }
  /** 고른 것이 있으면 그 둘레, 없으면 레이어의 둘레. 잡을 것이 없으면 null */
  handles(edge: boolean): Handles | null {
    const { desk } = this
    if (!desk.now) return null
    const { doc } = desk
    if (!edge && this.rested?.doc === doc) {
      const mark = this.held?.type === 'mark' ? this.held.mark : null
      return { pose: mark ? desk.marks.pose(layerOf(doc) as MarkLayer) : this.rested.pose, ...this.kindOf(mark) }
    }
    if (edge || doc.sel) return doc.sel && { pose: poseOf(boxOf(doc.sel)), even: false }
    const l = layerOf(doc)!
    if (l.hidden || l.locked) return null
    if (l.kind === 'mark') return { pose: desk.marks.pose(l), ...this.kindOf(l) }
    const b = inkBox(desk.session.comp.grid, l.tiles)
    return b && { pose: poseOf(b), even: false }
  }
  private kindOf = (l: MarkLayer | null): Pick<Handles, 'even' | 'turns'> =>
    ({ even: l?.mark.kind === 'text' || l?.mark.kind === 'number',
      turns: !l || !covering(l)
    })

  /** 끄는 동안. 처음 부를 때 들어 올린다 */
  to(p: Pose): void {
    const { desk } = this
    if (!this.pose) this.grab()
    this.pose = p
    const h = this.held!
    const { grid } = desk.session.comp
    const scratch = (this.scratch ??= new Scratch(grid))
    if (h.type === 'mark') {
      const mark = desk.marks.moved(h.mark, p)
      desk.preview({ id: h.id, tile: (k, gpu) => scratch.tile(k, gpu, (g) => desk.marks.draw(g, mark)), whole: (g) => desk.marks.draw(g, mark) })
      return
    }
    const { lift } = h
    desk.preview({
      id: h.id,
      tile: (k, gpu) => scratch.tile(k, gpu, (g) => {
        const t = lift.rest.get(k)
        if (t) g.drawImage(t.image(gpu), (k % grid.cols) * t.canvas.width, Math.floor(k / grid.cols) * t.canvas.height)
        lift.draw(g, p, gpu, 'low')
      }),
      whole: (g) => {
        for (const [k, t] of lift.rest) g.drawImage(t.canvas, (k % grid.cols) * t.canvas.width, Math.floor(k / grid.cols) * t.canvas.height)
        lift.draw(g, p, false, 'low')
      }
    })
  }
  end(label: string, icon: string): void {
    const { desk, held: h, pose: p } = this
    if (!h || !p) return
    const { doc } = desk
    const next = h.type === 'mark' ? replace(doc, h.id, () => desk.marks.moved(h.mark, p)) : {
      ...replace(doc, h.id, (l) => (l.kind === 'pixels' ? { ...l, tiles: h.lift.settle(p) } : l)),
      sel: h.sel && movedMask(h.sel, h.box, p, doc.w, doc.h)
    }
    desk.commit(next, label, icon)
    this.rested = { doc: desk.doc, pose: p }
    this.pose = null
    this.scratch?.free()
    this.scratch = null
  }
  /** 테두리만. 그림은 그대로 둔다 */
  edge(p: Pose, label: string): void {
    const { desk } = this
    const { doc } = desk
    if (!doc.sel) return
    desk.halt()
    desk.commit({ ...doc, sel: movedMask(doc.sel, boxOf(doc.sel), p, doc.w, doc.h) }, label, 'move-edge')
  }
  /** 화살표 키로 조금씩 */
  nudge(dx: number, dy: number, edge: boolean): void {
    if (this.pose) return
    const at = this.handles(edge)?.pose
    if (!at) return
    const p = { ...at, x: at.x + dx, y: at.y + dy }
    if (edge) this.edge(p, tr('테두리 옮기기'))
    else {
      this.to(p)
      this.end(tr('옮기기'), 'move')
    }
  }
  private grab(): void {
    const { desk } = this
    desk.halt()
    const { doc } = desk
    if (this.held && this.rested?.doc === doc) return
    this.drop()
    const l = desk.editable()
    if (l.kind === 'mark') {
      this.held = { type: 'mark', id: l.id, mark: l, box: desk.marks.box(l) }
      return
    }
    const lift = Lift.of(doc, l, desk.gpu)
    if (!lift) throw new Error(tr('빈 레이어라 옮길 것이 없습니다.'))
    this.held = { type: 'pixels', id: l.id, lift, box: lift.box, sel: doc.sel }
  }
  private drop(): void {
    if (this.held?.type === 'pixels') this.held.lift.free()
    this.held = null
    this.rested = null
  }
  /** 다른 것을 고쳤으면 들고 있던 조각을 버린다 */
  private forget(): void {
    if (!this.pose && this.rested && this.rested.doc !== this.desk.now?.doc) this.drop()
  }
}
