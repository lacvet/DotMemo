/** 레이어 파일과 이어 하기의 글: 적은 그대로 돌아오고, 깨졌거나 모르는 것은 쓰지 않는다 */
import { describe, expect, it, vi } from 'vitest'
import { unpack as unpackMarks } from '../../../../src/renderer/src/features/tools/common/annotate/pack'
import type { Layer as Mark } from '../../../../src/renderer/src/features/tools/common/annotate/model'
import { draftOf, fromDraft, pack, tilesIn, unpack, versionOf } from '../../../../src/renderer/src/features/tools/paint/file'
import { BASE_NAME, layerFrom, marksOf } from '../../../../src/renderer/src/features/tools/paint/marks-file'
import { type Doc, docOf, insert, type Layer, pixels, tilesOf } from '../../../../src/renderer/src/features/tools/paint/model'

/** 시험에서는 글 한 조각이 타일이다 */
const part = (t: string): Uint8Array<ArrayBuffer> => new TextEncoder().encode(t)
const text = (p: Uint8Array): string => new TextDecoder().decode(p)
const mark: Mark = { id: 9, kind: 'text', x: 10, y: 20, w: 0, h: 0, ink: '#111113', size: 1, text: '비밀 "글"\n둘째 줄', mono: true }
const doc = (): Doc<string> => {
  const base = docOf(1300, 700, pixels(1, BASE_NAME, new Map([[0, 'a'], [1, 'b'], [5, 'a']])))
  const two = insert(base, { ...pixels<string>(2, '레이어 2', new Map([[3, 'c']])), opacity: 0.4, blend: 'multiply', hidden: true })
  return { ...insert(two, { ...layerFrom(mark, 3, 1.3), turn: 0.5, locked: true }), active: 2 }
}
const packed = (d = doc()): Uint8Array<ArrayBuffer> => {
  const tiles = [...new Set(tilesOf(d))]
  return pack(d, tiles, tiles.map(part))
}
const quietly = <R>(f: () => R): R => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  try {
    return f()
  } finally {
    warn.mockRestore()
  }
}

describe('레이어 파일', () => {
  it('적은 그대로 돌아오고, 같은 타일은 한 번만 담는다', () => {
    const all = packed()
    expect(versionOf(all)).toBe(2)
    expect(unpack(all, text)).toEqual(doc())
    expect(text(all).split('}').at(-1)).toBe('abc')
  })
  it('예전 주석 창은 읽지 않고 합친 그림을 연다', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(await unpackMarks(packed())).toBeNull()
    warn.mockRestore()
  })
  it('어디에서 잘려도, 모르는 것이 있어도 쓰지 않는다', () => {
    const all = packed()
    quietly(() => {
      for (let n = 0; n < all.length; n++) expect(unpack(all.slice(0, n), text), `${n}`).toBeNull()
      expect(unpack(Uint8Array.from([...all, 0]), text)).toBeNull()
      const swap = (from: string, to: string): Uint8Array<ArrayBuffer> => {
        const end = 4 + new DataView(all.buffer).getUint32(0)
        const head = part(text(all.subarray(4, end)).replace(from, to))
        const out = new Uint8Array(4 + head.length + all.length - end)
        new DataView(out.buffer).setUint32(0, head.length)
        out.set(head, 4)
        out.set(all.subarray(end), 4 + head.length)
        return out
      }
      expect(unpack(swap('"v":2', '"v":2'), text)).toEqual(doc())
      for (const [from, to] of [
        ['"v":2', '"v":3'], ['"active":2', '"active":7'], ['"id":2', '"id":1'], ['[3,2]', '[3,9]'],
      ['[3,2]', '[99,2]'], ['multiply', 'glow'], ['"kind":"text"', '"kind":"picture"'],
        ['"width":1300', '"width":130000'], ['"opacity":0.4', '"opacity":4'], ['"turn":0.5', '"turn":0.5,"more":1']
      ] as const) expect(unpack(swap(from, to), text), `${from} → ${to}`).toBeNull()
    })
    expect(versionOf(new Uint8Array(2))).toBeNull()
  })
})
describe('이어 하기의 글', () => {
  it('타일의 번호로 적고 되살린다. 가린 것을 굳혔다는 표시도 남는다', () => {
    const d = { ...doc(), gone: true }
    const at = new Map([['a', 11], ['b', 12], ['c', 40]])
    const json = draftOf(d, (t) => at.get(t)!)
    expect(tilesIn(json).toSorted((a, b) => a - b)).toEqual([11, 12, 40])
    const back = new Map([...at].map(([t, n]) => [n, t]))
    expect(fromDraft(json, (n) => back.get(n))).toEqual(d)
    expect(() => fromDraft(json, () => undefined)).toThrow('조각')
  })
})
describe('주석 창과 주고받기', () => {
  const marks: Mark[] = [
    { ...mark, name: '제목', opacity: 0.5 }, { id: 4, kind: 'cover', x: 0, y: 0, w: 5, h: 5, ink: '#111113', size: 1, group: 1 },
    { id: 5, kind: 'arrow', x: 1, y: 2, w: -30, h: 4, ink: '#e5484d', size: 2, group: 1, hidden: true, locked: true }
  ]
  const base = docOf<string>(100, 80, pixels(1, BASE_NAME, new Map([[0, 'a']])))
  const over = (d: Doc<string>, list: readonly Layer<string>[]): Doc<string> => ({ ...d, layers: [...d.layers, ...list] })
  const from = (unit = 1.5): Layer<string>[] => marks.map((m, i) => layerFrom(m, i + 2, unit))
  it('다녀와도 같은 주석이다', () => {
    const got = marksOf(over(base, from()))!
    expect(got.unit).toBe(1.5)
    expect(got.base).toBe(base.layers[0])
    expect(got.marks).toEqual(marks.map((m, i) => ({ ...m, id: i + 2 })))
  })
  it('주석 창이 모르는 것이 있으면 그림 편집의 파일로 적는다', () => {
    const [a, b, c] = from() as [Layer<string>, Layer<string>, Layer<string>]
    expect(marksOf(base)).toBeNull()
    const odd = [
      [a, { ...b, blend: 'multiply' as const }], [a, { ...b, turn: 1 }], [a, pixels<string>(9, '레이어')], [a, { ...b, unit: 2 }], [{ ...a, opacity: 0 }]
    ]
    for (const list of odd) {
      expect(marksOf(over(base, list as Layer<string>[]))).toBeNull()
    }
    for (const p of [{ hidden: true }, { locked: true }, { opacity: 0.9 }, { name: '사진' }]) {
      expect(marksOf(over({ ...base, layers: [{ ...base.layers[0]!, ...p }] }, [a])), JSON.stringify(p)).toBeNull()
    }
    // 흩어진 묶음은 푼다
    expect(marksOf(over(base, [b, a, c]))!.marks.map((m) => m.group)).toEqual([undefined, undefined, undefined])
  })
})
