/** 쓰지 않는 컴퓨터를 빼는 것 */
import { existsSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { openCore } from '../services/helpers'
import { attach, days, devices, edited, fileIn, inSlot, link, type Pc, save, settle, slot, view, waiting } from './team'

describe('쓰지 않는 컴퓨터 빼기', () => {
  /** a와 b가 맞추는데 c는 꺼져 있고, b에는 b의 자리에만 있는 첨부가 있다 */
  async function trio(): Promise<{ a: Pc; b: Pc; c: Pc; entry: string; mine: string }> {
    const { pcs, entry } = await edited(['a', 'b', 'c'])
    const [a, b, c] = pcs as [Pc, Pc, Pc]
    const mine = b.core.entries.create({ title: 'b의 기록', content: 'b가 씀' }).id
    attach(b, mine, 'b의 파일')
    await b.sync()
    return { a, b, c, entry, mine }
  }
  it('그 컴퓨터가 올린 것을 옮겨 올리고 빼서, 꺼져 있던 컴퓨터와 새 컴퓨터도 다 받는다', async () => {
    const { a, b, c, entry, mine } = await trio()
    expect(inSlot(a, 'b의 파일')).toEqual([false])
    expect(await a.release(b)).toBeNull()
    expect([devices(a), inSlot(a, 'b의 파일')]).toEqual([[a.folder.device, c.folder.device].sort(), [true]])
    const d = await link('d', await openCore(), a.folder.root)
    await settle(c, d, a)
    for (const p of [a, c, d]) expect([p.core.entries.get(mine)?.content, view(p, mine), view(p, entry), waiting(p)]).toEqual(['b가 씀', ['표.xlsx=b의 파일'], ['표.xlsx=고침'], 0])
  })
  it('예전 버전의 컴퓨터를 빼면 막혀 있던 고친 첨부가 간다', async () => {
    const { a, b, c, entry } = await trio()
    const head = join(b.folder.root, 'devices', b.folder.device, 'head.json')
    writeFileSync(head, JSON.stringify({ ...JSON.parse(readFileSync(head, 'utf8')), knows: 1 }))
    save(fileIn(a, entry), '또 고침')
    await settle(a, c)
    expect((await a.sync()).held).toContain('표.xlsx')
    expect(view(c, entry)).toEqual(['표.xlsx=고침'])
    expect(await a.release(b)).toBeNull()
    await settle(a, c)
    expect([view(c, entry), (await a.sync()).held]).toEqual([['표.xlsx=또 고침'], null])
  })
  it('아직 받지 못한 것이 있으면 까닭을 알리고 그대로 둔다', async () => {
    const { a, b, mine } = await trio()
    const dir = join(b.folder.root, 'devices', b.folder.device)
    const keep = (): void => expect(existsSync(join(dir, 'head.json'))).toBe(true)
    // 첨부 파일이 덜 도착했다
    const whole = readFileSync(slot(b, 'b의 파일'))
    writeFileSync(slot(b, 'b의 파일'), whole.subarray(0, 3))
    expect(await a.release(b)).toMatchObject({ loss: { files: ['표.xlsx (b의 기록)'], batches: 0 } })
    keep()
    writeFileSync(slot(b, 'b의 파일'), whole)
    // 묶음이 덜 도착했다
    await a.sync()
    const items = join(dir, 'items')
    const last = join(items, readdirSync(items).sort().at(-1)!)
    const batch = readFileSync(last)
    writeFileSync(last, batch.subarray(0, 20))
    a.core.db.run('UPDATE sync_peers SET cursor = 0 WHERE device = ?', [b.folder.device])
    expect(await a.release(b)).toMatchObject({ loss: { files: [], batches: 1 } })
    keep()
    writeFileSync(last, batch)
    // 더 새 버전의 컴퓨터가 올린 것에는 이 컴퓨터가 모르는 값이 있을 수 있다
    const head = readFileSync(join(dir, 'head.json'), 'utf8')
    writeFileSync(join(dir, 'head.json'), JSON.stringify({ ...JSON.parse(head), knows: 99 }))
    expect(await a.release(b)).toContain('업데이트')
    keep()
    writeFileSync(join(dir, 'head.json'), head)
    expect(await a.release(b)).toBeNull()
    expect(view(a, mine)).toEqual(['표.xlsx=b의 파일'])
  })
  it('다른 컴퓨터의 첨부가 쓰는 파일이 그 자리에만 있고 아직 도착하지 않았으면 빼지 않는다', async () => {
    const { a, b, c, mine } = await trio()
    // c는 같은 파일을 붙이면서 b의 자리에 있는 것을 썼고, b는 그 첨부를 지웠다
    await c.sync()
    const other = c.core.entries.create({ title: 'c의 기록' }).id
    attach(c, other, 'b의 파일')
    await c.sync()
    expect(inSlot(c, 'b의 파일')).toEqual([false])
    b.core.attachments.remove(b.core.attachments.list(mine)[0]!.id)
    await b.sync()
    renameSync(slot(b, 'b의 파일'), `${slot(b, 'b의 파일')}.away`)
    expect(await a.release(b)).toMatchObject({ loss: { files: ['표.xlsx (c의 기록)'], batches: 0 } })
    expect(devices(a)).toContain(b.folder.device)
    renameSync(`${slot(b, 'b의 파일')}.away`, slot(b, 'b의 파일'))
    expect(await a.release(b)).toBeNull()
    expect([view(a, other), inSlot(a, 'b의 파일')]).toEqual([['표.xlsx=b의 파일'], [true]])
  })
  it('빠진 컴퓨터가 돌아와도 그동안 양쪽에서 고친 것이 모두 남는다', async () => {
    const { a, b, c, entry, mine } = await trio()
    await settle(a, c)
    const both = a.core.entries.create({ title: '함께', content: '첫 줄\n\n둘째 줄\n\n셋째 줄' }).id
    const cut = a.core.entries.create({ title: '지울 것' }).id
    await settle(a, b, c)
    expect(await a.release(b)).toBeNull()
    // b는 빠진 것을 모르고 계속 쓴다
    b.core.entries.update(both, { content: '첫 줄\n\n둘째 줄\n\n셋째 줄 b' })
    const fresh = b.core.entries.create({ title: 'b의 새 기록' }).id
    attach(b, fresh, 'b의 새 파일')
    save(fileIn(b, entry), 'b가 고침')
    b.core.entries.remove([cut])
    b.core.entries.purge([cut])
    a.core.entries.update(both, { content: '첫 줄 a\n\n둘째 줄\n\n셋째 줄' })
    save(fileIn(a, entry), 'a가 고침')
    await days(40, a, c)
    await settle(b, a, c)
    expect(devices(a)).toHaveLength(3)
    for (const p of [a, b, c]) {
      expect(p.core.entries.get(both)?.content).toBe('첫 줄 a\n\n둘째 줄\n\n셋째 줄 b')
      expect([view(p, fresh), view(p, mine), waiting(p)]).toEqual([['표.xlsx=b의 새 파일'], ['표.xlsx=b의 파일'], 0])
      expect(view(p, entry).map((x) => x.split('=')[1]).sort()).toEqual(['a가 고침', 'b가 고침'])
      expect(p.core.entries.get(cut)).toBeNull()
    }
  })
  it('빼는 도중에 꺼져도 잃는 것이 없고 다시 뺄 수 있다', async () => {
    const { a, b, c, mine } = await trio()
    // 옮겨 올리다 꺼졌다
    a.stop = () => inSlot(a, 'b의 파일').includes(true)
    await expect(a.release(b)).rejects.toThrow()
    a.stop = () => false
    expect(devices(a)).toContain(b.folder.device)
    // 자리를 지우다 꺼졌다. 목록이 먼저 없어진다
    const dir = join(b.folder.root, 'devices', b.folder.device)
    const e = a.engine()
    await e.run(a.mark)
    rmSync(join(dir, 'head.json'))
    expect((await a.sync()).unnamed).toEqual([b.folder.device])
    expect(await a.release(b)).toBeNull()
    expect(existsSync(dir)).toBe(false)
    await settle(c, a)
    expect([view(c, mine), waiting(c), (await a.sync()).unnamed]).toEqual([['표.xlsx=b의 파일'], 0, []])
  })
})
