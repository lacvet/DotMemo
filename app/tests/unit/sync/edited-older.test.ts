/** 고친 첨부를 받을 줄 모르는 예전 버전의 컴퓨터가 섞였을 때를 본다 */
import { readFileSync, renameSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { attached, files, old, older, pathOf, type Pc, quiet, save, settle, team } from './attached'
import { locks, reads } from './busy'

vi.mock('node:fs', async (load) => (await import('./busy')).busyFs(load))
afterEach(() => { vi.restoreAllMocks(); locks.clear(); reads.length = 0 })

describe('예전 버전이 섞였을 때', () => {
  it('보내지 않고 알리며, 모두 새 버전이 되면 보낸다', async () => {
    const pcs = await team(['A', 'B', '예전 PC'])
    const [a, b, o] = pcs as [Pc, Pc, Pc]
    const upgrade = older(o)
    const entry = a.core.entries.create({ title: '회의' }).id
    const id = a.core.attachments.addBytes(entry, Buffer.from('처음'), '표.xlsx', '').id
    await settle(...pcs)
    save(pathOf(a, id), '고친 내용')
    reads.length = 0
    for (let i = 0; i < 3; i++) expect((await a.sync()).held).toBe('고친 첨부 ‘표.xlsx’를 아직 보내지 않았습니다. ‘예전 PC’의 DotMemo를 업데이트하면 보냅니다. 쓰지 않는 컴퓨터면 목록에서 빼세요.')
    // 보내지 못하는 동안 같은 파일을 거듭 읽지 않는다
    expect(reads).toHaveLength(1)
    await b.sync()
    await o.sync()
    for (const p of [b, o]) expect(files(p, entry)).toEqual({ '표.xlsx': '처음' })
    upgrade()
    await settle(o, a, b)
    for (const p of pcs) expect(files(p, entry)).toEqual({ '표.xlsx': '고친 내용' })
    await quiet(...pcs)
  })
  it('버전을 아직 모르는 컴퓨터가 있으면 알 때까지 기다리고, 업데이트하라고 하지 않는다', async () => {
    const { pcs, entry, id } = await attached(['A', 'B'])
    const [a, b] = pcs as [Pc, Pc]
    const head = join(a.folder.root, 'devices', b.folder.device, 'head.json')
    renameSync(head, `${head}.away`)
    save(pathOf(a, id), '고친 내용')
    expect((await a.sync()).held).toBe('고친 첨부 ‘표.xlsx’를 아직 보내지 않았습니다. 아직 목록을 올리지 않은 컴퓨터가 맞추기를 끝내면 보냅니다. 쓰지 않는 컴퓨터면 목록에서 빼세요.')
    renameSync(`${head}.away`, head)
    await settle(a, b)
    for (const p of pcs) expect(files(p, entry)).toEqual({ '표.xlsx': '고친 내용' })
  })
  it('버전을 모르는 컴퓨터가 있는 동안 다시 올리게 된 첨부를 고쳐도, 고친 파일을 예전 첨부로 알리지 않는다', async () => {
    const { pcs, entry, id } = await attached(['A', 'B', 'C'])
    const [a, b, c] = pcs as [Pc, Pc, Pc]
    // B가 충돌 사본을 만들고, 그 파일은 A의 자리에만 있거나 B의 자리에 있다
    save(pathOf(a, id), '가')
    save(pathOf(b, id), '나')
    await a.sync()
    await settle(b, c)
    const copy = b.core.attachments.list(entry).find((f) => f.fileName.includes('충돌 사본'))!
    const main = readFileSync(pathOf(b, b.core.attachments.list(entry).find((f) => f.id !== copy.id)!.id), 'utf8')
    rmSync(join(a.folder.root, 'devices', a.folder.device), { recursive: true })
    rmSync(join(b.folder.root, 'devices', b.folder.device, 'files'), { recursive: true })
    const head = join(b.folder.root, 'devices', c.folder.device, 'head.json')
    renameSync(head, `${head}.away`)
    save(pathOf(b, copy.id), '고친 사본')
    await b.sync()
    renameSync(`${head}.away`, head)
    await settle(b, c)
    for (const p of [b, c]) expect(Object.values(files(p, entry)).sort()).toEqual([main, '고친 사본'].sort())
    await quiet(b, c)
  })
  it('예전 버전을 쓸 때 이미 갈라진 파일도 업데이트하면 맞는다', async () => {
    const { pcs, entry, id } = await attached(['A', 'B'])
    const [a, b] = pcs as [Pc, Pc]
    for (const p of pcs) {
      p.core.db.run("DELETE FROM sync_meta WHERE key LIKE 'file/%'")
      old(pathOf(p, id), 9_500_000)
    }
    save(pathOf(a, id), '오래전에 고친 내용', 9_000_000)
    await settle(a, b)
    for (const p of pcs) expect(files(p, entry)).toEqual({ '표.xlsx': '오래전에 고친 내용' })
    await quiet(a, b)
  })
})
