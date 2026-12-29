import { describe, expect, it } from 'vitest'
import {
  amend, begin, commit, current, docOf, freeName, goTo, insert, moveTo, nameFor, nextId, patch, pixels, remove, tilesOf, withTiles
} from '../../../../src/renderer/src/features/tools/paint/model'

const start = docOf<string>(100, 80, pixels(1, '바탕', new Map([[0, 'a']])))
const three = insert(insert(start, pixels(2, '레이어 2', new Map([[0, 'b']]))), pixels(3, '레이어 3'))
const ids = (d: typeof start): number[] => d.layers.map((l) => l.id)

describe('레이어', () => {
  it('고른 레이어의 바로 위에 넣고 그것을 고른다', () => {
    const d = insert({ ...three, active: 1 }, pixels(nextId(three), freeName(three, '레이어')))
    expect([ids(d), d.active, d.layers[1]!.name]).toEqual([[1, 4, 2, 3], 4, '레이어 4'])
  })
  it('넣는 그림의 이름은 겹칠 때만 번호를 붙인다', () => {
    expect([nameFor(three, '사진'), nameFor(three, '바탕')]).toEqual(['사진', '바탕 4'])
  })
  it('지우면 바로 아래를 고르고, 마지막 한 장은 지우지 않는다', () => {
    expect(remove(three, 3).active).toBe(2)
    expect(remove(three, 1).active).toBe(3)
    expect(remove(remove(three, 3), 1).active).toBe(2)
    expect(remove(start, 1)).toBe(start)
  })
  it('자리를 옮긴다. 끝을 넘지 않고, 제자리면 그대로 둔다', () => {
    expect(ids(moveTo(three, 1, 2))).toEqual([2, 3, 1])
    expect(ids(moveTo(three, 3, -5))).toEqual([3, 1, 2])
    expect(moveTo(three, 3, 9)).toBe(three)
    expect(moveTo(three, 7, 0)).toBe(three)
  })
  it('고친 레이어만 새로 만든다', () => {
    const d = patch(three, 2, { opacity: 0.5 })
    expect(d.layers[0]).toBe(three.layers[0])
    expect(d.layers[1]).toMatchObject({ id: 2, opacity: 0.5 })
    expect(three.layers[1]!.opacity).toBe(1)
  })
  it('바뀐 타일만 바꿔 끼우고, 빈 것은 뺀다', () => {
    const tiles = new Map([[0, 'a'], [1, 'b'], [2, 'c']])
    expect([...withTiles(tiles, new Map([[1, null], [2, 'z'], [5, 'n']]))]).toEqual([[0, 'a'], [2, 'z'], [5, 'n']])
    expect(tiles.size).toBe(3)
  })
})
describe('되돌리기', () => {
  it('앞의 문서로 그대로 돌아간다. 되돌린 뒤에 고치면 그 뒤는 사라진다', () => {
    let h = begin(start)
    h = commit(h, three, '더하기', 'plus')
    h = commit(h, remove(three, 2), '지우기', 'trash')
    expect(current(goTo(h, 0))).toBe(start)
    expect(goTo(h, 3)).toBe(h)
    expect(goTo(h, -1)).toBe(h)
    const other = commit(goTo(h, 1), patch(three, 1, { hidden: true }), '숨기기', 'eye-off')
    expect(other.steps.map((s) => s.label)).toEqual(['열기', '더하기', '숨기기'])
    // 사라진 단계의 번호를 다시 쓰지 않아야 저장한 때와 헷갈리지 않는다
    expect(new Set([...h.steps, ...other.steps].map((s) => `${s.id}${s.label}`)).size).toBe(4)
  })
  it('정한 수만 남긴다', () => {
    let h = begin(start)
    for (let i = 0; i < 9; i++) h = commit(h, patch(start, 1, { name: String(i) }), String(i), 'x', 4)
    expect([h.steps.map((s) => s.label), h.at]).toEqual([['5', '6', '7', '8'], 3])
  })
  it('레이어 고르기는 목록에 남지 않는다', () => {
    const h = amend(commit(begin(start), three, '더하기', 'plus'), { ...three, active: 1 })
    expect([h.steps.length, current(h).active]).toEqual([2, 1])
    expect(tilesOf(current(h))).toEqual(['a', 'b'])
  })
})
