/** 레이어 목록에서 하는 일 */
import { freeName, indexOf, insert, layerOf, type LayerPatch, moveTo, nextId, patch, pixels, remove } from '../../model'
import type { Desk } from '../desk'
import { hides } from '../hiding'
import { flat, mergedDown } from '../merge'
import type { Page } from './page'
import { tr } from '../../../../../../../shared/i18n'

export class Layers {
  constructor(private desk: Desk, private page: Page) {}

  pick(id: number): void {
    const { doc } = this.desk
    if (doc.active === id || indexOf(doc, id) < 0) return
    this.desk.halt()
    this.desk.amend({ ...this.desk.doc, active: id })
  }
  add(): void {
    this.desk.halt()
    const { doc } = this.desk
    this.desk.commit(insert(doc, pixels(nextId(doc), freeName(doc, tr('레이어')))), tr('새 레이어'), 'plus')
  }
  drop(id: number): void {
    this.change((doc) => remove(doc, id), tr('레이어 지우기'), 'trash')
  }
  copy(id: number): void {
    this.change((doc) => {
      const l = layerOf(doc, id)
      return l ? insert(doc, { ...l, id: nextId(doc), name: tr('{name} 사본', { name: l.name }) }, indexOf(doc, id) + 1) : doc
    }, tr('레이어 복제'), 'copy')
  }
  /** 아래에서부터 센 자리로 옮긴다 */
  shift(id: number, to: number): void {
    this.change((doc) => moveTo(doc, id, to), tr('레이어 순서'), 'layers')
  }
  patch(id: number, p: LayerPatch, label: string, icon: string): void {
    this.change((doc) => {
      const l = layerOf(doc, id)
      if (l && hides(l) && (p.opacity !== undefined || p.blend)) throw new Error(tr('가리기에는 섞기와 투명도를 쓰지 않습니다. 비쳐 보이면 가린 것이 아닙니다.'))
      const same = !l || Object.entries(p).every(([k, v]) => l[k as keyof LayerPatch] === v)
      return same ? doc : patch(doc, id, p)
    }, label, icon)
  }
  /** 투명도를 끌거나 섞기를 훑는 동안 비춰 본다. 정하면 patch를, 그만두면 null을 부른다 */
  peek(id: number, how: Pick<LayerPatch, 'opacity' | 'blend'> | null): void {
    const { desk } = this
    if (how) desk.preview({ id, ...how })
    else if (desk.session.comp.live) desk.endPreview()
  }
  mergeDown(id: number): void {
    this.change((all) => {
      const at = indexOf(all, id)
      if (at < 1) return all
      const pair = [id, all.layers[at - 1]!.id]
      const doc = this.page.burnt(all, (l) => pair.includes(l.id))
      const now = indexOf(doc, id)
      return doc.layers.length < all.layers.length || now < 1 ? doc : mergedDown(doc, now, this.desk.source)
    }, tr('아래와 합치기'), 'merge')
  }
  flatten(): void {
    this.change((doc) => (doc.layers.length > 1 ? flat(this.page.burnt(doc), this.desk.source) : doc), tr('모두 합치기'), 'merge')
  }
  private change(make: (doc: Desk['doc']) => Desk['doc'], label: string, icon: string): void {
    this.desk.halt()
    const { doc } = this.desk
    const next = make(doc)
    if (next !== doc) this.desk.commit(next, label, icon)
  }
}
