/** 본문은 그대로 두고 첨부만 더하거나 고친 기록을, 그것을 모르는 컴퓨터가 영구 삭제했을 때 */
import { describe, expect, it } from 'vitest'
import { delayFiles, purge, remind, same, see } from './revived-kit'
import { attach, fileIn, later, type Pc, save, settle, team, waiting, write } from './team'

async function begin(names: string[]): Promise<{ pcs: Pc[]; id: string }> {
  const pcs = await team(names)
  const id = write(pcs[0]!, { title: '회의', content: '글' })
  attach(pcs[0]!, id, '원본', '메모.txt')
  remind(pcs[0]!, id)
  await settle(...pcs)
  return { pcs, id }
}
const all = ['글', ['녹음.m4a=소리', '메모.txt=원본'], ['회신']]

describe('지운 컴퓨터가 모르던 첨부가 있으면 기록이 남는다', () => {
  it('보내기 전이든 보낸 뒤든, 어느 쪽이 먼저 맞추든 같다', async () => {
    for (const isSent of [false, true]) for (const first of [0, 1]) for (const isTrashed of [false, true]) {
      const { pcs, id } = await begin(['a', 'b'])
      const [a, b] = pcs as [Pc, Pc]
      if (isTrashed) {
        // 휴지통에서 되돌린 것을 모르는 컴퓨터가 30일 뒤에 저절로 비운다
        b.core.entries.remove([id])
        await settle(b, a)
        a.core.entries.restore([id])
        await settle(a, b)
      }
      attach(a, id, '소리', '녹음.m4a')
      if (isSent) await a.sync()
      purge(b, id)
      await same(...(first ? [b, a] : [a, b]))
      for (const p of pcs) expect(see(p, id), `${p.name} ${isSent} ${first} ${isTrashed}`).toEqual(all)
    }
  })
  it('첨부한 파일을 고쳐 저장했어도 남는다', async () => {
    for (const isSent of [false, true]) for (const first of [0, 1]) {
      const { pcs, id } = await begin(['a', 'b'])
      const [a, b] = pcs as [Pc, Pc]
      save(fileIn(a, id, '메모.txt'), '고친 파일')
      if (isSent) await a.sync()
      purge(b, id)
      await same(...(first ? [b, a] : [a, b]))
      for (const p of pcs) expect(see(p, id), `${p.name} ${isSent} ${first}`).toEqual(['글', ['메모.txt=고친 파일'], ['회신']])
    }
  })
  it('세 대에서는 셋째 컴퓨터가 새 첨부를 받았든 받지 못했든 같다', async () => {
    const orders = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]
    for (const isKnown of [false, true]) for (const order of orders) {
      const { pcs, id } = await begin(['a', 'b', 'c'])
      const [a, b, c] = pcs as [Pc, Pc, Pc]
      attach(a, id, '소리', '녹음.m4a')
      if (isKnown) {
        await a.sync()
        await c.sync()
      }
      purge(b, id)
      await same(...order.map((x) => pcs[x]!))
      for (const p of pcs) expect(see(p, id), `${p.name} ${isKnown} ${order}`).toEqual(all)
    }
  })
  it('지웠다는 말을 셋째 컴퓨터가 먼저 받아 지웠어도 돌아온다', async () => {
    const { pcs, id } = await begin(['a', 'b', 'c'])
    const [a, b, c] = pcs as [Pc, Pc, Pc]
    attach(a, id, '소리', '녹음.m4a')
    purge(b, id)
    await b.sync()
    await c.sync()
    expect(c.core.entries.get(id)).toBeNull()
    await a.sync()
    await same(c, b, a)
    for (const p of pcs) expect(see(p, id), p.name).toEqual(all)
  })
  it('되살아난 기록을 다시 지우면 지워진다', async () => {
    const { pcs, id } = await begin(['a', 'b'])
    const [a, b] = pcs as [Pc, Pc]
    attach(a, id, '소리', '녹음.m4a')
    purge(b, id)
    await same(b, a)
    purge(b, id)
    await same(b, a)
    for (const p of pcs) expect(see(p, id)).toEqual([null, [], []])
  })
})

describe('지운 컴퓨터가 아는 첨부뿐이면 전처럼 지운다', () => {
  it('다른 컴퓨터가 더한 첨부를 받아 보고 지웠을 때', async () => {
    for (const by of [0, 1]) for (const first of [0, 1]) {
      const { pcs, id } = await begin(['a', 'b'])
      const [a, b] = pcs as [Pc, Pc]
      attach(pcs[by]!, id, '소리', '녹음.m4a')
      await settle(a, b)
      purge(b, id)
      await same(...(first ? [b, a] : [a, b]))
      for (const p of pcs) expect(see(p, id)).toEqual([null, [], []])
    }
  })
  it('붙인 컴퓨터가 셋째 컴퓨터보다 먼저 지웠을 때', async () => {
    const { pcs, id } = await begin(['a', 'b', 'c'])
    const [a, b, c] = pcs as [Pc, Pc, Pc]
    attach(b, id, '소리', '녹음.m4a')
    await b.sync()
    await c.sync()
    purge(b, id)
    await same(b, c, a)
    for (const p of pcs) expect(see(p, id)).toEqual([null, [], []])
  })
  it('첨부를 지웠다는 말이 아직 다 오지 않았으면 기다렸다가 지운다. 지우다가 꺼져도 잊지 않는다', async () => {
    for (let k = 0; k < 40; k++) if (await waits(k)) return
    throw new Error('끝까지 가지 못했다')
  })
  /** 다 온 뒤에 맞추다가 k번째에 앱이 꺼진다. 0이면 꺼지지 않는다. 돌려주는 값: k번째까지 가지 않고 끝났는지 */
  async function waits(k: number): Promise<boolean> {
    const { pcs, id } = await begin(['a', 'b'])
    const [a, b] = pcs as [Pc, Pc]
    purge(b, id)
    await b.sync()
    const arrive = await delayFiles(b)
    for (let i = 0; i < 2; i++) {
      expect((await a.sync()).waiting).toBe(true)
      expect(see(a, id)).toEqual(['글', ['메모.txt=원본'], ['회신']])
    }
    arrive()
    let n = 0
    a.stop = () => k > 0 && ++n >= k
    const isDone = await a.sync().then(() => true, () => false)
    a.stop = () => false
    await a.sync()
    expect(see(a, id), `${k}번째`).toEqual([null, [], []])
    later(1)
    expect([(await a.sync()).sent, a.store.dirty(10), waiting(a)], `${k}번째`).toEqual([0, [], 0])
    return k > 0 && isDone
  }
})
