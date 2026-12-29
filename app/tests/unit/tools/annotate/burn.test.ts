/** 가린 자리에 원래 점이 남지 않는지 본다 */
import { describe, expect, it } from 'vitest'
import { blurs, burn, cellOf, cropOf, hides, outward } from '../../../../src/renderer/src/features/tools/common/annotate/burn'
import type { Box, Doc } from '../../../../src/renderer/src/features/tools/common/annotate/model'
import { split } from '../../../../src/renderer/src/features/tools/common/annotate/split'
import type { Pixels } from '../../../../src/renderer/src/features/tools/common/picture'
import { at, board, docOf as doc, ENV, H, layer as shape, picture, W } from './kit'

/** 저장할 때처럼 굳힐 것을 골라 굳힌 그림 */
function burned(source: Pixels, d: Doc): Pixels {
  const on = board(source)
  burn(on, split(d, W, H, ENV).burned, d)
  return on.out
}
const cropped = (crop: Box, ...list: Parameters<typeof doc>): Doc => ({ ...doc(...list), crop })
/** secret만 다른 두 그림에서 네모 밖은 같게 맞춘다 */
function pair(b: Box): [Pixels, Pixels] {
  const a = picture()
  const c = picture()
  const other = picture(101)
  for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) c.data.set(at(other, x, y), (y * W + x) * 4)
  return [a, c]
}

describe('가리기', () => {
  it('가린 자리는 한 점도 빠짐없이 정한 색이 되고, 밖은 그대로다', () => {
    const src = picture()
    const out = burned(src, doc(shape('cover', { x: 10.4, y: 5.6, w: 30.2, h: 20.1 })))
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const covered = x >= 10 && x < 41 && y >= 5 && y < 26
        expect(at(out, x, y)).toEqual(covered ? [17, 17, 19, 255] : at(src, x, y))
      }
    }
  })
  it('가린 내용이 달라도 저장한 그림이 똑같다. 되살릴 단서가 없다', () => {
    const [a, b] = pair({ x: 20, y: 10, w: 40, h: 30 })
    expect(a.data).not.toEqual(b.data)
    const d = doc(shape('cover', { x: 20, y: 10, w: 40, h: 30 }))
    expect(burned(a, d).data).toEqual(burned(b, d).data)
  })
  it('비치는 그림도 완전히 덮는다', () => {
    const src = picture()
    for (let i = 3; i < src.data.length; i += 4) src.data[i] = 40
    expect(at(burned(src, doc(shape('cover', { x: 0, y: 0, w: 10, h: 10 }))), 5, 5)).toEqual([17, 17, 19, 255])
  })
  it('모자이크와 겹치면 차례와 상관없이 단색이 남는다', () => {
    const [cover, mosaic] = [shape('cover', { x: 20, y: 20, w: 20, h: 20 }), shape('mosaic', { x: 10, y: 10, w: 50, h: 50 })]
    for (const d of [doc(cover, mosaic), doc(mosaic, cover)]) expect(at(burned(picture(), d), 30, 30)).toEqual([17, 17, 19, 255])
  })
  it('그림 밖으로 걸친 자리와 뒤집힌 네모도 덮는다', () => {
    const out = burned(picture(), doc(shape('cover', { x: 130, y: 90, w: -30, h: -30 })))
    expect(at(out, 100, 60)).toEqual([17, 17, 19, 255])
    expect(at(out, W - 1, H - 1)).toEqual([17, 17, 19, 255])
    expect(outward({ x: 200, y: 200, w: 5, h: 5 }, W, H)).toBeNull()
  })
  it('원래 그림의 자료는 바꾸지 않는다', () => {
    const src = picture()
    burned(src, doc(shape('cover', { x: 0, y: 0, w: W, h: H })))
    expect(src.data).toEqual(picture().data)
  })
})

describe('모자이크', () => {
  const b = { x: 10, y: 10, w: 60, h: 40 }
  it('칸마다 한 색이고 색은 여덟 단계뿐이다', () => {
    const out = burned(picture(), doc(shape('mosaic', b)))
    const cell = cellOf(b, 1)
    expect(cell).toBe(20)
    for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) {
      const first = at(out, b.x + Math.floor((x - b.x) / cell) * cell, b.y + Math.floor((y - b.y) / cell) * cell)
      expect(at(out, x, y)).toEqual(first)
      for (const v of first.slice(0, 3)) expect(v % 32 === 0 || v === 255).toBe(true)
    }
  })
  it('씨앗이 같으면 다시 그려도 같다', () => {
    const d = doc(shape('mosaic', b))
    expect(burned(picture(), d).data).toEqual(burned(picture(), d).data)
  })
  it('가리거나 잘라 낼 점은 옆에 보이는 칸의 색에 섞이지 않는다', () => {
    const secret = { x: 0, y: 0, w: 50, h: H }
    const [a, c] = pair(secret)
    const wide = shape('mosaic', { x: 0, y: 0, w: 100, h: 40 })
    const covered = doc(shape('cover', secret, { id: 2 }), wide)
    expect(burned(a, covered).data).toEqual(burned(c, covered).data)
    // 잘라 낼 곳은 달라도 된다. 남길 곳이 똑같아야 한다
    const cut = cropped({ x: 50, y: 0, w: 70, h: H }, wide)
    const [p, q] = [burned(a, cut), burned(c, cut)]
    for (let y = 0; y < H; y++) for (let x = 50; x < W; x++) expect(at(p, x, y)).toEqual(at(q, x, y))
    // 가리지 않은 칸은 그대로 모자이크다
    expect(at(burned(a, covered), 70, 10)).toEqual(at(burned(a, doc(wide)), 70, 10))
  })
  it('아주 얇거나 작은 자리도 원래 점을 남기지 않는다', () => {
    const src = picture()
    const out = burned(src, doc(shape('mosaic', { x: 5, y: 5, w: 0.5, h: 30 })))
    expect(new Set(Array.from({ length: 20 }, (_, i) => at(out, 5, 5 + i).join())).size).toBe(1)
  })
})

describe('원래 그림을 지울지', () => {
  it('자르거나 가리면 그렇고, 화살표만 달면 아니다', () => {
    const b = { x: 10, y: 10, w: 20, h: 20 }
    expect(hides(doc(shape('arrow', b), shape('marker', b)), W, H)).toBe(false)
    for (const kind of ['cover', 'mosaic'] as const) expect(hides(doc(shape(kind, b)), W, H)).toBe(true)
    expect(hides(cropped(b), W, H)).toBe(true)
    expect([blurs(doc(shape('mosaic', b)), W, H), blurs(doc(shape('cover', b)), W, H)]).toEqual([true, false])
  })
  it('그림 밖에 있어 아무것도 바꾸지 않으면 아니다', () => {
    const out = { x: W + 10, y: 0, w: 20, h: 20 }
    expect(hides(doc(shape('cover', out)), W, H)).toBe(false)
    expect(hides(cropped(out), W, H)).toBe(false)
  })
})

describe('자를 자리', () => {
  it('남길 곳 밖의 점이 한 줄도 들어오지 않게 안쪽으로 잡는다', () => {
    expect(cropOf(cropped({ x: 10.4, y: 4.2, w: 20, h: 10 }), W, H)).toEqual({ x: 11, y: 5, w: 19, h: 9 })
    expect(cropOf(cropped({ x: -10, y: -10, w: 500, h: 500 }), W, H)).toEqual({ x: 0, y: 0, w: W, h: H })
    expect(cropOf(cropped({ x: 5.2, y: 5.2, w: 0.5, h: 0.5 }), W, H)).toBeNull()
  })
})
