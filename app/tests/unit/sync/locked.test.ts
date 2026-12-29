import { randomUUID } from 'node:crypto'
import { chmodSync, existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Core } from '../../../src/main/core'
import { FileLocked, heldText } from '../../../src/main/locked'
import { SyncEngine, type SyncResult } from '../../../src/main/services/sync/engine'
import { SyncFolder } from '../../../src/main/services/sync/folder'
import { SyncStore } from '../../../src/main/services/sync/store'
import { openCore, tempDir } from '../services/helpers'

// 윈도우에서 다른 프로그램이 연 파일을 흉내 낸다. move: 엑셀처럼 읽을 수는 있으나 옮기거나 지우지 못함, read: 읽지도 못함
const locks = vi.hoisted(() => new Map<string, 'move' | 'read'>())
const busy = vi.hoisted(() => (p: unknown, ...modes: string[]): void => {
  const mode = typeof p === 'string' ? locks.get(p) : undefined
  if (mode && modes.includes(mode)) throw Object.assign(new Error(`EBUSY: resource busy or locked, '${p as string}'`), { code: 'EBUSY' })
})
vi.mock('node:fs', async (load) => {
  const fs = await load<typeof import('node:fs')>()
  const over = {
    renameSync: (a: string, b: string) => { busy(a, 'move', 'read'); fs.renameSync(a, b) },
    rmSync: (p: string, o?: import('node:fs').RmOptions) => { busy(p, 'move', 'read'); fs.rmSync(p, o) },
    createReadStream: (p: string, o?: object) => { busy(p, 'read'); return fs.createReadStream(p, o) }
  }
  return { ...fs, ...over, default: { ...fs, ...over } }
})
vi.mock('node:fs/promises', async (load) => {
  const fs = await load<typeof import('node:fs/promises')>()
  const over = {
    open: async (p: string, f?: string) => { busy(p, 'read'); return fs.open(p, f) },
    copyFile: async (a: string, b: string, m?: number) => { busy(a, 'read'); return fs.copyFile(a, b, m) }
  }
  return { ...fs, ...over, default: { ...fs, ...over } }
})
afterEach(() => locks.clear())

interface Pc { core: Core; store: SyncStore; sync(): Promise<SyncResult> }
async function pair(): Promise<[Pc, Pc, string]> {
  const shared = join(tempDir(), 'shared')
  let clock = Date.parse('2026-12-24T00:00:00Z')
  const start = async (name: string): Promise<Pc> => {
    const core = await openCore()
    const store = new SyncStore(core)
    store.setup('t')
    const folder = new SyncFolder(shared, randomUUID().replaceAll('-', '').slice(0, 12))
    const mark = await folder.create()
    const engine = new SyncEngine(core, store, folder, { name, platform: 'test', flush: async () => {}, now: () => new Date((clock += 1000)) })
    return { core, store, sync: () => engine.run(mark) }
  }
  return [await start('A'), await start('B'), shared]
}
const settle = async (...pcs: Pc[]): Promise<void> => { for (let i = 0; i < 3; i++) for (const p of pcs) await p.sync() }
const attach = (p: Pc, entry: string, text: string, name = '표.xlsx'): string => p.core.attachments.addBytes(entry, new TextEncoder().encode(text), name, '').id
const fileOf = (p: Pc, id: string): string => { const a = p.core.attachments.get(id)!; return p.core.attachments.resolvePath(a.filePath, a.entryId)! }
const OPEN = '‘표.xlsx’ 파일이 다른 프로그램에서 열려 있습니다.'

