/**
 * 저장할 때 바탕에 굳힐 레이어와 다시 고칠 수 있게 남길 레이어를 가른다.
 * 가리기 아래에 깔린 레이어를 남기면 레이어 자료에서 가린 내용이 되살아나므로, 겹치는 것은 함께 굳힌다.
 */
import { cropOf } from './burn'
import { boundsOf, type Env, KINDS } from './kinds'
import { type Box, type Doc, type Layer, meets, normal, within } from './model'

export interface Split {
  /** 바탕에 굳힐 것. 아래에서 위로 */
  burned: readonly Layer[]
  /** 레이어로 남길 것 */
  rest: readonly Layer[]
  /** 굳힐 수도 남길 수도 없어 지우는 것: 가린 곳과 겹치는 숨긴 레이어, 가린 레이어와 내용이 같은 숨긴 레이어, 잘라 낸 곳에 있던 레이어 */
  lost: readonly Layer[]
}
/** 조금이라도 닿을 수 있으면 겹친 것으로 본다. 더 굳히는 쪽이 새는 쪽보다 낫다 */
const SLACK = 2
/** 숨긴 복제본에 가린 내용이 그대로 들어 있는지. 보이는 복제본은 그림에 드러나 있으니 사용자가 안다 */
const isTwin = (a: Layer, b: Layer): boolean => (a.picture ? a.picture === b.picture : !!a.text && a.text === b.text)
const grow = (b: Box): Box => ({ x: b.x - SLACK, y: b.y - SLACK, w: b.w + 2 * SLACK, h: b.h + 2 * SLACK })

export function split(doc: Doc, width: number, height: number, env: Env): Split {
  const all = { x: 0, y: 0, w: width, h: height }
  const area = cropOf(doc, width, height)
  // 비추기는 여럿이 한 번에 그려진다. 맨 아래 것의 차례를 따른다
  const veil = doc.layers.find((l) => KINDS[l.kind].veil && !l.hidden)
  // 잘라 낸 곳만 비추던 것은 지우면 그림이 밝아지므로 굳힌다
  const lit = area !== null && doc.layers.some((l) => KINDS[l.kind].veil && !l.hidden && !meets(grow(boundsOf(l, env)), area))
  const [burned, lost] = [new Set<Layer>(), new Set<Layer>()]
  const above: Box[] = []
  const covers: Box[] = []
  for (const l of doc.layers.toReversed()) {
    const spec = KINDS[l.kind]
    const place = grow(spec.hides ? normal(l) : boundsOf(l, env))
    if (l.hidden) {
      if (covers.some((c) => meets(c, place)) || (area && !within(place, area))) lost.add(l)
      continue
    }
    if (spec.veil) {
      if (l !== veil || !(above.length || lit)) continue
      above.push(all)
      for (const x of doc.layers) if (KINDS[x.kind].veil && !x.hidden) burned.add(x)
      continue
    }
    if (spec.hides) {
      covers.push(place)
    } else if (area && !meets(place, area)) {
      // 잘라 낸 곳에만 있던 레이어. 자른 그림에는 보이지 않는다
      lost.add(l)
      continue
    } else if (!(area && !within(place, area)) && !above.some((b) => meets(b, place))) continue
    burned.add(l)
    above.push(place)
  }
  // 일부라도 가리거나 잘라 낸 레이어. 가리기보다 위에 있는 것은 가려지지 않는다
  const concealed = [...burned, ...lost].filter((l) => {
    if (l.hidden || KINDS[l.kind].hides || KINDS[l.kind].veil) return false
    const place = grow(boundsOf(l, env))
    return (area && !within(place, area)) || doc.layers.some((c, i) => KINDS[c.kind].hides && i > doc.layers.indexOf(l) && meets(grow(normal(c)), place))
  })
  for (const l of doc.layers) if (l.hidden && concealed.some((x) => isTwin(x, l))) lost.add(l)
  const pick = (set: ReadonlySet<Layer>): Layer[] => doc.layers.filter((l) => set.has(l))
  return { burned: pick(burned), lost: pick(lost), rest: doc.layers.filter((l) => !burned.has(l) && !lost.has(l)) }
}
