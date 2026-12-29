/** 맞춘 뒤에 고쳐 저장한 첨부가 다른 컴퓨터에 가는지, 그러면서 어느 쪽 파일도 조용히 사라지지 않는지 본다 */
import { readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SyncFolder } from '../../../src/main/services/sync/folder'
import { attached, files, old, pathOf, type Pc, quiet, save, settle, team, trash } from './attached'
import { locks, reads } from './busy'

vi.mock('node:fs', async (load) => (await import('./busy')).busyFs(load))
afterEach(() => { vi.restoreAllMocks(); locks.clear(); reads.length = 0 })

describe('맞춘 뒤에 고쳐 저장한 첨부', () => {
  it('다음에 맞출 때 모든 컴퓨터에 가고, 예전 파일은 받은 쪽의 휴지통에 남는다', async () => {
    const { pcs, entry, id } = await attached(['A', 'B', 'C'])
    const [a, b, c] = pcs as [Pc, Pc, Pc]
    const place = pathOf(b, id)
    save(pathOf(a, id), '고친 내용')
    await a.sync()
    expect(await b.sync()).toMatchObject({ received: 1, conflicts: [] })
    // 본문의 링크가 가리키는 자리 그대로다
    expect(readFileSync(place, 'utf8')).toBe('고친 내용')
    await settle(a, b, c)
    for (const p of pcs) expect(files(p, entry)).toEqual({ '표.xlsx': '고친 내용' })
    expect(pcs.map(trash)).toEqual([[], ['처음'], ['처음']])
    await quiet(...pcs)
    const [t] = b.core.attachments.trash()
    b.core.attachments.restoreTrash(t!.stored)
    expect(Object.values(files(b, entry)).sort()).toEqual(['고친 내용', '처음'])
  })

  it('번갈아 여러 번 고쳐도 이어지고, 새로 연결한 컴퓨터는 마지막 파일을 받는다', async () => {
    const { pcs, entry } = await attached(['A', 'B'])
    for (let i = 0; i < 6; i++) {
      const p = pcs[i % 2]!
      save(pathOf(p, p.core.attachments.list(entry)[0]!.id), `${i}번째`, 60 + i)
      await settle(...pcs)
      for (const q of pcs) expect(files(q, entry)).toEqual({ '표.xlsx': `${i}번째` })
    }
    // 처음 내용으로 되돌려도 된다
    const f = pathOf(pcs[0]!, pcs[0]!.core.attachments.list(entry)[0]!.id)
    for (const [i, text] of ['1번째', '처음', '1번째'].entries()) {
      save(f, text, 30 + i)
      await settle(...pcs)
      for (const q of pcs) expect(files(q, entry)).toEqual({ '표.xlsx': text })
    }
    const [d] = await team(['D'], pcs[0]!.folder.root)
    await settle(...pcs, d!)
    expect(files(d!, entry)).toEqual({ '표.xlsx': '1번째' })
    await quiet(...pcs, d!)
  })

  it('고친 시각만 바뀐 것은 고친 것으로 보지 않고, 바뀌지 않은 파일은 읽지 않는다', async () => {
    const { pcs, entry, id } = await attached(['A', 'B'])
    const [a, b] = pcs as [Pc, Pc]
    reads.length = 0
    await quiet(a, b)
    expect(reads).toEqual([])
    old(pathOf(a, id), 600)
    expect(await a.sync()).toMatchObject({ sent: 0 })
    expect(reads).toEqual([pathOf(a, id)])
    await quiet(a, b)
    expect(reads).toHaveLength(1)
    expect(a.core.attachments.list(entry).map((x) => x.id)).toEqual([id])
  })

  it('저장하는 도중의 파일은 올리지 않고, 잠깐 없는 것을 지운 것으로 보지 않는다', async () => {
    const { pcs, entry, id } = await attached(['A', 'B'])
    const [a, b] = pcs as [Pc, Pc]
    const f = pathOf(a, id)
    // 엑셀은 다른 이름으로 저장한 뒤 바꿔치기한다
    renameSync(f, `${f}.tmp`)
    await quiet(a, b)
    save(f, '')
    await quiet(a, b)
    // 방금 고친 파일은 아직 쓰는 중일 수 있다
    writeFileSync(f, '절반만')
    await quiet(a, b)
    expect(files(b, entry)).toEqual({ '표.xlsx': '처음' })
    save(f, '다 저장한 내용')
    await settle(a, b)
    expect(files(b, entry)).toEqual({ '표.xlsx': '다 저장한 내용' })
    await quiet(a, b)
  })

  it('요약값을 재는 동안이나 올리는 동안 또 고치면 다음에 보낸다', async () => {
    const { pcs, entry, id } = await attached(['A', 'B'])
    const [a, b] = pcs as [Pc, Pc]
    const f = pathOf(a, id)
    save(f, '한 번 고침')
    const find = SyncFolder.prototype.findFile
    const spy = vi.spyOn(SyncFolder.prototype, 'findFile').mockImplementationOnce(async function (this: SyncFolder, ...x) { save(f, '올리기 직전에 또 고침', 50); return find.apply(this, x) })
    await a.sync()
    expect(spy).toHaveBeenCalled()
    spy.mockRestore()
    await b.sync()
    expect(files(b, entry)).toEqual({ '표.xlsx': '처음' })
    await settle(a, b)
    for (const p of pcs) expect(files(p, entry)).toEqual({ '표.xlsx': '올리기 직전에 또 고침' })
    await quiet(a, b)
  })

  it('올리려는 때에 파일이 잠깐 없으면 다음에 보낸다', async () => {
    const { pcs, entry, id } = await attached(['A', 'B'])
    const [a, b] = pcs as [Pc, Pc]
    const f = pathOf(a, id)
    save(f, '고친 내용')
    const find = SyncFolder.prototype.findFile
    const spy = vi.spyOn(SyncFolder.prototype, 'findFile').mockImplementationOnce(async function (this: SyncFolder, ...x) { renameSync(f, `${f}.tmp`); return find.apply(this, x) })
    await a.sync()
    spy.mockRestore()
    await b.sync()
    expect(files(b, entry)).toEqual({ '표.xlsx': '처음' })
    renameSync(`${f}.tmp`, f)
    await settle(a, b)
    for (const p of pcs) expect(files(p, entry)).toEqual({ '표.xlsx': '고친 내용' })
    await quiet(a, b)
  })

  it('다른 컴퓨터에 파일이 아직 도착하지 않았으면 예전 파일을 그대로 쓴다', async () => {
    const { pcs, entry, id } = await attached(['A', 'B'])
    const [a, b] = pcs as [Pc, Pc]
    save(pathOf(a, id), '고친 내용')
    await a.sync()
    const find = vi.spyOn(SyncFolder.prototype, 'findFile').mockResolvedValue(null)
    expect(await b.sync()).toMatchObject({ waiting: true })
    expect(files(b, entry)).toEqual({ '표.xlsx': '처음' })
    find.mockRestore()
    await b.sync()
    expect(files(b, entry)).toEqual({ '표.xlsx': '고친 내용' })
    expect(trash(b)).toEqual(['처음'])
    await settle(a, b)
    await quiet(a, b)
  })

  it('받는 쪽이 파일을 열어 두었으면 미뤘다가 닫으면 바꾼다', async () => {
    const { pcs, entry, id } = await attached(['A', 'B'])
    const [a, b] = pcs as [Pc, Pc]
    const f = pathOf(b, id)
    save(pathOf(a, id), '고친 내용')
    await a.sync()
    locks.add(f)
    for (let i = 0; i < 2; i++) expect((await b.sync()).held).toBe('‘표.xlsx’ 파일이 다른 프로그램에서 열려 있습니다. 닫으면 이어서 맞춥니다. 나머지는 맞췄습니다.')
    expect(files(b, entry)).toEqual({ '표.xlsx': '처음' })
    expect(readdirSync(join(b.core.paths.attachments, entry))).toEqual(['표.xlsx'])
    locks.clear()
    expect(await b.sync()).toMatchObject({ held: null })
    expect(files(b, entry)).toEqual({ '표.xlsx': '고친 내용' })
    await settle(a, b)
    await quiet(a, b)
  })

  // 맥에서는 연 파일도 옮겨진다. 바꾸면 엑셀에서 저장할 때 받은 내용을 덮는다
  it.each(['~$표.xlsx', '.~lock.표.xlsx#'])('옆에 잠금 파일(%s)이 있으면 열려 있는 것으로 보고 미룬다', async (lock) => {
    const { pcs, entry, id } = await attached(['A', 'B'])
    const [a, b] = pcs as [Pc, Pc]
    const at = join(b.core.paths.attachments, entry, lock)
    writeFileSync(at, '')
    save(pathOf(a, id), '고친 내용')
    await a.sync()
    expect((await b.sync()).held).toMatch(/^‘표.xlsx’ 파일이 다른 프로그램에서 열려 있습니다/)
    expect(files(b, entry)).toEqual({ '표.xlsx': '처음' })
    // 열어 둔 채 저장하면 서로 다르게 고친 것이다. 어느 것도 사라지지 않는다
    save(pathOf(b, id), '열어 둔 채 고침')
    await settle(a, b)
    expect(Object.values(files(b, entry))).toContain('열어 둔 채 고침')
    renameSync(at, join(b.core.paths.dataDir, '닫음'))
    await settle(a, b)
    for (const p of pcs) expect(Object.values(files(p, entry)).sort()).toEqual(['고친 내용', '열어 둔 채 고침'])
    await quiet(a, b)
  })
  it('프로그램이 멈춰 남은 잠금 파일은 이레 뒤부터 보지 않는다', async () => {
    const { pcs, entry, id } = await attached(['A', 'B'])
    const [a, b] = pcs as [Pc, Pc]
    const lock = join(b.core.paths.attachments, entry, '~$표.xlsx')
    save(lock, '', 6.9 * 86_400)
    save(pathOf(a, id), '고친 내용')
    await settle(a, b)
    expect(files(b, entry)).toEqual({ '표.xlsx': '처음' })
    old(lock, 7.1 * 86_400)
    await settle(a, b)
    expect(files(b, entry)).toEqual({ '표.xlsx': '고친 내용' })
  })
})
