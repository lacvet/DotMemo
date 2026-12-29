import { describe, expect, it } from 'vitest'
import { bind, blocks, duplicate, isBound, moveTo, shift, unbind, whole } from '../../../../src/renderer/src/features/tools/common/annotate/list'
import type { Doc } from '../../../../src/renderer/src/features/tools/common/annotate/model'
import { docOf, layer } from './kit'

const B = { x: 0, y: 0, w: 10, h: 10 }
const four = (): Doc => docOf(layer('box', B), layer('box', B), layer('box', B), layer('number', B, { n: 3 }))
const ids = (d: Doc): number[] => d.layers.map((l) => l.id)

describe('차례', () => {
  it('한 칸씩 옮기고 끝에서는 그대로다', () => {
    expect(ids(shift(four(), [2], 1))).toEqual([1, 3, 2, 4])
    expect(ids(shift(four(), [2], -1))).toEqual([2, 1, 3, 4])
    const d = four()
    expect(shift(d, [4], 1)).toBe(d)
    expect(shift(d, [1], -1)).toBe(d)
  })
  it('함께 고른 것끼리의 차례는 지킨다', () => {
    expect(ids(shift(four(), [1, 2], 1))).toEqual([3, 1, 2, 4])
    expect(ids(shift(four(), [3, 4], 1))).toEqual([1, 2, 3, 4])
    expect(ids(shift(four(), [2, 4], 1))).toEqual([1, 3, 2, 4])
  })
  it('끌어 놓은 자리로 옮긴다', () => {
    expect(ids(moveTo(four(), 1, 3))).toEqual([2, 3, 1, 4])
    expect(ids(moveTo(four(), 4, 1))).toEqual([4, 1, 2, 3])
  })
})
describe('묶기', () => {
  it('떨어져 있던 것도 맨 위의 자리에 모인다', () => {
    const d = bind(four(), [1, 3])
    expect(ids(d)).toEqual([2, 1, 3, 4])
    expect(blocks(d.layers).map((b) => b.length)).toEqual([1, 2, 1])
    expect(whole(d, [1])).toEqual([1, 3])
    expect([isBound(d, [3]), isBound(d, [2])]).toEqual([true, false])
  })
  it('묶은 것은 함께 옮기고, 다른 것이 사이에 끼지 않는다', () => {
    const d = bind(four(), [1, 2])
    expect(ids(shift(d, [1], 1))).toEqual([3, 1, 2, 4])
    expect(ids(shift(d, [3], -1))).toEqual([3, 1, 2, 4])
    expect(ids(moveTo(d, 4, 2))).toEqual([4, 1, 2, 3])
  })
  it('묶은 것끼리 다시 묶으면 하나가 되고, 풀면 저마다 움직인다', () => {
    const d = bind(bind(bind(four(), [1, 2]), [3, 4]), [2, 3])
    expect(blocks(d.layers)).toHaveLength(1)
    expect(blocks(unbind(d, [1]).layers)).toHaveLength(4)
    const one = four()
    expect(bind(one, [1])).toBe(one)
  })
})
describe('복제', () => {
  it('바로 위에 조금 어긋나게 두고, 번호는 다음 번호가 된다', () => {
    const { doc, ids: made } = duplicate(four(), [4], () => 1)
    expect(made).toEqual([5])
    expect(doc.layers.at(-1)).toMatchObject({ id: 5, n: 4, x: 12, y: 12 })
    expect(ids(duplicate(four(), [1], () => 1).doc)).toEqual([1, 5, 2, 3, 4])
  })
  it('묶은 것을 복제하면 새 묶음이 되어 원래 묶음 위에 놓인다', () => {
    const { doc, ids: made } = duplicate(bind(four(), [1, 2]), [1], () => 1)
    expect(ids(doc)).toEqual([1, 2, 5, 6, 3, 4])
    expect(whole(doc, [5])).toEqual(made)
    expect(whole(doc, [1])).toEqual([1, 2])
  })
  it('모자이크는 색을 다시 흩뜨린다', () => {
    const { doc } = duplicate(docOf(layer('mosaic', B)), [1], () => 99)
    expect(doc.layers.map((l) => l.seed)).toEqual([7, 99])
  })
})
