/** 같은 첨부가 있는 컴퓨터 여럿을 만들고, 첨부를 고쳐 저장하고, 맞춘 결과를 본다. 고친 첨부의 시험들이 함께 쓴다 */
import { createHash, randomUUID } from 'node:crypto'
import { readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, vi } from 'vitest'
import type { Core } from '../../../src/main/core'
import type { Opened } from '../../../src/main/services/sync/edited'
import { SyncEngine, type SyncResult } from '../../../src/main/services/sync/engine'
import { type Head, SyncFolder } from '../../../src/main/services/sync/folder'
import { SyncStore } from '../../../src/main/services/sync/store'
import { openCore, tempDir } from '../services/helpers'

export interface Pc { name: string; core: Core; store: SyncStore; folder: SyncFolder; opened: Opened; last: boolean; sync(): Promise<SyncResult> }
/** 폴더에 새로 잇는다. 백업을 복원한 뒤 다시 잇는 것도 같다 */
export async function link(name: string, core: Core, shared: string, opened: Opened = new Map()): Promise<Pc> {
  const store = new SyncStore(core)
  store.setup('t')
  const folder = new SyncFolder(shared, randomUUID().replaceAll('-', '').slice(0, 12))
  const mark = await folder.create()
  const engine = new SyncEngine(core, store, folder, { name, platform: 'test', flush: async () => {}, opened, last: () => pc.last })
  const pc: Pc = { name, core, store, folder, opened, last: false, sync: () => engine.run(mark) }
  return pc
}
export async function team(names: string[], shared = join(tempDir(), 'shared')): Promise<Pc[]> {
  const out: Pc[] = []
  for (const name of names) out.push(await link(name, await openCore(), shared))
  return out
}
/** 다시 잇는다. 앱은 새 자리로 맞춘 뒤에 예전 자리를 지운다. lost: 예전 자리가 먼저 없어졌다 */
export const rejoin = async (p: Pc, lost = false): Promise<Pc> => {
  const drop = (): void => rmSync(join(p.folder.root, 'devices', p.folder.device), { recursive: true, force: true })
  if (lost) drop()
  const next = await link(p.name, p.core, p.folder.root, p.opened)
  const run = next.sync
  next.sync = async () => {
    const r = await run()
    if (next.store.meta('joined') === '1') drop()
    return r
  }
  return next
}
/** 앱에서 첨부를 열었다 */
export const openInApp = (p: Pc, id: string): string => {
  const file = pathOf(p, id)
  p.opened.set(p.core.attachments.toRef(file), { ids: [id], at: new Date().toISOString() })
  return file
}
export const settle = async (...pcs: Pc[]): Promise<SyncResult[]> => {
  const out: SyncResult[] = []
  for (let i = 0; i < 4; i++) for (const p of pcs) out.push(await p.sync())
  return out
}
export const pathOf = (p: Pc, id: string): string => { const a = p.core.attachments.get(id)!; return p.core.attachments.resolvePath(a.filePath, a.entryId)! }
export const old = (f: string, seconds = 60): void => { const t = Date.now() / 1000 - seconds; utimesSync(f, t, t) }
/** 다른 프로그램에서 고쳐 저장한다. 저장이 끝난 지 조금 지났다 */
export const save = (f: string, text: string, seconds?: number): void => { writeFileSync(f, text); old(f, seconds) }
export const shaOf = (text: string): string => createHash('sha256').update(text).digest('hex')
/** 기록에 붙은 파일의 이름과 내용. 파일이 없으면 null */
export const files = (p: Pc, entry: string): Record<string, string | null> => Object.fromEntries(p.core.attachments.list(entry).map((a) => {
  const f = p.core.attachments.resolvePath(a.filePath, a.entryId)
  if (f) expect(a.fileSize).toBe(statSync(f).size)
  return [a.fileName, f && readFileSync(f, 'utf8')]
}))
export const trash = (p: Pc): string[] => p.core.attachments.trash().map((t) => readFileSync(join(p.core.paths.attachmentTrash, ...t.stored.split('/')), 'utf8')).sort()
export const quiet = async (...pcs: Pc[]): Promise<void> => {
  for (let i = 0; i < 3; i++) for (const p of pcs) expect(await p.sync()).toMatchObject({ sent: 0, received: 0, waiting: false, held: null, conflicts: [] })
  for (const p of pcs) expect(p.core.db.all('SELECT * FROM sync_waiting')).toEqual([])
}
/** 모두에게 같은 첨부가 있다 */
export async function attached(names: string[], text = '처음', name = '표.xlsx'): Promise<{ pcs: Pc[]; entry: string; id: string }> {
  const pcs = await team(names)
  const entry = pcs[0]!.core.entries.create({ title: '회의', content: '자료: [표](표.xlsx)' }).id
  const id = pcs[0]!.core.attachments.addBytes(entry, Buffer.from(text), name, '').id
  await settle(...pcs)
  for (const p of pcs) expect(files(p, entry)).toEqual({ [name]: text })
  return { pcs, entry, id }
}
export const COPY = '표 (충돌 사본).xlsx'
/** 5.12.2까지의 앱은 아는 값의 세대를 1로 적는다. 돌려주는 함수를 부르면 업데이트한 것이 된다 */
export const older = (p: Pc): (() => void) => {
  const spy = vi.spyOn(p.folder, 'writeHead')
  const real = SyncFolder.prototype.writeHead
  spy.mockImplementation(function (this: SyncFolder, h: Omit<Head, 'format'>) { return real.call(p.folder, { ...h, knows: 1 }) })
  return () => spy.mockRestore()
}
