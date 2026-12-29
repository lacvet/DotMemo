/** 고친 첨부를 맞추는 도중에 꺼져도 이어서 맞추는지 본다 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { attached, COPY, files, openInApp, pathOf, type Pc, quiet, rejoin, save, settle, shaOf } from './attached'
import { locks, reads } from './busy'

vi.mock('node:fs', async (load) => (await import('./busy')).busyFs(load))
afterEach(() => { vi.restoreAllMocks(); locks.clear(); reads.length = 0 })

describe('맞추는 도중에 꺼졌을 때', () => {
  const [low, high] = ['가', '나'].sort((x, y) => (shaOf(x) < shaOf(y) ? -1 : 1)) as [string, string]
  /** 충돌 사본을 적은 뒤, 받은 파일을 놓기 전에 꺼진다. 앱이 스스로 되돌리지도 못한다 */
  const crash = async (p: Pc): Promise<void> => {
    const run = p.core.db.run.bind(p.core.db)
    let off = false
    const spies = [
      vi.spyOn(p.core.attachments, 'exchange').mockImplementation(() => { off = true; throw new Error('꺼짐') }),
      vi.spyOn(p.core.db, 'run').mockImplementation((sql, ...rest) => { if (off) throw new Error('꺼짐'); return run(sql, ...rest) })
    ]
    await expect(p.sync()).rejects.toThrow('꺼짐')
    for (const s of spies) s.mockRestore()
  }
  it.each([['이어서 맞출 때', false], ['다시 이을 때', true]])('이미 만든 충돌 사본을 %s 한 번 알린다', async (_n, fresh) => {
    const { pcs, entry, id } = await attached(['A', 'B'])
    const [a, b] = pcs as [Pc, Pc]
    save(pathOf(a, id), high)
    save(pathOf(b, id), low)
    await a.sync()
    await crash(b)
    expect(b.core.attachments.list(entry)).toHaveLength(2)
    const next = fresh ? await rejoin(b) : b
    const told = (await settle(next, a)).flatMap((r) => r.conflicts)
    expect(told).toEqual([{ id: entry, title: `${COPY} (회의)` }])
    for (const p of [a, next]) expect(files(p, entry)).toEqual({ '표.xlsx': high, [COPY]: low })
    await quiet(a, next)
  })
  it('받은 파일을 놓고 적기 전에 꺼진 뒤 열어 둔 프로그램이 저장해도, 받은 파일이 사본으로 남는다', async () => {
    const { pcs, entry, id } = await attached(['A', 'B'])
    const [a, b] = pcs as [Pc, Pc]
    save(pathOf(a, id), '첫 고침', 90)
    await settle(a, b)
    const at = openInApp(b, b.core.attachments.list(entry)[0]!.id)
    save(pathOf(a, a.core.attachments.list(entry)[0]!.id), 'A가 고침')
    await a.sync()
    // 파일만 놓였다
    save(at, 'A가 고침', 50)
    await b.sync()
    save(at, 'B가 첫 고침에서 고침', 30)
    expect((await b.sync()).conflicts).toEqual([{ id: entry, title: `${COPY} (회의)` }])
    await settle(a, b)
    for (const p of pcs) expect(files(p, entry)).toEqual({ '표.xlsx': 'B가 첫 고침에서 고침', [COPY]: 'A가 고침' })
    await quiet(a, b)
  })
})
