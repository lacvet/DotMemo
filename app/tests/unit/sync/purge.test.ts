/** 영구 삭제한 컴퓨터가 상대의 고친 글을 받았을 때, 상대가 다시 켜지지 않아도 그 글이 남는지 본다 */
import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { Core } from '../../../src/main/core'
import { DataPaths } from '../../../src/main/db/paths'
import { SyncEngine } from '../../../src/main/services/sync/engine'
import { SyncFolder } from '../../../src/main/services/sync/folder'
import { SyncStore } from '../../../src/main/services/sync/store'

let root: string
let clock: number
const open: Core[] = []
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'snotion-purge-'))
  clock = Date.parse('2026-12-22T00:00:00Z')
})
afterEach(() => {
  for (const c of open.splice(0)) c.close()
  rmSync(root, { recursive: true, force: true })
})

interface Pc { core: Core; own: string; sync(): Promise<unknown> }
async function start(name: string): Promise<Pc> {
  const core = await Core.open(new DataPaths('', join(root, name)))
  open.push(core)
  const store = new SyncStore(core)
  store.setup('t')
  const device = randomUUID().replaceAll('-', '').slice(0, 12)
  const folder = new SyncFolder(join(root, 'shared'), device)
  const mark = await folder.create()
  const engine = new SyncEngine(core, store, folder, { name, platform: 'test', flush: async () => {}, now: () => new Date((clock += 1000)) })
  return { core, own: join(root, 'shared', 'devices', device), sync: () => engine.run(mark) }
}

describe('다른 컴퓨터가 고친 기록을 모르고 영구 삭제했을 때', () => {
  for (const how of ['손으로 비움', '30일이 지나 저절로 비움'] as const) for (const after of ['다시 켜지지 않음', '폴더에서 빠짐'] as const) it(`${how}, 고친 컴퓨터가 ${after}: 고친 글이 지운 컴퓨터와 새 컴퓨터에 있다`, async () => {
    const [a, b] = [await start('A'), await start('B')]
    const { id } = a.core.entries.create({ title: '회의', content: '처음' })
    for (let i = 0; i < 3; i++) for (const p of [a, b]) await p.sync()
    b.core.entries.update(id, { content: 'B가 고친 글' })
    await b.sync()

    a.core.entries.remove([id])
    if (how !== '손으로 비움') a.core.db.run("UPDATE entries SET deleted_at = '2026-01-01T00:00:00.000Z' WHERE id = ?", [id])
    expect(a.core.emptyTrash(how === '손으로 비움' ? undefined : 30)).toBe(1)
    expect(a.core.entries.get(id)).toBeNull()
    await a.sync()
    if (after === '폴더에서 빠짐') rmSync(b.own, { recursive: true })
    for (let i = 0; i < 3; i++) await a.sync()
    expect(a.core.entries.get(id)?.content).toBe('B가 고친 글')
    const c = await start('C')
    for (let i = 0; i < 2; i++) for (const p of [c, a]) await p.sync()
    expect(c.core.entries.get(id)?.content).toBe('B가 고친 글')
  })
})
