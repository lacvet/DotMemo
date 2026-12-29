/** 글과 도형 레이어. 저장한 뒤에도 다시 고칠 수 있다 */
import { type Draft, type Layer as Mark, normal } from '../../../common/annotate/model'
import { titleOf } from '../../../common/annotate/kinds'
import { insert, layerOf, type MarkLayer, nextId, replace } from '../../model'
import type { Desk } from '../desk'
import { covering, followed, squared } from '../hiding'
import type { Page } from './page'
import { tr } from '../../../../../../../shared/i18n'

export class Notes {
  constructor(private desk: Desk, private page: Page) {}

  async add(mark: Draft, unit: number, label: string, icon: string): Promise<void> {
    const { desk } = this
    await desk.marks.ready()
    desk.halt()
    const { doc } = desk
    const id = nextId(doc)
    const made: MarkLayer = {
      kind: 'mark', id, name: titleOf({ ...mark, id }), hidden: false, locked: false, opacity: 1, blend: 'normal', mark: { ...mark, id }, unit, turn: 0
    }
    desk.commit(insert(doc, covering(made) ? squared(made, normal(mark)) : made), label, icon)
  }
  /** 글, 색, 굵기를 고친다. 이름을 따로 짓지 않았으면 글을 따라간다 */
  set(id: number, p: Partial<Mark>, label: string, icon: string): void {
    const { desk } = this
    desk.halt()
    const l = layerOf(desk.doc, id)
    if (l?.kind !== 'mark') return
    if (l.locked) throw new Error(tr('잠근 레이어입니다. 레이어 목록에서 잠금을 풀어 주세요.'))
    if (Object.entries(p).every(([k, v]) => l.mark[k as keyof Mark] === v)) return
    const mark = { ...l.mark, ...p }
    const name = followed(l, mark)
    desk.commit(replace(desk.doc, id, () => ({ ...l, mark, name })), label, icon)
  }
  /** 점으로 바꾼다. 붓과 효과를 쓸 수 있지만 글은 다시 고칠 수 없다 */
  flatten(id: number): void {
    const { desk } = this
    desk.halt()
    const { doc } = desk
    const l = layerOf(doc, id)
    if (l?.kind !== 'mark') return
    const next = covering(l) ? this.page.burnt(doc, (x) => x.id === id) : replace(doc, id, () => this.page.dots(doc, l))
    desk.commit(next, tr('그림으로 바꾸기'), 'image')
  }
}
