/** 붙인 뒤 첫 맞추기가 끝나기 전에 다른 프로그램에서 고쳐 저장한 첨부가 다른 컴퓨터에 가는지 본다 */
import { randomUUID } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Core } from '../../../src/main/core'
import { DataPaths } from '../../../src/main/db/paths'
import { SyncEngine, type SyncResult } from '../../../src/main/services/sync/engine'
import { SyncFolder } from '../../../src/main/services/sync/folder'
import { SyncStore } from '../../../src/main/services/sync/store'

let root: string
let clock: number
const open: Core[] = []
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'snotion-edited-'))
  clock = Date.parse('2026-12-22T00:00:00Z')
})
afterEach(() => {
  for (const c of open.splice(0)) c.close()
  rmSync(root, { recursive: true, force: true })
})

interface Pc { core: Core; sync(): Promise<SyncResult> }
async function start(name: string): Promise<Pc> {
  const core = await Core.open(new DataPaths('', join(root, name)))
  open.push(core)
  const store = new SyncStore(core)
  store.setup('t')
  const folder = new SyncFolder(join(root, 'shared'), randomUUID().replaceAll('-', '').slice(0, 12))
  const mark = await folder.create()
  const engine = new SyncEngine(core, store, folder, { name, platform: 'test', flush: async () => {}, now: () => new Date((clock += 1000)) })
  return { core, sync: () => engine.run(mark) }
}
const settle = async (...pcs: Pc[]): Promise<void> => { for (let i = 0; i < 4; i++) for (const p of pcs) await p.sync() }
const pathOf = ({ core }: Pc, id: string): string | null => { const a = core.attachments.get(id); return a && core.attachments.resolvePath(a.filePath, a.entryId) }
const textOf = (p: Pc, id: string): string | null => { const f = pathOf(p, id); return f && existsSync(f) ? readFileSync(f, 'utf8') : null }

describe('첨부를 붙인 뒤 다른 프로그램에서 고쳐 저장했을 때', () => {
  const NEXT = '엑셀에서 고쳐 저장한 내용'
  /** 붙이고, 고쳐 저장할 자리를 준다 */
  async function attached(names: string[]): Promise<{ pcs: Pc[]; entry: string; id: string; save(): void }> {
    const pcs: Pc[] = []
    for (const n of names) pcs.push(await start(n))
    const entry = pcs[0]!.core.entries.create({ title: '회의' }).id
    await settle(...pcs)
    const id = pcs[0]!.core.attachments.addBytes(entry, new TextEncoder().encode('처음'), '표.xlsx', '').id
    return { pcs, entry, id, save: () => writeFileSync(pathOf(pcs[0]!, id)!, NEXT) }
  }
  const check = async (pcs: Pc[], id: string): Promise<void> => {
    await settle(...pcs)
    expect(pcs.map((p) => textOf(p, id))).toEqual(pcs.map(() => NEXT))
    for (const p of pcs) {
      expect(p.core.attachments.get(id)?.fileSize).toBe(Buffer.byteLength(NEXT))
      expect(p.core.db.all('SELECT * FROM sync_waiting')).toEqual([])
    }
    // 고친 것이 없으면 더 올리지 않는다
    for (let i = 0; i < 5; i++) for (const p of pcs) expect(await p.sync()).toMatchObject({ sent: 0, received: 0, waiting: false })
  }

  it('첫 맞추기 전에 고쳤으면 고친 파일이 모든 컴퓨터에 간다', async () => {
    const { pcs, id, save } = await attached(['A', 'B', 'C'])
    save()
    await check(pcs, id)
  })

  it('요약값을 잰 뒤 올리기 직전에 고쳐도, 올린 파일과 알린 값이 맞는다', async () => {
    const { pcs, id, save } = await attached(['A', 'B', 'C'])
    const find = SyncFolder.prototype.findFile
    const spy = vi.spyOn(SyncFolder.prototype, 'findFile').mockImplementationOnce(async function (this: SyncFolder, ...x) { save(); return find.apply(this, x) })
    await pcs[0]!.sync()
    expect(spy).toHaveBeenCalled()
    spy.mockRestore()
    await check(pcs, id)
  })
})
