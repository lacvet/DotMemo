/** 설정에서 쓰지 않는 컴퓨터를 빼는 것 */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Core } from '../../../src/main/core'
import { type SyncHost, SyncService } from '../../../src/main/services/sync'
import { openCore, tempDir } from '../services/helpers'

describe('설정에서 빼기', () => {
  const services: SyncService[] = []
  beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2026-03-02T00:00:00Z') }) })
  afterEach(async () => { for (const s of services.splice(0)) await s.shutdown(); vi.useRealTimers(); vi.restoreAllMocks() })
  /** 켜 둔 채 한 시간이 지난다 */
  const hour = async (...syncs: SyncService[]): Promise<void> => {
    for (let i = 0; i < 6; i++) {
      vi.setSystemTime(Date.now() + 10 * 60_000)
      for (const s of syncs) await s.runNow()
    }
  }
  const start = (core: Core, name: string): { core: Core; sync: SyncService; host: SyncHost } => {
    const host: SyncHost = { configFile: join(tempDir(), 'sync.json'), name, platform: 'darwin', flush: async () => {}, changed: () => {}, conflict: () => {}, joined: () => {} }
    const sync = new SyncService(core, host)
    services.push(sync)
    return { core, sync, host }
  }
  it('목록에서 골라 빼고, 쓰던 컴퓨터를 뺐으면 다시 나타나 이어진다', async () => {
    const shared = tempDir()
    const [a, b] = [start(await openCore(), '집'), start(await openCore(), '회사')]
    const id = b.core.entries.create({ title: '회의', content: '회사에서' }).id
    await b.sync.enable(shared)
    await a.sync.enable(shared)
    await b.sync.runNow()
    const [peer] = (await a.sync.runNow()).peers
    expect(peer).toMatchObject({ name: '회사' })
    await hour(a.sync)
    expect((await a.sync.removePeer(peer!.device)).state.peers).toEqual([])
    await expect(a.sync.removePeer(peer!.device)).rejects.toThrow('이미 빠진')
    expect(a.core.entries.get(id)?.content).toBe('회사에서')
    b.core.entries.update(id, { content: '회사에서 또' })
    await b.sync.runNow()
    expect((await a.sync.runNow()).peers).toMatchObject([{ name: '회사', device: peer!.device }])
    expect(a.core.entries.get(id)?.content).toBe('회사에서 또')
    // 끈 뒤에 뺀 컴퓨터도 다시 켜면 그동안 지우고 고친 것부터 이어서 맞춘다
    const gone = a.core.entries.create({ title: '지울 것' }).id
    await a.sync.runNow()
    await b.sync.runNow()
    await b.sync.disable()
    b.core.entries.remove([gone])
    b.core.entries.purge([gone])
    b.core.entries.update(id, { content: '꺼 두고 고침' })
    expect((await a.sync.removePeer(peer!.device)).state.peers).toEqual([])
    expect(b.sync.state().resume).not.toBeNull()
    await b.sync.enable(shared)
    await a.sync.runNow()
    expect([a.core.entries.get(gone), a.core.entries.get(id)?.content]).toEqual([null, '꺼 두고 고침'])
  })
  it('꺼 두었다 켠 뒤 한 시간은 빼지 않는다. 그사이 그 컴퓨터가 올린 것이 늦게 올 수 있다', async () => {
    const shared = tempDir()
    const [a, b] = [start(await openCore(), '새 PC'), start(await openCore(), '예전 PC')]
    await b.sync.enable(shared)
    await a.sync.enable(shared)
    const { device } = (await a.sync.runNow()).peers[0]!
    // 이제 막 이었다
    await expect(a.sync.removePeer(device)).rejects.toThrow('한 시간이 지나야 뺄 수 있습니다')
    await hour(a.sync)
    // a를 끈 사이 b가 올렸다. a를 켜자마자 보이는 폴더는 끄기 전의 모습이다
    const slot = join(shared, 'SNotion-Sync', 'devices', device)
    const [stale, fresh] = [`${tempDir()}/stale`, `${tempDir()}/fresh`]
    cpSync(slot, stale, { recursive: true })
    vi.setSystemTime(Date.now() + 14 * 3_600_000)
    const id = b.core.entries.create({ title: '마지막으로 쓴 것' }).id
    await b.sync.runNow()
    renameSync(slot, fresh)
    cpSync(stale, slot, { recursive: true })
    await expect(a.sync.removePeer(device)).rejects.toThrow(' 60분 뒤에 다시 하세요.')
    expect(existsSync(slot)).toBe(true)
    // 새 모습이 도착했다
    rmSync(slot, { recursive: true })
    renameSync(fresh, slot)
    await hour(a.sync)
    expect((await a.sync.removePeer(device)).state.peers).toEqual([])
    expect(a.core.entries.get(id)?.title).toBe('마지막으로 쓴 것')
  })
  it('앱만 껐다 켜면 다시 기다리지 않는다', async () => {
    const shared = tempDir()
    const [a, b] = [start(await openCore(), '집'), start(await openCore(), '회사')]
    await b.sync.enable(shared)
    await a.sync.enable(shared)
    await hour(a.sync)
    await a.sync.shutdown()
    const next = new SyncService(a.core, a.host)
    services.push(next)
    vi.setSystemTime(Date.now() + 60_000)
    const { device } = (await next.runNow()).peers[0]!
    expect((await next.removePeer(device)).state.peers).toEqual([])
  })
  it('맞추기 시작한 때를 적지 못했으면 이제 막 시작한 것으로 본다', async () => {
    const shared = tempDir()
    const [a, b] = [start(await openCore(), '집'), start(await openCore(), '회사')]
    await b.sync.enable(shared)
    await a.sync.enable(shared)
    await hour(a.sync)
    await a.sync.shutdown()
    // 5.12.3에서 올린 뒤 처음 켰고, 설정 파일을 쓸 수 없다
    const { since, ...old } = JSON.parse(readFileSync(a.host.configFile, 'utf8')) as Record<string, unknown>
    expect(since).toBeTypeOf('string')
    writeFileSync(a.host.configFile, JSON.stringify(old))
    mkdirSync(`${a.host.configFile}.tmp`)
    const next = new SyncService(a.core, a.host)
    services.push(next)
    const { device } = (await next.runNow()).peers[0]!
    await expect(next.removePeer(device)).rejects.toThrow(' 60분 뒤에 다시 하세요.')
  })
  it('예전에 적어 둔 때가 남아 있어도, 오래 꺼 두었다 켰으면 설정 파일을 쓸 수 없을 때에도 한 시간을 기다린다', async () => {
    const shared = tempDir()
    const [a, b] = [start(await openCore(), '집'), start(await openCore(), '회사')]
    await b.sync.enable(shared)
    await a.sync.enable(shared)
    await hour(a.sync)
    await a.sync.shutdown()
    vi.setSystemTime(Date.now() + 14 * 86_400_000)
    mkdirSync(`${a.host.configFile}.tmp`)
    const next = new SyncService(a.core, a.host)
    services.push(next)
    const { device } = (await next.runNow()).peers[0]!
    await expect(next.removePeer(device)).rejects.toThrow(' 60분 뒤에 다시 하세요.')
  })
  it('올리던 중에 맞추기를 끈 컴퓨터를 빼면 올라온 것을 모두 받고, 남은 것이 있을 수 있다고 알린다', async () => {
    const shared = tempDir()
    const [a, b] = [start(await openCore(), '집'), start(await openCore(), '회사')]
    b.core.entries.create({ title: '옛 기록' })
    await a.sync.enable(shared)
    await b.sync.enable(shared)
    const { device } = (await a.sync.runNow()).peers[0]!
    const slot = join(shared, 'SNotion-Sync', 'devices', device)
    const there = (): number[] => readdirSync(join(slot, 'items')).filter((n) => n.endsWith('.gz')).map((n) => Number(n.slice(0, 8)))
    b.core.db.tx(() => { for (let i = 0; i < 3000; i++) b.core.entries.create({ title: `가져온 ${i}`, content: `내용 ${i}` }) })
    const going = b.sync.runNow()
    while (there().length < 4) await new Promise((r) => setImmediate(r))
    await b.sync.disable()
    await going
    const { live } = JSON.parse(readFileSync(join(slot, 'head.json'), 'utf8')) as { live: number[] }
    const extra = there().filter((n) => n > Math.max(...live)).length
    expect(extra).toBeGreaterThan(0)
    await hour(a.sync)
    expect(await a.sync.removePeer(device)).toMatchObject({ state: { peers: [] }, loss: null, stopped: true })
    expect(a.core.entries.list({}).length).toBe(1 + extra * 500)
    await b.sync.enable(shared)
    await a.sync.runNow()
    expect(a.core.entries.list({}).length).toBe(3001)
  })
  it('오지 않은 파일이 있으면 빼지 않고 이름을 알리고, 확인한 것만 버리고 뺀다', async () => {
    const shared = tempDir()
    const [a, b] = [start(await openCore(), '집'), start(await openCore(), '회사')]
    const id = b.core.entries.create({ title: '회의', content: '마지막 날 씀' }).id
    b.core.attachments.addBytes(id, Buffer.from('계약서'), '계약서.txt', '')
    await b.sync.enable(shared)
    const [device] = readdirSync(join(shared, 'SNotion-Sync', 'devices')) as [string]
    rmSync(join(shared, 'SNotion-Sync', 'devices', device, 'files'), { recursive: true })
    await a.sync.enable(shared)
    await hour(a.sync)
    const asked = await a.sync.removePeer(device)
    expect(asked).toMatchObject({ state: { peers: [{ device }] }, loss: { files: ['계약서.txt (회의)'], batches: 0 } })
    expect(await a.sync.removePeer(device, asked.loss!.keys)).toMatchObject({ state: { peers: [], waiting: false }, loss: null, stopped: false })
    expect(a.core.entries.get(id)?.content).toBe('마지막 날 씀')
  })
  it('빼면서 받은 글이 이 컴퓨터에서 고친 것과 부딪히면, 여느 때처럼 충돌을 알린다', async () => {
    const shared = tempDir()
    const [a, b] = [start(await openCore(), '집'), start(await openCore(), '회사')]
    const id = b.core.entries.create({ title: '회의', content: '처음' }).id
    await b.sync.enable(shared)
    await a.sync.enable(shared)
    await hour(a.sync, b.sync)
    const { device } = a.sync.state().peers[0]!
    const file = join(shared, 'SNotion-Sync', 'devices', device, 'head.json')
    const head = readFileSync(file)
    b.core.entries.update(id, { content: '회사에서 고침' })
    await b.sync.runNow()
    await b.sync.disable()
    // 마지막 묶음만 오고 목록은 오지 않았다
    writeFileSync(file, head)
    a.core.entries.update(id, { content: '집에서 고침' })
    expect((await a.sync.runNow()).conflicts).toEqual([])
    const told = vi.spyOn(a.host, 'conflict')
    expect(await a.sync.removePeer(device)).toMatchObject({ state: { peers: [], conflicts: [{ title: '회의 (충돌 사본)' }] }, stopped: true })
    expect(told).toHaveBeenCalledTimes(1)
    expect(a.core.entries.list({}).map((e) => a.core.entries.get(e.id)!.content).sort()).toEqual(['집에서 고침', '회사에서 고침'])
  })
  it('폴더가 끊겼으면 그 까닭을 알리고 빼지 않는다', async () => {
    const shared = tempDir()
    const [a, b] = [start(await openCore(), '집'), start(await openCore(), '회사')]
    await b.sync.enable(shared)
    await a.sync.enable(shared)
    const [peer] = a.sync.state().peers
    renameSync(shared, `${shared}-away`)
    await expect(a.sync.removePeer(peer!.device)).rejects.toThrow('동기화 폴더를 찾을 수 없습니다')
    renameSync(`${shared}-away`, shared)
    expect((await a.sync.runNow()).peers).toHaveLength(1)
  })
})
