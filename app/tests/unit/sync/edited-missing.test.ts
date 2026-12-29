/** 한 파일을 여러 첨부가 쓰거나 파일이 없을 때 고친 첨부가 어떻게 되는지 본다 */
import { randomUUID } from 'node:crypto'
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { attached, COPY, files, old, pathOf, type Pc, quiet, rejoin, save, settle, trash } from './attached'
import { locks, reads } from './busy'

vi.mock('node:fs', async (load) => (await import('./busy')).busyFs(load))
afterEach(() => { vi.restoreAllMocks(); locks.clear(); reads.length = 0 })

describe('파일을 함께 쓰거나 파일이 없을 때', () => {
  it('합친 기록이 같은 파일을 쓰면 두 기록에서 모두 고친 파일이 보인다', async () => {
    const { pcs, entry, id } = await attached(['A', 'B'])
    const [a, b] = pcs as [Pc, Pc]
    const into = a.core.entries.create({ title: '합칠 곳' }).id
    a.core.db.run('INSERT INTO attachments (id,entry_id,file_name,file_path,mime_type,file_size) SELECT ?,?,file_name,file_path,mime_type,file_size FROM attachments WHERE id = ?', [randomUUID(), into, id])
    await settle(a, b)
    expect(files(b, into)).toEqual({ '표.xlsx': '처음' })
    save(pathOf(a, id), '고친 내용')
    await settle(a, b)
    for (const p of pcs) for (const e of [entry, into]) expect(files(p, e)).toEqual({ '표.xlsx': '고친 내용' })
    expect(trash(b)).toEqual(['처음'])
    await quiet(a, b)
    // 서로 다르게 고쳐도 두 기록에서 둘 다 남는다
    save(pathOf(a, a.core.attachments.list(entry)[0]!.id), '가', 40)
    save(pathOf(b, b.core.attachments.list(into)[0]!.id), '나', 40)
    await settle(a, b)
    for (const p of pcs) for (const e of [entry, into]) expect(Object.values(files(p, e)).sort()).toEqual(['가', '나'])
    await quiet(a, b)
  })
  it('기록만 담은 백업을 되살려 파일이 없으면, 다시 이을 때 폴더에 있는 파일을 받는다', async () => {
    const { pcs, entry, id } = await attached(['A', 'B'])
    const [a, b] = pcs as [Pc, Pc]
    // 되살린 뒤에는 새 컴퓨터처럼 다시 잇는다
    rmSync(join(b.core.paths.attachments, entry), { recursive: true })
    const again = await rejoin(b, true)
    await settle(a, again)
    for (const p of [a, again]) expect(files(p, entry)).toEqual({ '표.xlsx': '처음' })
    await quiet(a, again)
    expect(id).toBe(again.core.attachments.list(entry)[0]!.id)
  })
  it('파일이 없는 첨부에도 고친 파일이 놓이고, 폴더에도 없으면 기다리지 않는다', async () => {
    const { pcs, entry, id } = await attached(['A', 'B'])
    const [a, b] = pcs as [Pc, Pc]
    rmSync(pathOf(b, id))
    old(join(b.core.paths.attachments, entry))
    await quiet(a, b)
    expect(files(a, entry)).toEqual({ '표.xlsx': '처음' })
    save(pathOf(a, id), '고친 내용')
    await settle(a, b)
    for (const p of pcs) expect(files(p, entry)).toEqual({ '표.xlsx': '고친 내용' })
    rmSync(join(b.core.paths.attachments, entry), { recursive: true })
    rmSync(join(a.folder.root, 'devices', a.folder.device, 'files'), { recursive: true })
    const again = await rejoin(b, true)
    await settle(a, again)
    await quiet(a, again)
  })
  it('다시 이을 때 파일이 서로 다르면 둘 다 남긴다', async () => {
    const { pcs, entry, id } = await attached(['A', 'B'])
    const [a, b] = pcs as [Pc, Pc]
    save(pathOf(b, id), '끊긴 동안 고친 내용')
    const again = await rejoin(b, true)
    await settle(a, again)
    for (const p of [a, again]) expect(files(p, entry)).toEqual({ '표.xlsx': '처음', [COPY]: '끊긴 동안 고친 내용' })
    await quiet(a, again)
  })
  it('고친 뒤 그 컴퓨터가 빠져도, 받은 컴퓨터가 이어서 전한다', async () => {
    const { pcs, entry, id } = await attached(['A', 'B', 'C'])
    const [a, b, c] = pcs as [Pc, Pc, Pc]
    save(pathOf(a, id), '고친 내용')
    await a.sync()
    await b.sync()
    rmSync(join(a.folder.root, 'devices', a.folder.device), { recursive: true })
    await settle(b, c)
    for (const p of [b, c]) expect(files(p, entry)).toEqual({ '표.xlsx': '고친 내용' })
    await quiet(b, c)
  })
  it('첨부를 고친 기록은, 그것을 모르는 컴퓨터가 영구 삭제해도 고친 첨부와 함께 남는다', async () => {
    const { pcs, entry, id } = await attached(['A', 'B'])
    const [a, b] = pcs as [Pc, Pc]
    save(pathOf(a, id), '고친 내용')
    b.core.entries.remove([entry])
    b.core.attachments.cleanup(b.core.entries.purge([entry]))
    await settle(a, b)
    for (const p of pcs) {
      expect(p.core.entries.get(entry)).not.toBeNull()
      expect(files(p, entry)).toEqual({ '표.xlsx': '고친 내용' })
    }
    await quiet(a, b)
  })
  it('하루에 스무 번 넘게 바뀌는 파일은 저장이 멎은 뒤에 보낸다', async () => {
    const { pcs, entry } = await attached(['A', 'B'])
    const [a, b] = pcs as [Pc, Pc]
    const edit = async (i: number, seconds: number): Promise<void> => {
      save(pathOf(a, a.core.attachments.list(entry)[0]!.id), `${i}번째`, seconds)
      await a.sync()
      await b.sync()
    }
    for (let i = 0; i <= 20; i++) await edit(i, 60 + i)
    expect(files(b, entry)).toEqual({ '표.xlsx': '20번째' })
    await edit(21, 60)
    expect(files(b, entry)).toEqual({ '표.xlsx': '20번째' })
    expect(await a.sync()).toMatchObject({ waiting: false, held: '첨부 ‘표.xlsx’를 아직 보내지 않았습니다. 하루에 20번 넘게 바뀌어, 저장이 30분 멎거나 앱을 끝낼 때 보냅니다.' })
    await edit(22, 31 * 60)
    expect(files(b, entry)).toEqual({ '표.xlsx': '22번째' })
    expect((await a.sync()).held).toBeNull()
    // 앱을 끝낼 때는 기다리지 않는다
    await edit(23, 60)
    expect(files(b, entry)).toEqual({ '표.xlsx': '22번째' })
    a.last = true
    await a.sync()
    await b.sync()
    expect(files(b, entry)).toEqual({ '표.xlsx': '23번째' })
  })
})
