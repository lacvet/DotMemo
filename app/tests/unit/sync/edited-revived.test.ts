/** 백업이나 실행 취소로 예전 첨부가 돌아왔을 때 고친 첨부가 밀려나지 않는지 본다 */
import { randomUUID } from 'node:crypto'
import { readFileSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { editedId, outranks } from '../../../src/main/services/sync/edited'
import { SyncFolder } from '../../../src/main/services/sync/folder'
import { service, tempDir } from '../services/helpers'
import { attached, COPY, files, link, old, pathOf, type Pc, quiet, rejoin, save, settle, shaOf } from './attached'
import { locks, reads } from './busy'

vi.mock('node:fs', async (load) => (await import('./busy')).busyFs(load))
afterEach(() => { vi.restoreAllMocks(); locks.clear(); reads.length = 0 })

describe('예전 파일이 돌아올 때', () => {
  /** 예전 내용의 요약값이 고친 내용보다 클 때와 작을 때를 모두 본다 */
  const [low, mid, high] = ['가', '나', '다'].sort((x, y) => (shaOf(x) < shaOf(y) ? -1 : 1)) as [string, string, string]
  const cur = (p: Pc, entry: string): string => p.core.attachments.list(entry).find((a) => a.ref.endsWith('/표.xlsx'))!.id
  /** 본문의 링크가 가리키는 내용 */
  const linked = (p: Pc, entry: string): string | null => {
    const f = p.core.attachments.resolvePath('표.xlsx', entry)
    return f && readFileSync(f, 'utf8')
  }
  const texts = (p: Pc, entry: string): (string | null)[] => Object.values(files(p, entry)).sort()

  it('더 여러 번 고친 쪽이 원래 이름을 쓰고, 횟수가 같으면 요약값으로 정한다', () => {
    const id = randomUUID()
    const one = editedId(id, shaOf(high))
    const two = editedId(one, shaOf(low))
    expect(outranks(one, shaOf(high), id, shaOf('처음'))).toBe(true)
    expect(outranks(id, 'f'.repeat(64), one, shaOf(high))).toBe(false)
    expect(outranks(two, shaOf(low), one, shaOf(high))).toBe(true)
    expect(outranks(one, shaOf(high), editedId(id, shaOf(low)), shaOf(low))).toBe(true)
    // 아주 많이 고쳐도 id의 모양이 그대로다
    let x: string = id
    for (let i = 0; i < 4200; i++) x = editedId(x, shaOf(String(i)))
    expect(x).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-8fff-8[0-9a-f]{3}-[0-9a-f]{12}$/)
  })
  it.each([['처음 파일', false, low], ['처음 파일', false, high], ['한 번 고친 파일', true, low], ['한 번 고친 파일', true, high]])('백업에서 기록을 합쳐 %s이 돌아와도 고친 파일이 원래 이름을 쓴다 (%s, %s)', async (_n, twice, before) => {
    const { pcs, entry, id } = await attached(['A', 'B'], twice ? '처음' : before)
    const [a, b] = pcs as [Pc, Pc]
    if (twice) {
      save(pathOf(a, id), before)
      await settle(a, b)
    }
    const zip = join(tempDir(), 'b.zip')
    await service(b.core).create(zip)
    save(pathOf(a, cur(a, entry)), mid)
    await settle(a, b)
    await service(b.core).importLegacy(zip, 'merge')
    expect((await settle(b, a)).flatMap((r) => r.conflicts)).toEqual([])
    for (const p of pcs) {
      expect(linked(p, entry)).toBe(mid)
      expect(p.core.attachments.list(entry).map((f) => readFileSync(pathOf(p, f.id), 'utf8')).sort()).toEqual([before, mid].sort())
    }
    await quiet(a, b)
  })
  it.each([low, high])('떼어 둔 사이 고친 파일이 온 뒤 실행 취소를 해도 고친 파일이 원래 이름을 쓴다 (%s)', async (before) => {
    const { pcs, entry, id } = await attached(['A', 'B', 'C'], before)
    const [a, b] = pcs as [Pc, Pc]
    save(pathOf(a, id), mid)
    await a.sync()
    const undo = b.core.attachments.remove(id)!
    await b.sync()
    expect(texts(b, entry)).toEqual([mid])
    b.core.attachments.undoRemove(undo)
    expect((await settle(...pcs)).flatMap((r) => r.conflicts)).toEqual([])
    for (const p of pcs) {
      expect(linked(p, entry)).toBe(mid)
      expect(files(p, entry)).toEqual({ '표.xlsx': mid, '표_1.xlsx': before })
    }
    await quiet(...pcs)
    // 되돌린 첨부를 다시 떼고 되돌려도 하나다
    const again = b.core.attachments.remove(b.core.attachments.list(entry).find((x) => x.fileName === '표_1.xlsx')!.id)!
    await settle(...pcs)
    for (const p of pcs) expect(texts(p, entry)).toEqual([mid])
    b.core.attachments.undoRemove(again)
    await settle(...pcs)
    for (const p of pcs) expect(texts(p, entry)).toEqual([before, mid].sort())
    await quiet(...pcs)
  })
  it.each([low, high])('고친 파일이 오기 전에 실행 취소를 했으면 둘 다 남기고 고친 파일이 원래 이름을 쓴다 (%s)', async (before) => {
    const { pcs, entry, id } = await attached(['A', 'B'], before)
    const [a, b] = pcs as [Pc, Pc]
    save(pathOf(a, id), mid)
    const undo = b.core.attachments.remove(id)!
    await b.sync()
    b.core.attachments.undoRemove(undo)
    old(pathOf(b, id))
    await settle(a, b)
    for (const p of pcs) {
      expect(linked(p, entry)).toBe(mid)
      expect(texts(p, entry)).toEqual([before, mid].sort())
    }
    await quiet(a, b)
  })
  it.each([['그 폴더에', false, low], ['그 폴더에', false, high], ['새 폴더에', true, low], ['새 폴더에', true, high]])('예전 백업을 복원하고 %s 다시 이어도 고친 파일이 원래 이름을 쓴다 (%s, %s)', async (_n, fresh, before) => {
    const { pcs, entry, id } = await attached(['A', 'B'])
    const [a, b] = pcs as [Pc, Pc]
    save(pathOf(a, id), before)
    await settle(a, b)
    const zip = join(tempDir(), 'b.zip')
    await service(a.core).create(zip)
    save(pathOf(a, cur(a, entry)), mid)
    await settle(a, b)
    await service(a.core).restore(zip)
    old(pathOf(a, cur(a, entry)))
    const shared = join(tempDir(), 'new')
    const [x, y] = fresh ? [await link('A', a.core, shared), await link('B', b.core, shared)] : [await rejoin(a), b]
    await settle(x, y)
    for (const p of [x, y]) {
      expect(linked(p, entry)).toBe(mid)
      expect(texts(p, entry)).toContain(mid)
    }
    expect(texts(x, entry)).toEqual(texts(y, entry))
    await quiet(x, y)
  })
  it.each([low, high])('복원한 뒤 고치고 다시 이으면, 보낸 적 없는 그 내용을 사본으로 남기고 알린다 (%s)', async (mine) => {
    for (const twice of [false, true]) {
      const { pcs, entry, id } = await attached(['A', 'B', 'C'])
      const [a, b, c] = pcs as [Pc, Pc, Pc]
      if (twice) {
        save(pathOf(b, id), '첫 고침')
        await settle(...pcs)
      }
      const zip = join(tempDir(), 'b.zip')
      await service(b.core).create(zip)
      save(pathOf(a, cur(a, entry)), mid)
      await settle(...pcs)
      await service(b.core).restore(zip)
      save(pathOf(b, cur(b, entry)), mine, 30)
      const again = await rejoin(b)
      const told = (await settle(again, a, c)).flatMap((r) => r.conflicts)
      expect(told).toEqual([{ id: entry, title: `${COPY} (회의)` }])
      for (const p of [a, again, c]) expect(files(p, entry)).toEqual({ '표.xlsx': mid, [COPY]: mine })
      await quiet(a, again, c)
    }
  })
  it('다시 이을 때 같은 첨부의 파일이 아직 도착하지 않았으면, 나눌 때까지 이 컴퓨터의 것을 알리지 않는다', async () => {
    const { pcs, entry, id } = await attached(['A', 'B'])
    const [a, b] = pcs as [Pc, Pc]
    save(pathOf(b, id), '고침')
    const again = await rejoin(b)
    const store = join(a.folder.root, 'devices', a.folder.device, 'files', shaOf('처음').slice(0, 2), shaOf('처음'))
    renameSync(store, `${store}.away`)
    for (let i = 0; i < 3; i++) expect((await again.sync()).waiting).toBe(true)
    renameSync(`${store}.away`, store)
    await a.sync()
    expect(files(a, entry)).toEqual({ '표.xlsx': '처음' })
    await settle(again, a)
    for (const p of [again, a]) expect(files(p, entry)).toEqual({ '표.xlsx': '처음', [COPY]: '고침' })
    await quiet(again, a)
  })
  it('고친 횟수가 달라도 내용이 같아졌으면 하나로 둔다', async () => {
    for (const [one, two] of [[0, 1], [1, 0]] as const) {
      const { pcs, entry, id } = await attached(['A', 'B'])
      save(pathOf(pcs[one]!, id), '거치는 내용', 90)
      // 아직 올리지 않은 채 한 번 더 고친다
      const put = vi.spyOn(SyncFolder.prototype, 'putFile').mockRejectedValue(Object.assign(new Error('끊김'), { code: 'EIO' }))
      await pcs[one]!.sync().catch(() => {})
      put.mockRestore()
      save(pathOf(pcs[one]!, cur(pcs[one]!, entry)), '같은 내용')
      save(pathOf(pcs[two]!, id), '같은 내용')
      expect((await settle(...pcs)).flatMap((r) => r.conflicts)).toEqual([])
      for (const p of pcs) {
        expect(p.core.attachments.list(entry)).toHaveLength(1)
        expect(files(p, entry)).toEqual({ '표.xlsx': '같은 내용' })
      }
      await quiet(...pcs)
    }
  })
})
