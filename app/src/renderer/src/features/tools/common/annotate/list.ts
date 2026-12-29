/** 레이어 목록의 차례, 묶기, 복제. 묶은 것은 늘 이어져 있고 함께 움직인다 */
import { change, type Doc, type Layer, nextId, nextNumber } from './model'

/** 묶은 것을 한 덩어리로 본 목록. 차례는 아래에서 위로 */
export function blocks(layers: readonly Layer[]): Layer[][] {
  const out: Layer[][] = []
  for (const l of layers) {
    const last = out.at(-1)
    if (l.group !== undefined && last && last[0]!.group === l.group) last.push(l)
    else out.push([l])
  }
  return out
}
/** 하나를 고르면 함께 묶은 것도 고른다 */
export function whole(d: Doc, ids: readonly number[]): number[] {
  const groups = new Set(d.layers.filter((l) => ids.includes(l.id) && l.group !== undefined).map((l) => l.group))
  return d.layers.filter((l) => ids.includes(l.id) || groups.has(l.group)).map((l) => l.id)
}
const has = (block: readonly Layer[], ids: readonly number[]): boolean => block.some((l) => ids.includes(l.id))
const joined = (d: Doc, list: readonly Layer[][]): Doc => {
  const layers = list.flat()
  return layers.every((l, i) => l === d.layers[i]) ? d : { ...d, layers }
}
/** 고른 것을 한 칸 위나 아래로 옮긴다. 함께 고른 것끼리의 차례는 바뀌지 않는다 */
export function shift(d: Doc, ids: readonly number[], by: 1 | -1): Doc {
  const list = blocks(d.layers)
  if (by < 0) list.reverse()
  for (let i = list.length - 2; i >= 0; i--) {
    if (has(list[i]!, ids) && !has(list[i + 1]!, ids)) [list[i], list[i + 1]] = [list[i + 1]!, list[i]!]
  }
  if (by < 0) list.reverse()
  return joined(d, list)
}
/** 덩어리 하나를 다른 덩어리의 자리로 옮긴다. 끌어 놓을 때 쓴다 */
export function moveTo(d: Doc, id: number, over: number): Doc {
  const list = blocks(d.layers)
  const from = list.findIndex((b) => has(b, [id]))
  const to = list.findIndex((b) => has(b, [over]))
  if (from < 0 || to < 0 || from === to) return d
  list.splice(to, 0, ...list.splice(from, 1))
  return joined(d, list)
}
/** 맨 위에 있던 것의 자리에 모은다 */
export function bind(d: Doc, ids: readonly number[]): Doc {
  const all = whole(d, ids)
  if (all.length < 2) return d
  const group = 1 + Math.max(0, ...d.layers.map((l) => l.group ?? 0))
  const mine = d.layers.filter((l) => all.includes(l.id)).map((l) => ({ ...l, group }))
  const at = d.layers.findLastIndex((l) => all.includes(l.id))
  return { ...d, layers: [...d.layers.slice(0, at).filter((l) => !all.includes(l.id)), ...mine, ...d.layers.slice(at + 1)] }
}
export const unbind = (d: Doc, ids: readonly number[]): Doc => change(d, whole(d, ids), { group: undefined })
export const isBound = (d: Doc, ids: readonly number[]): boolean => d.layers.some((l) => ids.includes(l.id) && l.group !== undefined)

/** 고른 것 바로 위에 똑같이 하나 더 둔다. 번호는 다음 번호가 된다 */
export function duplicate(d: Doc, ids: readonly number[], seed: () => number): { doc: Doc; ids: number[] } {
  const all = whole(d, ids)
  let [id, n] = [nextId(d), nextNumber(d)]
  let group = 1 + Math.max(0, ...d.layers.map((l) => l.group ?? 0))
  const groups = new Map<number, number>()
  const copies = d.layers.filter((l) => all.includes(l.id)).map((l): Layer => {
    if (l.group !== undefined && !groups.has(l.group)) groups.set(l.group, group++)
    return {
      ...l, id: id++, x: l.x + 12 * d.unit, y: l.y + 12 * d.unit,
      ...(l.group !== undefined && { group: groups.get(l.group)! }), ...(l.n !== undefined && { n: n++ }), ...(l.seed !== undefined && { seed: seed() })
    }
  })
  if (!copies.length) return { doc: d, ids: [] }
  // 묶은 것의 한가운데에 끼어들지 않도록 덩어리가 끝난 자리에 둔다
  const list = blocks(d.layers)
  const at = list.findLastIndex((b) => has(b, all))
  return { doc: { ...d, layers: [...list.slice(0, at + 1).flat(), ...copies, ...list.slice(at + 1).flat()] }, ids: copies.map((l) => l.id) }
}
