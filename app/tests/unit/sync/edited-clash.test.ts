/** 두 컴퓨터가 같은 첨부를 다르게 고쳤을 때 둘 다 남는지 본다 */
import { existsSync, readFileSync, renameSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SyncFolder } from '../../../src/main/services/sync/folder'
import { attached, COPY, files, old, pathOf, type Pc, quiet, save, settle, shaOf, team } from './attached'
import { locks, reads } from './busy'

vi.mock('node:fs', async (load) => (await import('./busy')).busyFs(load))
afterEach(() => { vi.restoreAllMocks(); locks.clear(); reads.length = 0 })

describe('두 컴퓨터가 같은 첨부를 다르게 고쳤을 때', () => {
  const same = (pcs: Pc[], entry: string): Record<string, string | null> => {
    const [first, ...rest] = pcs.map((p) => files(p, entry))
    for (const x of rest) expect(x).toEqual(first)
    return first!
  }
  it.each([['A가 먼저', '가', '나'], ['B가 먼저', '나', '가']])('둘 다 남기고 알린다: %s', async (_n, x, y) => {
    const { pcs, entry, id } = await attached(['A', 'B', 'C'])
    const [a, b, c] = pcs as [Pc, Pc, Pc]
    save(pathOf(a, id), x)
    save(pathOf(b, id), y)
    const told = (await settle(a, b, c)).flatMap((r) => r.conflicts)
    const now = same(pcs, entry)
    expect(Object.keys(now).sort()).toEqual([COPY, '표.xlsx'])
    expect(Object.values(now).sort()).toEqual(['가', '나'])
    expect(told.length).toBeGreaterThan(0)
    for (const t of told) expect(t).toEqual({ id: entry, title: `${COPY} (회의)` })
    await quiet(...pcs)
  })
  it('서로의 수정을 보기 전에 동시에 맞춰도 한 벌씩만 남는다', async () => {
    const { pcs, entry, id } = await attached(['A', 'B', 'C'])
    for (const [i, p] of pcs.entries()) save(pathOf(p, id), `${p.name}가 고침`, 60 + i)
    // 저마다 올린 뒤에야 상대의 것을 본다
    const peers = vi.spyOn(SyncFolder.prototype, 'peers')
    for (const p of pcs) {
      const real = await p.folder.peers()
      peers.mockResolvedValueOnce({ list: real.list.map((x) => ({ ...x, head: { ...x.head, live: [] } })), present: real.present })
      await p.sync()
    }
    peers.mockRestore()
    await settle(...pcs)
    const now = same(pcs, entry)
    expect(Object.values(now).sort()).toEqual(['A가 고침', 'B가 고침', 'C가 고침'])
    expect(Object.keys(now)).toContain('표.xlsx')
    await quiet(...pcs)
  })
  it('같은 내용으로 고쳤으면 사본을 만들지 않는다', async () => {
    const { pcs, entry, id } = await attached(['A', 'B'])
    for (const p of pcs) save(pathOf(p, id), '같은 내용')
    expect((await settle(...pcs)).flatMap((r) => r.conflicts)).toEqual([])
    expect(same(pcs, entry)).toEqual({ '표.xlsx': '같은 내용' })
    await quiet(...pcs)
  })
  it.each([['예전 파일만 옮긴 뒤', false], ['파일은 바꿨지만 적기 전', true]])('자리를 바꾸는 도중에 꺼져도 이어서 맞춘다: %s', async (_n, placed) => {
    for (const clash of [false, true]) {
      const { pcs, entry, id } = await attached(['A', 'B'])
      const [a, b] = pcs as [Pc, Pc]
      save(pathOf(a, id), '가')
      if (clash) save(pathOf(b, id), '나')
      // 꺼지는 것이라 되돌리는 코드도 돌지 않는다
      for (const p of pcs) {
        const { attachments } = p.core
        const real = attachments.exchange.bind(attachments)
        vi.spyOn(attachments, 'exchange').mockImplementationOnce((from, to, aside) => {
          if (placed) real(from, to, aside)
          else if (aside && 'trash' in aside) renameSync(to, join(p.core.paths.dataDir, '옮긴 파일'))
          throw new Error('꺼짐')
        })
      }
      const go = async (): Promise<void> => { for (let i = 0; i < 4; i++) for (const p of pcs) await p.sync().catch((e: Error) => { if (e.message !== '꺼짐') throw e }) }
      await go()
      // 방금 놓은 파일을 다시 볼 때까지 조금 지났다
      vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 60_000)
      await go()
      await settle(a, b)
      expect(Object.values(same(pcs, entry)).sort()).toEqual(clash ? ['가', '나'] : ['가'])
      expect(Object.keys(files(b, entry))).toContain('표.xlsx')
      vi.restoreAllMocks()
      await quiet(a, b)
    }
  })
  it.each([['떼었다고 알린 뒤', true], ['알리기 전', false]])('고쳐 저장한 첨부를 떼었다가 되돌려도 고친 파일이 간다: %s', async (_n, told) => {
    const { pcs, entry, id } = await attached(['A', 'B'])
    const [a, b] = pcs as [Pc, Pc]
    save(pathOf(a, id), '길이가 다른 고친 내용')
    const undo = a.core.attachments.remove(id)!
    await a.sync()
    if (told) await b.sync()
    a.core.attachments.undoRemove(undo)
    await settle(a, b)
    expect(same(pcs, entry)).toEqual({ '표.xlsx': '길이가 다른 고친 내용' })
    await quiet(a, b)
  })
  // 엑셀은 예전 파일을 치우고 새 파일을 놓는다. 그 사이의 빈자리에 받은 파일을 놓으면 어느 쪽이 남을지 알 수 없다
  it('저장하느라 파일이 잠깐 없는 자리에는 받은 파일을 놓지 않는다', async () => {
    const { pcs, entry, id } = await attached(['A', 'B'])
    const [a, b] = pcs as [Pc, Pc]
    save(pathOf(a, id), 'A가 고침')
    await a.sync()
    const at = pathOf(b, id)
    renameSync(at, `${at}.tmp`)
    expect(await b.sync()).toMatchObject({ waiting: true })
    expect(existsSync(at)).toBe(false)
    save(at, 'B가 고침')
    await settle(a, b)
    expect(Object.values(same(pcs, entry)).sort()).toEqual(['A가 고침', 'B가 고침'])
    await quiet(a, b)
  })
  // 합친 기록에는 이름이 같은 첨부가 둘 있을 수 있다
  it('저장하느라 파일이 잠깐 없는 동안 이름이 같은 다른 첨부의 파일을 보지 않는다', async () => {
    const { pcs, entry, id } = await attached(['A', 'B'])
    const [a, b] = pcs as [Pc, Pc]
    const other = a.core.entries.create({ title: '합칠 기록', content: '' }).id
    const at = pathOf(a, a.core.attachments.addBytes(other, Buffer.from('다른 표'), '표.xlsx', '').id)
    a.core.db.run('UPDATE attachments SET entry_id = ? WHERE entry_id = ?', [entry, other])
    old(at)
    await settle(a, b)
    renameSync(at, `${at}.tmp`)
    old(join(at, '..'))
    expect(await a.sync()).toMatchObject({ sent: 0 })
    renameSync(`${at}.tmp`, at)
    await quiet(a, b)
    expect(readFileSync(pathOf(a, id), 'utf8')).toBe('처음')
    for (const p of pcs) expect(p.core.attachments.list(entry).map((x) => readFileSync(pathOf(p, x.id), 'utf8')).sort()).toEqual(['다른 표', '처음'])
  })
  it('붙이자마자 저장하느라 파일이 잠깐 없어도 파일 없는 첨부로 알리지 않는다', async () => {
    const [a, b] = await team(['A', 'B']) as [Pc, Pc]
    const entry = a.core.entries.create({ title: '회의', content: '' }).id
    const at = pathOf(a, a.core.attachments.addBytes(entry, Buffer.from('처음'), '표.xlsx', '').id)
    renameSync(at, `${at}.tmp`)
    await settle(a, b)
    expect(files(b, entry)).toEqual({})
    save(at, '고친 내용')
    await settle(a, b)
    expect(files(b, entry)).toEqual({ '표.xlsx': '고친 내용' })
    await quiet(a, b)
  })
  // 어느 쪽이 충돌 사본이 되는지는 요약값으로 정하므로 둘 다 해 본다
  it('바꾸는 사이에 또 저장한 파일은 덮지 않는다', async () => {
    for (const clash of [null, ['A', 'B'], ['B', 'A']]) {
      const { pcs, entry, id } = await attached(['A', 'B'])
      const [a, b] = pcs as [Pc, Pc]
      save(pathOf(a, id), '가')
      if (clash) for (const [i, p] of pcs.entries()) save(pathOf(p, id), clash[i]!, 90)
      await a.sync()
      const find = SyncFolder.prototype.findFile
      // 받을 파일을 찾는 동안 저장한다
      vi.spyOn(SyncFolder.prototype, 'findFile').mockImplementation(async function (this: SyncFolder, ...x) {
        const f = pathOf(b, b.core.attachments.list(entry).find((q) => q.fileName === '표.xlsx')!.id)
        if (readFileSync(f, 'utf8') !== '방금 저장') save(f, '방금 저장', 30)
        return find.apply(this, x)
      })
      await b.sync()
      vi.restoreAllMocks()
      await settle(a, b)
      expect(Object.values(same(pcs, entry)).sort()).toEqual([clash ? clash[0] : '가', '방금 저장'].sort())
      await quiet(a, b)
    }
  })
  it('충돌 사본의 파일을 갖고 있던 컴퓨터가 폴더에서 빠져도 나머지 컴퓨터가 사본을 받는다', async () => {
    // 어느 쪽이 충돌 사본이 되는지는 요약값으로 정하므로 둘 다 해 본다
    for (const [x, y] of [['A', 'B'], ['B', 'A']] as const) {
      const { pcs, entry, id } = await attached(['A', 'B', 'C'])
      const [a, b, c] = pcs as [Pc, Pc, Pc]
      save(pathOf(a, id), x)
      save(pathOf(b, id), y)
      await a.sync()
      await b.sync()
      rmSync(join(a.folder.root, 'devices', a.folder.device), { recursive: true })
      await settle(b, c)
      for (const p of [b, c]) expect(Object.values(files(p, entry)).sort()).toEqual(['A', 'B'])
      await quiet(b, c)
    }
  })
  it('컴퓨터 하나가 폴더에서 빠진 때에 충돌 사본을 고쳐도 나머지 컴퓨터가 고친 사본을 받는다', async () => {
    for (const [x, y] of [['A', 'B'], ['B', 'A']] as const) {
      const { pcs, entry, id } = await attached(['A', 'B', 'C'])
      const [a, b, c] = pcs as [Pc, Pc, Pc]
      save(pathOf(a, id), x)
      save(pathOf(b, id), y)
      await a.sync()
      await settle(b, c)
      const copy = b.core.attachments.list(entry).find((f) => f.fileName.includes('충돌 사본'))!
      rmSync(join(a.folder.root, 'devices', a.folder.device), { recursive: true })
      const main = readFileSync(pathOf(b, b.core.attachments.list(entry).find((f) => f.id !== copy.id)!.id), 'utf8')
      save(pathOf(b, copy.id), '고친 사본')
      await settle(b, c)
      for (const p of [b, c]) expect(Object.values(files(p, entry)).sort()).toEqual([main, '고친 사본'].sort())
      await quiet(b, c)
    }
  })
  it('고친 파일을 다 올리지 못한 컴퓨터가 빠지면 예전 파일을 계속 쓰고, 다시 나타나면 고친 것을 받는다', async () => {
    const { pcs, entry, id } = await attached(['A', 'B', 'C'])
    const [a, b, c] = pcs as [Pc, Pc, Pc]
    save(pathOf(a, id), '고친 내용')
    await a.sync()
    const mine = join(a.folder.root, 'devices', a.folder.device)
    const away = `${a.folder.root}.away`
    const file = join(mine, 'files', shaOf('고친 내용').slice(0, 2), shaOf('고친 내용'))
    renameSync(file, `${file}.away`)
    for (const p of [b, c]) expect((await p.sync()).waiting).toBe(true)
    renameSync(mine, away)
    await settle(b, c)
    for (const p of [b, c]) expect(files(p, entry)).toEqual({ '표.xlsx': '처음' })
    await quiet(b, c)
    renameSync(away, mine)
    renameSync(`${file}.away`, file)
    await settle(...pcs)
    for (const p of pcs) expect(files(p, entry)).toEqual({ '표.xlsx': '고친 내용' })
    await quiet(...pcs)
  })
  it('기다리던 충돌 사본을 만든 컴퓨터가 빠진 뒤에 받아도, 아직 모르는 컴퓨터에 이어서 전한다', async () => {
    const { pcs, entry, id } = await attached(['A', 'B', 'C'])
    const [a, b, c] = pcs as [Pc, Pc, Pc]
    // 요약값이 작은 쪽이 사본이 된다
    const [small, big] = ['가', '나'].sort((x, y) => (shaOf(x) < shaOf(y) ? -1 : 1)) as [string, string]
    save(pathOf(a, id), small)
    save(pathOf(b, id), big)
    await a.sync()
    await b.sync()
    const [file, copy] = [a, b].map((p) => join(p.folder.root, 'devices', p.folder.device, 'files', shaOf(small).slice(0, 2), shaOf(small))) as [string, string]
    renameSync(file, `${file}.away`)
    rmSync(copy)
    expect((await c.sync()).waiting).toBe(true)
    rmSync(join(b.folder.root, 'devices', b.folder.device), { recursive: true })
    renameSync(`${file}.away`, file)
    await settle(c, a)
    for (const p of [a, c]) expect(Object.values(files(p, entry)).sort()).toEqual([big, small].sort())
    await quiet(a, c)
  })
  it('충돌 사본을 다시 고쳐도 그 사본이 바뀐다', async () => {
    const { pcs, entry, id } = await attached(['A', 'B'])
    const [a, b] = pcs as [Pc, Pc]
    save(pathOf(a, id), '가')
    save(pathOf(b, id), '나')
    await settle(a, b)
    const main = files(a, entry)['표.xlsx']
    save(pathOf(a, a.core.attachments.list(entry).find((x) => x.fileName === COPY)!.id), '사본을 고침', 50)
    await settle(a, b)
    expect(same(pcs, entry)).toEqual({ '표.xlsx': main, [COPY]: '사본을 고침' })
    await quiet(a, b)
  })
  it('한쪽이 지우고 다른 쪽이 고쳤으면 고친 파일을 남긴다', async () => {
    for (const first of [0, 1]) {
      const { pcs, entry, id } = await attached(['A', 'B'])
      const [a, b] = pcs as [Pc, Pc]
      save(pathOf(a, id), '고친 내용')
      b.core.attachments.remove(id)
      await settle(...(first ? [a, b] : [b, a]))
      expect(same(pcs, entry)).toEqual({ '표.xlsx': '고친 내용' })
      await quiet(a, b)
    }
  })
  it('고친 파일을 받은 뒤 지우면 어디서나 지운다', async () => {
    const { pcs, entry, id } = await attached(['A', 'B', 'C'])
    save(pathOf(pcs[0]!, id), '고친 내용')
    await settle(...pcs)
    pcs[1]!.core.attachments.remove(pcs[1]!.core.attachments.list(entry)[0]!.id)
    await settle(...pcs)
    expect(same(pcs, entry)).toEqual({})
    await quiet(...pcs)
  })
  it('내 파일이 열려 있어 자리를 비울 수 없으면 둘 다 그대로 두고 미룬다', async () => {
    const { pcs, entry, id } = await attached(['A', 'B'])
    const [a, b] = pcs as [Pc, Pc]
    save(pathOf(a, id), '가')
    save(pathOf(b, id), '나')
    for (const p of pcs) locks.add(pathOf(p, id))
    await settle(a, b)
    expect(files(a, entry)['표.xlsx']).toBe('가')
    expect(files(b, entry)['표.xlsx']).toBe('나')
    locks.clear()
    await settle(a, b)
    expect(Object.values(same(pcs, entry)).sort()).toEqual(['가', '나'])
    await quiet(a, b)
  })
})
