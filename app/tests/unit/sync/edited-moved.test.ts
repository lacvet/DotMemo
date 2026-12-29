/** 고친 첨부를 보내기 전에 폴더를 옮겨 새로 이을 때를 본다 */
import { readFileSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { tempDir } from '../services/helpers'
import { attached, COPY, files, link, older, openInApp, pathOf, type Pc, quiet, rejoin, save, settle, team, trash } from './attached'
import { locks, reads } from './busy'

vi.mock('node:fs', async (load) => (await import('./busy')).busyFs(load))
afterEach(() => { vi.restoreAllMocks(); locks.clear(); reads.length = 0 })

describe('고친 뒤 보내기 전에 폴더를 옮길 때', () => {
  const main = (p: Pc, entry: string): string | null => {
    const f = p.core.attachments.resolvePath('표.xlsx', entry)
    return f && readFileSync(f, 'utf8')
  }
  const all = (p: Pc, entry: string): (string | null)[] => Object.values(files(p, entry)).sort()
  const move = async (pcs: Pc[], shared = join(tempDir(), 'new')): Promise<Pc[]> => {
    const out: Pc[] = []
    for (const p of pcs) out.push(await link(p.name, p.core, shared, p.opened))
    return out
  }
  // 엑셀 파일로 보이게 한다. 형식이 맞지 않으면 고친 것으로 다루지 않는다
  const FIRST = 'PK처음'
  const contents = ['PK가', 'PK나', 'PK다', 'PK라']

  it.each([['예전 쪽이 먼저', 1], ['고친 쪽이 먼저', 0]] as const)('%s 이어도 고친 파일이 원래 이름을 쓴다', async (_n, first) => {
    for (const mine of contents) {
      const { pcs, entry, id } = await attached(['A', 'B'], FIRST)
      save(pathOf(pcs[0]!, id), mine)
      const moved = await move(pcs)
      const told = (await settle(moved[first]!, moved[1 - first]!)).flatMap((r) => r.conflicts)
      // 고친 쪽이 먼저면 나중에 이은 컴퓨터는 폴더의 것이 고친 것인지 복원한 것인지 모른다. 그때만 제 파일을 사본으로 남긴다
      for (const p of moved) expect(files(p, entry)).toEqual(first ? { '표.xlsx': mine } : { '표.xlsx': mine, [COPY]: FIRST })
      expect(told).toEqual(first ? [] : [{ id: entry, title: `${COPY} (회의)` }])
      await quiet(...moved)
    }
  })
  it('떼었다가 되돌려 고친 첨부도 고친 파일이 원래 이름을 쓴다', async () => {
    for (const mine of contents) {
      const { pcs, entry, id } = await attached(['A', 'B'], FIRST)
      const [a] = pcs as [Pc, Pc]
      const undo = a.core.attachments.remove(id)!
      await a.sync()
      a.core.attachments.undoRemove(undo)
      save(pathOf(a, id), mine)
      const [x, y] = (await move(pcs)) as [Pc, Pc]
      await settle(y, x)
      for (const p of [x, y]) expect(files(p, entry)).toEqual({ '표.xlsx': mine })
      await quiet(x, y)
    }
  })
  it('세 컴퓨터가 서로를 보지 못한 채 따로 이어도 목록이 같아지고, 고친 파일은 모두 남는다', async () => {
    for (const order of [[0, 1, 2], [2, 0, 1], [1, 2, 0]]) {
      const { pcs, entry, id } = await attached(['A', 'B', 'C'], FIRST)
      save(pathOf(pcs[0]!, id), 'PKA가 고침')
      save(pathOf(pcs[1]!, id), 'PKB가 고침')
      const moved = await move(pcs)
      const dir = (p: Pc): string => join(p.folder.root, 'devices', p.folder.device)
      for (const p of moved) {
        await p.sync()
        renameSync(dir(p), join(p.folder.root, `${p.folder.device}.away`))
      }
      for (const p of moved) renameSync(join(p.folder.root, `${p.folder.device}.away`), dir(p))
      const now = order.map((i) => moved[i]!)
      const told = (await settle(...now, ...now)).flatMap((r) => r.conflicts)
      for (const p of moved) {
        expect(all(p, entry)).toEqual(all(moved[0]!, entry))
        expect(all(p, entry)).toEqual(expect.arrayContaining(['PKA가 고침', 'PKB가 고침']))
        expect(main(p, entry)).toBe(main(moved[0]!, entry))
        expect(trash(p).filter((t) => t !== FIRST && !all(p, entry).includes(t))).toEqual([])
      }
      expect(told.length).toBeGreaterThan(0)
      await quiet(...moved)
    }
  })
  it('새 폴더에 예전 버전이 있으면 고친 파일을 그 자리에 둔 채 알리고, 업데이트하면 보낸다', async () => {
    const { pcs, entry, id } = await attached(['A', '예전 PC'], FIRST)
    save(pathOf(pcs[0]!, id), 'PK고친 내용')
    const [a, o] = (await move(pcs)) as [Pc, Pc]
    const upgrade = older(o)
    await o.sync()
    for (let i = 0; i < 3; i++) {
      expect(await a.sync()).toMatchObject({ conflicts: [], held: '고친 첨부 ‘표.xlsx’를 아직 보내지 않았습니다. ‘예전 PC’의 DotMemo를 업데이트하면 보냅니다. 쓰지 않는 컴퓨터면 목록에서 빼세요.' })
      await o.sync()
      expect([main(a, entry), main(o, entry)]).toEqual(['PK고친 내용', FIRST])
    }
    upgrade()
    await settle(o, a)
    for (const p of [a, o]) expect(files(p, entry)).toEqual({ '표.xlsx': 'PK고친 내용' })
    await quiet(a, o)
  })
  it('형식이 달라진 파일은 고친 것으로 보내지 않는다', async () => {
    const [a, b] = (await team(['회사', '집'])) as [Pc, Pc]
    const entry = a.core.entries.create({ title: '회의' }).id
    const { id } = a.core.attachments.addBytes(entry, Buffer.from('PK\x03\x04처음'), '표.xlsx', '')
    await settle(a, b)
    save(pathOf(a, id), '<DRM>암호화한 내용')
    const [x, y] = (await move([a, b])) as [Pc, Pc]
    await y.sync()
    expect((await x.sync()).held).toContain('형식이 달라졌습니다')
    await settle(x, y)
    expect(files(y, entry)).toEqual({ '표.xlsx': 'PK\x03\x04처음' })
    expect(trash(y)).toEqual([])
  })
  it('열어 둔 프로그램이 받은 파일을 덮어 저장한 채 다시 이으면, 덮인 파일도 남는다', async () => {
    const { pcs, entry, id } = await attached(['A', 'B'], FIRST)
    const [a, b] = pcs as [Pc, Pc]
    const at = openInApp(b, id)
    save(pathOf(a, id), 'PKA가 고침')
    await settle(a, b)
    save(at, 'PKB가 처음 내용에서 고침', 30)
    const again = await rejoin(b)
    const told = (await settle(again, a)).flatMap((r) => r.conflicts)
    expect(told).toContainEqual({ id: entry, title: `${COPY} (회의)` })
    for (const p of [a, again]) expect(all(p, entry)).toEqual(['PKA가 고침', 'PKB가 처음 내용에서 고침'])
    await quiet(a, again)
  })
})
