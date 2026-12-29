/** 가린 내용이 레이어 자료로 새지 않는지, 겹치지 않은 것은 다시 고칠 수 있게 남는지 본다 */
import { describe, expect, it } from 'vitest'
import { boundsOf } from '../../../../src/renderer/src/features/tools/common/annotate/kinds'
import type { Doc } from '../../../../src/renderer/src/features/tools/common/annotate/model'
import { split } from '../../../../src/renderer/src/features/tools/common/annotate/split'
import { docOf, ENV, H, layer, W } from './kit'

const parts = (d: Doc): Record<'burned' | 'rest' | 'lost', number[]> => {
  const r = split(d, W, H, ENV)
  return { burned: r.burned.map((l) => l.id), rest: r.rest.map((l) => l.id), lost: r.lost.map((l) => l.id) }
}
const LEFT = { x: 5, y: 5, w: 30, h: 30 }
const RIGHT = { x: 80, y: 40, w: 30, h: 30 }

describe('굳힐 것과 남길 것', () => {
  it('가릴 것이 없으면 아무것도 굳히지 않는다', () => {
    expect(parts(docOf(layer('box', LEFT), layer('arrow', RIGHT)))).toEqual({ burned: [], rest: [1, 2], lost: [] })
  })
  it('가리기 아래에 겹친 글은 함께 굳고, 위에 있거나 떨어진 것은 남는다', () => {
    const d = docOf(layer('text', { x: 10, y: 10, w: 0, h: 0 }, { text: '비밀' }), layer('box', RIGHT), layer('cover', LEFT), layer('arrow', LEFT))
    expect(parts(d)).toEqual({ burned: [1, 3], rest: [2, 4], lost: [] })
  })
  it('굳은 것 아래에 겹친 것도 차례로 굳는다. 남기면 위로 올라와 보인다', () => {
    const [a, b, c] = [{ x: 60, y: 10, w: 40, h: 10 }, { x: 30, y: 10, w: 40, h: 10 }, { x: 5, y: 5, w: 30, h: 30 }]
    expect(parts(docOf(layer('box', a), layer('picture', b), layer('mosaic', c)))).toEqual({ burned: [1, 2, 3], rest: [], lost: [] })
    // 차례가 반대면 가리기와 겹치지 않는 a는 남는다
    expect(parts(docOf(layer('picture', b), layer('box', a), layer('mosaic', c)))).toEqual({ burned: [1, 3], rest: [2], lost: [] })
  })
  it('숨긴 레이어가 가린 곳과 겹치면 지운다. 다시 보이면 가린 내용이 드러난다', () => {
    const hidden = true
    const d = docOf(layer('picture', LEFT, { hidden }), layer('box', RIGHT, { hidden }), layer('cover', LEFT), layer('text', LEFT, { text: '위', hidden }))
    expect(parts(d)).toEqual({ burned: [3], rest: [2, 4], lost: [1] })
  })
  it('가린 레이어를 복제해 숨겨 두었으면 그것도 지운다. 그림이나 글이 통째로 들어 있다', () => {
    const hidden = true
    const picture = { image: {} as ImageBitmap, bytes: new Uint8Array([1]) }
    const d = docOf(layer('picture', LEFT, { picture }), layer('picture', RIGHT, { picture, hidden }), layer('cover', { x: 5, y: 5, w: 10, h: 10 }))
    expect(parts(d)).toEqual({ burned: [1, 3], rest: [], lost: [2] })
    // 가리기 위에 올린 그림은 가려지지 않았다
    const over = docOf(layer('cover', LEFT), layer('picture', LEFT, { picture }), layer('picture', RIGHT, { picture, hidden }))
    expect(parts(over)).toEqual({ burned: [1], rest: [2, 3], lost: [] })
    const texts = docOf(layer('text', LEFT, { text: '비밀' }), layer('text', RIGHT, { text: '비밀', hidden }), layer('text', RIGHT, { text: '제목', hidden }), layer('cover', LEFT))
    expect(parts(texts)).toEqual({ burned: [1, 4], rest: [3], lost: [2] })
  })
  it('자르면 밖에 있던 것은 지우고, 걸친 것은 굳히고, 안의 것은 남긴다', () => {
    const [across, within] = [{ x: 40, y: 20, w: 30, h: 20 }, { x: 75, y: 45, w: 20, h: 20 }]
    const list = docOf(layer('box', LEFT), layer('box', across), layer('box', within), layer('picture', { x: 100, y: 0, w: 60, h: 20 }, { hidden: true }))
    const d: Doc = { ...list, crop: { x: 60, y: 10, w: 55, h: 65 } }
    expect(parts(d)).toEqual({ burned: [2], rest: [3], lost: [1, 4] })
  })
  it('비추기는 자료가 네모뿐이라 잘라도 남고, 위에서 가리면 아래의 것과 함께 굳는다', () => {
    const lit = [layer('spot', LEFT), layer('spot', RIGHT)] as const
    expect(parts({ ...docOf(...lit), crop: { x: 20, y: 10, w: 90, h: 60 } })).toEqual({ burned: [], rest: [1, 2], lost: [] })
    // 잘라 낸 곳만 비추던 것은 이름과 자리가 남지 않게 굳힌다
    expect(parts({ ...docOf(...lit), crop: { x: 60, y: 10, w: 55, h: 65 } })).toEqual({ burned: [1, 2], rest: [], lost: [] })
    expect(parts(docOf(layer('box', { x: 50, y: 60, w: 5, h: 5 }), ...lit, layer('cover', LEFT)))).toEqual({ burned: [1, 2, 3, 4], rest: [], lost: [] })
    // 가리기 위에 비추면 비추기는 남는다
    expect(parts(docOf(layer('cover', LEFT), ...lit))).toEqual({ burned: [1], rest: [2, 3], lost: [] })
  })
  it('어떤 차례로 쌓아도 남은 자료는 그 위의 가리기와 겹치지 않는다', () => {
    let seed = 5
    const random = (n: number): number => { seed = (seed * 48271) % 2147483647; return seed % n }
    const kinds = ['box', 'text', 'picture', 'arrow', 'cover', 'mosaic', 'pen', 'measure'] as const
    for (let i = 0; i < 400; i++) {
      const d = docOf(...Array.from({ length: 6 }, () => {
        const kind = kinds[random(kinds.length)]!
        const place = { x: random(W), y: random(H), w: 5 + random(40), h: 5 + random(30) }
        return layer(kind, place, { text: '글', hidden: kind !== 'cover' && kind !== 'mosaic' && random(5) === 0 })
      }))
      const { rest } = split(d, W, H, ENV)
      for (const l of rest) {
        expect(['cover', 'mosaic']).not.toContain(l.kind)
        const above = d.layers.filter((x) => x.id > l.id && (x.kind === 'cover' || x.kind === 'mosaic'))
        // 글은 적힌 크기가 아니라 그려지는 범위로 본다
        const b = boundsOf(l, ENV)
        const inside = above.some((c) => b.x < c.x + c.w && c.x < b.x + b.w && b.y < c.y + c.h && c.y < b.y + b.h)
        expect(inside).toBe(false)
      }
    }
  })
})
