/** 이어 붙이기. 다른 그림은 합친 모습 그대로 새 레이어가 되고, 연 그림의 레이어는 다시 고칠 수 있게 남는다 */
import { type JoinOptions, placesOf } from '../../joint'
import { insert, nameFor, nextId, pixels } from '../../model'
import type { Desk } from '../desk'
import { flat } from '../merge'
import { gridOf, joined, render, tilesIn } from '../tiles'
import type { Page } from './page'
import type { Read } from './read'
import { tr } from '../../../../../../../shared/i18n'

export class Join {
  constructor(private desk: Desk, private page: Page, private read: Read) {}

  /** 판에 보일 작은 모습과 제 크기 */
  look(file: number, most: number): { image: ImageBitmap; w: number; h: number } | null {
    const s = this.desk.sessions.get(file)
    return s ? { image: this.read.small(most * 2, file), w: s.doc.w, h: s.doc.h } : null
  }
  /** files는 놓을 차례다. 지금 그림도 들어 있다. ink는 사이와 남는 곳의 색이고, null이면 비워 둔다 */
  run(files: readonly number[], o: JoinOptions, ink: string | null): void {
    const { desk } = this
    desk.halt()
    const list = files.flatMap((id) => desk.sessions.get(id) ?? [])
    const base = list.indexOf(desk.session)
    if (base < 0 || list.length < 2) throw new Error(tr('이어 붙일 그림을 하나 넘게 고르세요.'))
    const { boxes, w, h } = placesOf(list.map((s) => s.doc), base, o)
    desk.check(w, h, desk.doc.layers.length + list.length)
    const at = boxes[base]!
    let doc = this.page.cut(desk.doc, { x: -at.x, y: -at.y, w, h })
    const grid = gridOf(w, h)
    for (const [i, s] of list.entries()) {
      if (i === base) continue
      const b = boxes[i]!
      const l = flat(this.page.burnt(s.doc), desk.source).layers[0]!
      const g = joined(gridOf(s.doc.w, s.doc.h), l.kind === 'pixels' ? l.tiles : new Map())
      const tiles = render(grid, (q) => {
        q.imageSmoothingQuality = 'high'
        q.drawImage(g.canvas, b.x, b.y, b.w, b.h)
      }, tilesIn(grid, b))
      g.canvas.width = 0
      const name = s.name.replace(/\.\w+$/, '')
      doc = insert(doc, pixels(nextId(doc), nameFor(doc, name), tiles), doc.layers.length)
    }
    const { active } = doc
    if (ink) {
      const tiles = render(grid, (g) => {
        g.fillStyle = ink
        g.fillRect(0, 0, w, h)
        for (const b of boxes) g.clearRect(b.x, b.y, b.w, b.h)
      })
      if (tiles.size) doc = { ...insert(doc, pixels(nextId(doc), tr('사이'), tiles), 0), active }
    }
    desk.commit({ ...doc, sel: null }, tr('이어 붙이기'), 'columns-2')
  }
}