describe('다른 프로그램이 연 첨부', () => {
  it('다른 컴퓨터가 지운 첨부가 열려 있어도 나머지는 모두 맞추고, 닫으면 마저 지운다', async () => {
    const [a, b] = await pair()
    const entry = a.core.entries.create({ title: '회의', content: '처음' }).id
    const file = attach(a, entry, '하나')
    await settle(a, b)
    const path = fileOf(b, file)
    locks.set(path, 'move')
    a.core.attachments.remove(file)
    a.core.entries.update(entry, { content: 'A가 고침' })
    const other = b.core.entries.create({ title: 'B의 글', content: 'B가 씀' }).id
    await a.sync()
    const r = await b.sync()
    expect(r).toMatchObject({ waiting: false, held: `${OPEN} 닫으면 이어서 맞춥니다. 나머지는 맞췄습니다.` })
    await settle(a, b)
    expect(b.core.entries.get(entry)?.content).toBe('A가 고침')
    expect(a.core.entries.get(other)?.content).toBe('B가 씀')
    expect(readFileSync(path, 'utf8')).toBe('하나')
    locks.clear()
    expect((await b.sync()).held).toBeNull()
    await settle(a, b)
    for (const p of [a, b]) expect(p.core.attachments.list(entry)).toEqual([])
    expect(existsSync(path)).toBe(false)
    expect(b.core.attachments.trash().map((x) => x.fileName)).toEqual(['표.xlsx'])
    expect(b.core.db.all('SELECT * FROM sync_waiting')).toEqual([])
  })

  it('열린 파일을 같은 이름의 새 파일로 바꿨으면, 닫은 뒤 그 자리에 놓아 링크가 이어진다', async () => {
    const [a, b] = await pair()
    const entry = a.core.entries.create({ title: '회의' }).id
    const old = attach(a, entry, '하나')
    await settle(a, b)
    const path = fileOf(b, old)
    locks.set(path, 'move')
    a.core.attachments.remove(old)
    const next = attach(a, entry, '둘')
    await settle(a, b)
    expect(b.core.attachments.list(entry).map((x) => x.id)).toEqual([old])
    locks.clear()
    await settle(b, a)
    expect(b.core.attachments.list(entry).map((x) => x.id)).toEqual([next])
    expect(fileOf(b, next)).toBe(path)
    expect(readFileSync(path, 'utf8')).toBe('둘')
  })

  it('읽을 수 없는 새 첨부는 파일이 없다고 알리지 않고, 읽을 수 있을 때 올린다', async () => {
    const [a, b] = await pair()
    const entry = a.core.entries.create({ title: '회의', content: '처음' }).id
    const file = attach(a, entry, '하나')
    locks.set(fileOf(a, file), 'read')
    expect((await a.sync()).held).toContain(OPEN)
    await settle(b, a)
    expect(b.core.entries.get(entry)?.content).toBe('처음')
    expect(b.core.attachments.list(entry)).toEqual([])
    expect(a.store.pending()).toBe(1)
    locks.clear()
    await settle(a, b)
    expect(readFileSync(fileOf(b, file), 'utf8')).toBe('하나')
    expect(a.store.pending()).toBe(0)
  })

  it('요약값을 계산한 뒤에 잠겨도 그 첨부만 미루고, 여러 개면 몇 개인지 알린다', async () => {
    const [a, b, shared] = await pair()
    const entry = a.core.entries.create({ title: '회의', content: '처음' }).id
    const files = [attach(a, entry, '하나'), attach(a, entry, '둘', '계획.docx')]
    const read = SyncFolder.prototype.findFile
    const find = vi.spyOn(SyncFolder.prototype, 'findFile').mockImplementation(async function (this: SyncFolder, ...x) {
      for (const f of files) locks.set(fileOf(a, f), 'read')
      return read.apply(this, x)
    })
    expect((await a.sync()).held).toMatch(/^‘(표\.xlsx|계획\.docx)’ 외 1개 파일이 다른 프로그램에서 열려 있습니다\./)
    find.mockRestore()
    await b.sync()
    expect(b.core.entries.get(entry)?.content).toBe('처음')
    expect(b.core.attachments.list(entry)).toEqual([])
    locks.clear()
    await settle(a, b)
    expect(files.map((f) => readFileSync(fileOf(b, f), 'utf8'))).toEqual(['하나', '둘'])
    expect(readdirSync(join(shared, 'devices'))).toHaveLength(2)
  })

  it('폴더에 쓸 수 없는 것은 전처럼 오류로 알린다', async () => {
    const [a, , shared] = await pair()
    a.core.entries.create({ title: '회의' })
    chmodSync(shared, 0o500)
    try {
      await expect(a.sync()).rejects.toMatchObject({ code: 'EACCES' })
    } finally {
      chmodSync(shared, 0o700)
    }
  })

  it('지우기와 복원도 같은 말로 알리고, 아무것도 바뀌지 않는다', async () => {
    const c = await openCore()
    const entry = c.entries.create({ title: '회의' }).id
    const one = c.attachments.addBytes(entry, new Uint8Array([1]), '표.xlsx', '')
    const path = c.attachments.resolvePath(one.filePath, entry)!
    const again = `${OPEN} 닫은 뒤 다시 하세요.`
    locks.set(path, 'move')
    expect(() => c.attachments.remove(one.id)).toThrow(again)
    expect(c.attachments.list(entry).map((x) => x.id)).toEqual([one.id])
    expect(existsSync(path)).toBe(true)
    locks.clear()
    const undo = c.attachments.remove(one.id)!
    const stored = join(c.paths.attachmentTrash, ...undo.stored!.split('/'))
    locks.set(stored, 'move')
    expect(() => c.attachments.undoRemove(undo)).toThrow(again)
    expect(() => c.attachments.restoreTrash(undo.stored!)).toThrow(again)
    expect(c.attachments.list(entry)).toEqual([])
    // 여러 개를 비울 때는 나머지를 지우고 알린다
    const two = c.attachments.remove(c.attachments.addBytes(entry, new Uint8Array([2]), '그림.png', '').id)!
    expect(() => c.attachments.removeTrash([undo.stored!, two.stored!])).toThrow(again)
    expect(c.attachments.trash().map((x) => x.stored)).toEqual([undo.stored])
  })

  it('맥에서 권한이 없는 것은 열려 있다고 하지 않는다', () => {
    const e = Object.assign(new Error('x'), { code: 'EPERM' })
    expect(new FileLocked('/a/표.xlsx', e, 'win32').message).toBe(`${OPEN} 닫은 뒤 다시 하세요.`)
    expect(new FileLocked('/a/표.xlsx', e, 'darwin').message).toBe('‘표.xlsx’ 파일을 읽거나 옮길 권한이 없습니다.')
    expect(heldText([new FileLocked('/a/표.xlsx', e, 'darwin')])).toBe('‘표.xlsx’ 파일을 읽거나 옮길 권한이 없습니다. 나머지는 맞췄습니다.')
    expect(heldText([])).toBeNull()
  })
})
