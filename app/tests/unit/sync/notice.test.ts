/**
 * 나누어 받는 동안 화면에 알리는 것과, 편집기에 쓰던 글을 저장시키는 것을 본다.
 * 한 건에 20 ms가 걸리는 느린 PC로 시험한다
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SyncEngine } from '../../../src/main/services/sync/engine'
import { type Pc, settle, team } from './team'

let now = 0
beforeEach(() => {
  now = 0
  vi.spyOn(performance, 'now').mockImplementation(() => (now += 20))
})
afterEach(() => { vi.restoreAllMocks() })

const write = (p: Pc, n: number): string[] =>
  Array.from({ length: n }, (_, i) => p.core.entries.create({ title: `기록 ${i}`, content: `첫 줄\n가운데\n끝 줄 ${i}` }).id)
const texts = (p: Pc): string => JSON.stringify(p.core.db.all('SELECT id, content FROM entries ORDER BY id'))
interface Told { scope: string; ids: string[]; left: number; at: number }
/** 화면에 알린 것과 그때 남아 있던 기록의 수를 적으며 맞춘다. flush: 편집기에 저장시킬 때마다 부른다 */
async function watch(p: Pc, flush: () => void = () => {}): Promise<{ told: Told[]; flushed: number }> {
  const told: Told[] = []
  let flushed = 0
  let seen = texts(p)
  const changed = vi.spyOn(p.core, 'changed').mockImplementation((scope, ids = []) => {
    told.push({ scope, ids, left: p.core.db.get<{ n: number }>('SELECT COUNT(*) AS n FROM entries')!.n, at: now })
    if (scope === 'entries' || scope === 'open') seen = texts(p)
  })
  const save = async (): Promise<void> => {
    flushed++
    // 열어 둔 기록이 바뀐 것을 모르는 채로 저장시키면 충돌했다고 묻는 창이 뜬다
    expect(texts(p)).toBe(seen)
    flush()
  }
  await new SyncEngine(p.core, p.store, p.folder, { name: p.name, platform: 'test', flush: save }).run(p.mark)
  changed.mockRestore()
  return { told, flushed }
}
const lists = (told: Told[]): Told[] => told.filter((x) => x.scope === 'entries')
const gaps = (told: Told[]): number[] => lists(told).slice(1, -1).map((x, i) => x.at - lists(told)[i]!.at)

describe('나누어 받는 동안', () => {
  it('처음 받을 때 목록은 200 ms마다 모아 알리고, 편집기에는 저장시키지 않는다', async () => {
    const [a, b] = await team(['a', 'b']) as [Pc, Pc]
    const ids = write(a, 60)
    await a.sync()
    const { told, flushed } = await watch(b)
    expect(flushed).toBe(0)
    expect(lists(told).length).toBeGreaterThan(2)
    expect(lists(told).length).toBeLessThan(ids.length / 2)
    for (const gap of gaps(told)) expect(gap).toBeGreaterThanOrEqual(200)
    expect(lists(told).flatMap((x) => x.ids).sort()).toEqual([...ids].sort())
  })
  it('고친 기록을 받으면 열어 둔 기록에는 바로 알리고, 쓰던 글은 덮기 전에 저장한다', async () => {
    const [a, b] = await team(['a', 'b']) as [Pc, Pc]
    const ids = write(a, 30)
    await settle(a, b)
    const edit = (p: Pc, id: string, from: string, to: string): void => {
      p.core.entries.update(id, { content: p.core.entries.get(id)!.content.replace(from, to) })
    }
    for (const id of ids) edit(a, id, '첫 줄', '첫 줄 a')
    await a.sync()
    // 저장시킬 때마다 아직 받지 않은 기록에 쓰던 글이 하나씩 저장된다
    const mine: string[] = []
    const { told, flushed } = await watch(b, () => {
      const next = ids.find((id) => !mine.includes(id) && !b.core.entries.get(id)!.content.includes('첫 줄 a'))
      if (next) { mine.push(next); edit(b, next, '끝 줄', 'b 끝 줄') }
    })
    expect(flushed).toBeGreaterThan(5)
    expect(lists(told).length).toBeLessThan(flushed)
    await settle(b, a)
    expect(texts(a)).toBe(texts(b))
    expect(a.core.entries.list({})).toHaveLength(ids.length)
    for (const id of ids) {
      const { content } = a.core.entries.get(id)!
      expect(content).toContain('첫 줄 a')
      expect(content.includes('b 끝 줄')).toBe(mine.includes(id))
    }
  })
  it('지우는 동안에도 목록이 줄어드는 것을 알린다', async () => {
    const [a, b] = await team(['a', 'b']) as [Pc, Pc]
    const ids = write(a, 60)
    await settle(a, b)
    a.core.entries.remove(ids)
    a.core.purge(ids)
    await a.sync()
    const { told } = await watch(b)
    const left = lists(told).map((x) => x.left)
    expect(left.filter((n) => n > 0 && n < ids.length).length).toBeGreaterThan(2)
    expect(left.at(-1)).toBe(0)
    for (const gap of gaps(told)) expect(gap).toBeGreaterThanOrEqual(200)
    expect(lists(told).flatMap((x) => x.ids).sort()).toEqual([...ids].sort())
  })
})
