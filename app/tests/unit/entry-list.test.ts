/** 긴 목록을 나누어 받고, 바뀌지 않은 기록은 전의 것을 그대로 쓴다 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Parts } from '../../src/main/services/parts'
import type { EntrySummary, Part } from '../../src/shared/types'
import { entry, tag } from './views/helpers'

vi.stubGlobal('window', { snotion: {} })
const { readEntries, sameEntry, shareEntries } = await import('../../src/renderer/src/lib/entry-list')
const many = (n: number): EntrySummary[] => Array.from({ length: n }, (_, i) => entry({ id: `n${i}`, tags: i % 3 ? [] : [tag('회의')] }))
const copy = (list: EntrySummary[]): EntrySummary[] => structuredClone(list)

describe('나누어 건네기', () => {
  afterEach(() => vi.useRealTimers())
  const source = (list: EntrySummary[], size: number) => {
    const parts = new Parts<EntrySummary>(size)
    return { listPart: async () => parts.first(list), listMore: async (id: number) => parts.next(id), list: vi.fn(async () => list) }
  }
  it.each([0, 1, 4, 5, 6, 10, 23])('%i건을 5건씩 받아도 차례와 수가 같다', async (n) => {
    const list = many(n)
    const from = source(list, 5)
    expect(await readEntries({}, from)).toEqual(list)
    expect(from.list).not.toHaveBeenCalled()
  })
  it('다 건넨 목록과 오래 받아 가지 않은 목록은 버린다', () => {
    vi.useFakeTimers()
    const parts = new Parts<number>(2, 1000)
    const a = parts.first([1, 2, 3])
    expect(parts.next(a.more!)).toEqual({ items: [3], more: null })
    expect(() => parts.next(a.more!)).toThrow('처음부터')
    const b = parts.first([1, 2, 3])
    vi.advanceTimersByTime(1001)
    expect(() => parts.next(b.more!)).toThrow('처음부터')
  })
  it('한꺼번에 들고 있는 목록은 네 개까지다', () => {
    const parts = new Parts<number>(1)
    const ids = Array.from({ length: 5 }, (_, i) => parts.first([i, i + 10]).more!)
    expect(() => parts.next(ids[0]!)).toThrow('처음부터')
    expect(ids.slice(1).map((id) => parts.next(id).items[0])).toEqual([11, 12, 13, 14])
  })
  it('도중에 목록이 버려졌으면 한 번에 다시 받는다', async () => {
    const list = many(12)
    const from = { ...source(list, 5), listMore: async (): Promise<Part<EntrySummary>> => { throw new Error('없음') } }
    expect(await readEntries({}, from)).toEqual(list)
    expect(from.list).toHaveBeenCalledOnce()
  })
})

describe('바뀌지 않은 기록', () => {
  it('어느 칸이 달라도 다른 기록으로 본다', () => {
    const base: Required<EntrySummary> = entry({ id: 'a', tags: [tag('회의')] }) as Required<EntrySummary>
    expect(sameEntry(base, structuredClone(base))).toBe(true)
    for (const key of Object.keys(base) as (keyof EntrySummary)[]) {
      const other = { ...structuredClone(base), [key]: key === 'tags' ? [] : '다른 값' }
      expect(sameEntry(base, other), key).toBe(false)
    }
    for (const key of ['id', 'name', 'color', 'createdAt', 'entryCount'])
      expect(sameEntry(base, { ...base, tags: [{ ...base.tags[0]!, [key]: '다른 값' }] }), key).toBe(false)
  })
  it('똑같은 목록이면 전의 목록을 그대로 돌려준다', () => {
    const before = many(30)
    expect(shareEntries(before, copy(before))).toBe(before)
  })
  it('한 기록이 바뀌고 맨 위로 올라와도 나머지는 전의 것이다', () => {
    const before = many(30)
    const next = copy(before)
    const [moved] = next.splice(20, 1)
    next.unshift({ ...moved!, status: 'Done' })
    const out = shareEntries(before, next) as EntrySummary[]
    expect(out).toEqual(next)
    expect(out[0]).not.toBe(before[20])
    expect(out.slice(1).every((e) => before.includes(e))).toBe(true)
  })
  it('기록이 늘거나 줄거나 차례만 바뀌면 새 목록이다', () => {
    const before = many(5)
    for (const next of [copy(before).slice(1), [...copy(before), entry()], copy(before).reverse(), []]) {
      const out = shareEntries(before, next)
      expect(out).not.toBe(before)
      expect(out).toEqual(next)
    }
    expect(shareEntries(undefined, before)).toBe(before)
  })
})
