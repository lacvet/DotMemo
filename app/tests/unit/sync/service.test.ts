import { randomUUID } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SyncConflict, SyncJoined, SyncState } from '../../../src/shared/types'
import type { Core } from '../../../src/main/core'
import { readImage, replaceImage } from '../../../src/main/services/image-edit'
import { SyncService } from '../../../src/main/services/sync'
import { SyncStore } from '../../../src/main/services/sync/store'
import { openCore, tempDir } from '../services/helpers'

const services: SyncService[] = []
afterEach(async () => { for (const s of services.splice(0)) await s.shutdown() })

interface Pc { core: Core; sync: SyncService; states: SyncState[]; conflicts: SyncConflict[]; joined: SyncJoined[]; config: string }
function start(core: Core, name: string, config = join(tempDir(), 'sync.json')): Pc {
  const states: SyncState[] = []
  const conflicts: SyncConflict[] = []
  const joined: SyncJoined[] = []
  const sync = new SyncService(core, { configFile: config, name, platform: 'darwin', flush: async () => {}, changed: (s) => states.push(s), conflict: (c) => conflicts.push(...c), joined: (j) => joined.push(j) })
  services.push(sync)
  return { core, sync, states, conflicts, joined, config }
}

describe('두 컴퓨터 맞추기 켜기와 끄기', () => {
  it('폴더를 고르면 백업하고 맞추며, 다시 시작해도 이어진다', async () => {
    const shared = tempDir()
    const [a, b] = [start(await openCore(), '맥'), start(await openCore(), '회사')]
    const id = a.core.entries.create({ title: '기록', content: '본문' }).id
    expect(a.sync.state().status).toBe('off')
    expect(await a.sync.inspect(shared)).toMatchObject({ folder: join(shared, 'SNotion-Sync'), exists: false, peers: [] })
    expect(readdirSync(shared)).toEqual([])
    expect(await a.sync.enable(shared)).toMatchObject({ status: 'ok', pending: 0, peers: [] })
    expect(readdirSync(join(a.core.paths.autoBackups, 'Sync'))).toHaveLength(1)
    expect(await b.sync.inspect(shared)).toMatchObject({ exists: true, peers: [{ name: '맥' }] })
    expect(await b.sync.enable(shared)).toMatchObject({ status: 'ok', peers: [{ name: '맥' }] })
    expect(b.core.entries.get(id)?.content).toBe('본문')
    expect((await a.sync.runNow()).peers).toMatchObject([{ name: '회사', platform: 'darwin' }])

    const again = start(a.core, '맥', a.config)
    a.core.entries.update(id, { content: '다시 시작한 뒤' })
    expect((await again.sync.runNow()).status).toBe('ok')
    await b.sync.runNow()
    expect(b.core.entries.get(id)?.content).toBe('다시 시작한 뒤')
  })
  it('데이터 폴더 안이나 바깥 폴더는 고를 수 없다', async () => {
    const a = start(await openCore(), '맥')
    await expect(a.sync.inspect(join(a.core.paths.dataDir, 'x'))).rejects.toThrow('데이터 폴더 안')
    expect((await a.sync.inspect(tempDir())).exists).toBe(false)
  })
  it('같은 곳을 다르게 고치면 사본을 알린다', async () => {
    const shared = tempDir()
    const [a, b] = [start(await openCore(), '맥'), start(await openCore(), '회사')]
    const id = a.core.entries.create({ title: '계획', content: '미정' }).id
    await a.sync.enable(shared)
    await b.sync.enable(shared)
    a.core.entries.update(id, { content: '1월' })
    b.core.entries.update(id, { content: '2월' })
    await a.sync.runNow()
    const s = await b.sync.runNow()
    expect(b.conflicts).toMatchObject([{ title: '계획 (충돌 사본)' }])
    expect(s.conflicts).toEqual(b.conflicts)
  })
  it('다시 이으면 어느 쪽 것을 썼는지 한 번 알린다', async () => {
    const shared = tempDir()
    const [a, b] = [start(await openCore(), '맥'), start(await openCore(), '회사')]
    const ids = ['가', '나'].map((t) => a.core.entries.create({ title: t, content: '맥 내용' }).id)
    for (const id of ids) b.core.db.run("INSERT INTO entries (id,title,content,entry_date,updated_at) VALUES (?,?,?,'2026-01-01','2020-01-01T00:00:00.000Z')", [id, '회사 제목', '회사 내용'])
    // 폴더를 처음 만든 쪽은 받은 것이 없다
    expect((await a.sync.enable(shared)).joined).toBeNull()
    expect(a.joined).toEqual([])
    const s = await b.sync.enable(shared)
    expect(s.joined).toMatchObject({ entries: 2, kept: 2 })
    expect(s.joined!.list.map((x) => x.id).sort()).toEqual([...ids].sort())
    expect(b.joined).toHaveLength(1)
    expect(b.core.snapshots.list(ids[0]!).map((x) => x.content)).toContain('회사 내용')
    await b.sync.runNow()
    expect(b.joined).toHaveLength(1)
  })
  it('예전 백업으로 되돌리면 멈추고, 다시 이으면 합친다', async () => {
    const shared = tempDir()
    const [a, b] = [start(await openCore(), '맥'), start(await openCore(), '회사')]
    const id = a.core.entries.create({ title: '기록', content: '처음' }).id
    await a.sync.enable(shared)
    await b.sync.enable(shared)
    a.core.db.exec('PRAGMA wal_checkpoint(TRUNCATE)')
    const old = join(tempDir(), 'old.db')
    copyFileSync(a.core.paths.db, old)
    a.core.entries.update(id, { content: '나중' })
    await a.sync.runNow()
    await a.core.withClosedDb(() => {
      for (const x of ['', '-wal', '-shm']) rmSync(a.core.paths.db + x, { force: true })
      copyFileSync(old, a.core.paths.db)
    })
    const paused = await a.sync.runNow()
    expect(paused).toMatchObject({ status: 'paused' })
    expect(paused.message).toContain('복원')
    const lost = a.core.entries.create({ title: '되돌린 뒤 쓴 기록' }).id
    expect(await a.sync.enable(paused.folder!)).toMatchObject({ status: 'ok' })
    await b.sync.runNow()
    expect(a.core.entries.get(id)?.content).toBe('나중')
    expect(b.core.entries.get(lost)).not.toBeNull()
    expect(b.core.entries.list()).toHaveLength(2)
  })
  it('폴더가 끊기면 이유를 보여 주고, 돌아오면 저절로 풀린다', async () => {
    const shared = tempDir()
    const a = start(await openCore(), '맥')
    await a.sync.enable(shared)
    const root = join(shared, 'SNotion-Sync')
    renameSync(root, `${root}-x`)
    a.core.entries.create({ title: '끊긴 동안' })
    expect(await a.sync.runNow()).toMatchObject({ status: 'error', pending: 1 })
    expect(existsSync(root)).toBe(false)
    renameSync(`${root}-x`, root)
    expect(await a.sync.runNow()).toMatchObject({ status: 'ok', pending: 0, message: null })
  })
  describe('오래 멈추면 알린다', () => {
    const MIN = 60_000
    afterEach(() => vi.useRealTimers())
    const cut = async () => {
      vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-21T09:00:00') })
      const shared = tempDir()
      const core = await openCore()
      const pc = start(core, '맥')
      await pc.sync.enable(shared)
      const root = join(shared, 'SNotion-Sync')
      /** 시계를 밀고 한 번 맞춘다 */
      const wait = async (minutes: number, sync = pc.sync) => { vi.setSystemTime(Date.now() + minutes * MIN); return (await sync.runNow()).stalled }
      return { ...pc, wait, off: () => renameSync(root, `${root}-x`), on: () => renameSync(`${root}-x`, root) }
    }
    it('올리지 못한 변경이 있으면 30분, 없으면 하루 뒤에 알리고, 이어지면 사라진다', async () => {
      const { core, wait, off, on } = await cut()
      expect(await wait(1)).toBeNull()
      off()
      expect(await wait(1)).toBeNull()
      core.entries.create({ title: '끊긴 동안' })
      expect(await wait(29)).toBeNull()
      expect(await wait(2)).toEqual({ message: expect.stringContaining('동기화 폴더를 찾을 수 없습니다'), lastAt: new Date('2026-12-21T09:01:00').toISOString() })
      on()
      expect(await wait(1)).toBeNull()
      off()
      expect(await wait(60)).toBeNull()
      expect(await wait(22 * 60)).toBeNull()
      expect(await wait(2 * 60)).not.toBeNull()
    })
    it('다섯 번 5분씩 끊겨도 알리지 않는다', async () => {
      const { core, wait, off, on } = await cut()
      for (let i = 0; i < 5; i++) {
        core.entries.create({ title: `기록 ${i}` })
        off()
        for (const m of [1, 2, 2]) expect(await wait(m)).toBeNull()
        on()
        expect(await wait(1)).toBeNull()
      }
    })
    it('앱을 다시 켜도 멈춘 때를 기억하고, 켠 직후 2분은 기다린다', async () => {
      const { core, sync, config, wait, off } = await cut()
      await sync.shutdown()
      off()
      vi.setSystemTime(new Date('2026-12-23T09:00:00'))
      const again = start(core, '맥', config)
      expect(await wait(0, again.sync)).toBeNull()
      expect(await wait(1, again.sync)).toBeNull()
      expect(await wait(1, again.sync)).toEqual({ message: expect.any(String), lastAt: new Date('2026-12-21T09:00:00').toISOString() })
      expect((await again.sync.disable()).stalled).toBeNull()
    })
    it('백업을 복원해 멈춘 것도 알린다. 쓰지 않으면 알리지 않는다', async () => {
      const { core, wait } = await cut()
      core.db.run("UPDATE sync_meta SET value = 'x' WHERE key = 'token'")
      expect(await wait(0)).toBeNull()
      expect(await wait(31)).toMatchObject({ message: expect.stringContaining('백업을 복원했거나') })
      const none = start(await openCore(), '회사')
      expect(await wait(3 * 24 * 60, none.sync)).toBeNull()
      expect(existsSync(none.config)).toBe(false)
    })
    it('5.11이 적은 설정에서도 이어지고, 맞춘 때를 매번 적지 않는다', async () => {
      const { config, wait } = await cut()
      const saved = () => JSON.parse(readFileSync(config, 'utf8')) as { lastAt?: string }
      const { lastAt, ...old } = saved()
      expect(lastAt).toBe(new Date('2026-12-21T09:00:00').toISOString())
      writeFileSync(config, JSON.stringify(old))
      await wait(9)
      expect(saved().lastAt).toBeUndefined()
      await wait(2)
      expect(saved().lastAt).toBe(new Date('2026-12-21T09:11:00').toISOString())
    })
  })
  it('다른 컴퓨터의 백업을 복원해 남은 동기화 표는 시작할 때 지운다', async () => {
    const a = start(await openCore(), '맥')
    await a.sync.enable(tempDir())
    start(a.core, '회사')
    expect(a.core.db.hasTable('sync_meta')).toBe(false)
  })
  it('설정은 데이터 폴더에 넣지 않는다', async () => {
    const a = start(await openCore(), '맥')
    await a.sync.enable(tempDir())
    expect(existsSync(join(a.core.paths.dataDir, 'sync.json'))).toBe(false)
    expect(JSON.parse(readFileSync(a.config, 'utf8'))).toMatchObject({ enabled: true })
  })
})

describe('껐다가 다시 켜기', () => {
  const devices = (shared: string): string[] => readdirSync(join(shared, 'SNotion-Sync', 'devices'))
  const own = (p: Pc): string => (JSON.parse(readFileSync(p.config, 'utf8')) as { device: string }).device
  /** 이 컴퓨터가 마지막으로 올린 묶음에 든 항목 */
  const lastBatch = (shared: string, p: Pc): string[] => {
    const dir = join(shared, 'SNotion-Sync', 'devices', own(p), 'items')
    return (JSON.parse(gunzipSync(readFileSync(join(dir, readdirSync(dir).sort().at(-1)!))).toString('utf8')) as { kind: string; id: string }[]).map((w) => `${w.kind}:${w.id}`).sort()
  }
  const ids = (p: Pc): string[] => p.core.entries.list().map((e) => e.title).sort()
  async function pair(): Promise<{ shared: string; a: Pc; b: Pc; id: Record<string, string> }> {
    const shared = tempDir()
    const [a, b] = [start(await openCore(), '맥'), start(await openCore(), '회사')]
    const id: Record<string, string> = {}
    for (const t of ['그대로', '영구 삭제', '휴지통', '태그', '줄']) id[t] = a.core.entries.create({ title: t, content: '첫 줄\n가운데\n끝 줄', tags: ['회의'] }).id
    await a.sync.enable(shared)
    await b.sync.enable(shared)
    await a.sync.runNow()
    return { shared, a, b, id }
  }
  const both = async (a: Pc, b: Pc): Promise<void> => { for (const p of [a, b, a]) await p.sync.runNow() }

  it('끈 동안 지우고 뺀 것이 되살아나지 않고, 바뀐 것만 올린다', async () => {
    const { shared, a, b, id } = await pair()
    const me = own(a)
    expect((await a.sync.disable()).status).toBe('off')
    a.core.entries.remove([id['영구 삭제']!, id['휴지통']!])
    a.core.purge([id['영구 삭제']!])
    a.core.entries.update(id['태그']!, { tags: [], isPinned: true })
    expect(await a.sync.inspect(shared)).toMatchObject({ resume: true, peers: [{ name: '회사' }] })
    expect(await a.sync.enable(shared)).toMatchObject({ status: 'ok', joined: null })
    expect(own(a)).toBe(me)
    expect(devices(shared)).toHaveLength(2)
    expect(lastBatch(shared, a)).toEqual([`entry:${id['영구 삭제']}`, `entry:${id['태그']}`, `entry:${id['휴지통']}`].sort())
    await both(a, b)
    for (const p of [a, b]) {
      expect(p.core.entries.get(id['영구 삭제']!)).toBeNull()
      expect(p.core.entries.trashedIds()).toEqual([id['휴지통']])
      expect(p.core.entries.get(id['태그']!)).toMatchObject({ tags: [], isPinned: true })
      expect(ids(p)).toEqual(['그대로', '줄', '태그'])
    }
  })
  it('끈 동안 다른 컴퓨터에서 지운 기록은 여기서도 지우고, 여기서 고쳤으면 남긴다', async () => {
    const { shared, a, b, id } = await pair()
    await a.sync.disable()
    b.core.entries.remove([id['영구 삭제']!, id['줄']!])
    b.core.purge([id['영구 삭제']!, id['줄']!])
    a.core.entries.update(id['줄']!, { content: '여기서 고침' })
    await b.sync.runNow()
    await a.sync.enable(shared)
    await both(a, b)
    for (const p of [a, b]) {
      expect(p.core.entries.get(id['영구 삭제']!)).toBeNull()
      expect(p.core.entries.get(id['줄']!)?.content).toBe('여기서 고침')
    }
  })
  it('끈 동안 양쪽에서 다른 줄을 고치면 두 줄이 모두 남는다', async () => {
    const { shared, a, b, id } = await pair()
    await a.sync.disable()
    a.core.entries.update(id['줄']!, { content: '맥에서 고침\n가운데\n끝 줄' })
    b.core.entries.update(id['줄']!, { content: '첫 줄\n가운데\n회사에서 고침' })
    await b.sync.runNow()
    await a.sync.enable(shared)
    await both(a, b)
    for (const p of [a, b]) expect(p.core.entries.get(id['줄']!)?.content).toBe('맥에서 고침\n가운데\n회사에서 고침')
    expect(a.conflicts).toEqual([])
  })
  it('끈 채로 앱을 여러 번 켜도 이어지고, 끈 동안에는 폴더에 쓰지 않는다', async () => {
    const { shared, a, b, id } = await pair()
    await a.sync.disable()
    const before = lastBatch(shared, a)
    let p = a
    for (let i = 0; i < 3; i++) {
      p = start(a.core, '맥', a.config)
      p.core.entries.update(id['줄']!, { content: `고침 ${i}` })
      expect((await p.sync.runNow()).status).toBe('off')
      await p.sync.shutdown()
    }
    expect(p.sync.state()).toMatchObject({ status: 'off', folder: null, resume: join(shared, 'SNotion-Sync') })
    expect(lastBatch(shared, a)).toEqual(before)
    await p.sync.enable(shared)
    await both(p, b)
    expect(b.core.entries.get(id['줄']!)?.content).toBe('고침 2')
    expect(devices(shared)).toHaveLength(2)
  })
  it('백업을 복원했거나 다른 폴더를 고르면 새로 시작한다. 이 컴퓨터의 자리만 없어졌으면 이어서 맞춘다', async () => {
    const { shared, a, b, id } = await pair()
    const copy = join(tempDir(), 'old.db')
    a.core.db.exec('PRAGMA wal_checkpoint(TRUNCATE)')
    copyFileSync(a.core.paths.db, copy)
    a.core.entries.update(id['줄']!, { content: '나중' })
    await a.sync.runNow()
    const first = own(a)
    // 예전 백업
    await a.sync.disable()
    await a.core.withClosedDb(() => {
      for (const x of ['', '-wal', '-shm']) rmSync(a.core.paths.db + x, { force: true })
      copyFileSync(copy, a.core.paths.db)
    })
    expect((await a.sync.inspect(shared)).resume).toBe(false)
    await a.sync.enable(shared)
    const second = own(a)
    expect(second).not.toBe(first)
    expect(a.core.entries.get(id['줄']!)?.content).toBe('나중')
    expect(devices(shared).sort()).toEqual([own(b), second].sort())
    // 폴더에서 자리가 지워짐
    await a.sync.disable()
    rmSync(join(shared, 'SNotion-Sync', 'devices', second), { recursive: true })
    a.core.entries.update(id['줄']!, { content: '끈 동안 고침' })
    expect((await a.sync.inspect(shared)).resume).toBe(true)
    await a.sync.enable(shared)
    expect(own(a)).toBe(second)
    expect(devices(shared).sort()).toEqual([own(b), second].sort())
    await b.sync.runNow()
    expect(b.core.entries.get(id['줄']!)?.content).toBe('끈 동안 고침')
    // 다른 폴더
    await a.sync.disable()
    const third = own(a)
    const other = tempDir()
    expect((await a.sync.inspect(other)).resume).toBe(false)
    await a.sync.enable(other)
    expect(own(a)).not.toBe(third)
    expect(devices(other)).toEqual([own(a)])
  })
  it('새로 시작해도 휴지통에 넣은 기록이 돌아오지 않는다', async () => {
    const { shared, a, b, id } = await pair()
    await a.sync.disable()
    await new Promise((r) => setTimeout(r, 5))
    a.core.entries.remove([id['휴지통']!])
    rmSync(join(shared, 'SNotion-Sync', 'devices', own(a)), { recursive: true })
    await a.sync.enable(shared)
    await both(a, b)
    for (const p of [a, b]) expect(p.core.entries.trashedIds()).toEqual([id['휴지통']])
  })
  it('5.6에서 끈 상태는 새로 시작하고, 설정이 없거나 다른 데이터베이스의 표면 지운다', async () => {
    const { shared, a, b } = await pair()
    await a.sync.disable()
    const cfg = JSON.parse(readFileSync(a.config, 'utf8')) as Record<string, unknown>
    // 5.6은 끌 때 표를 지웠다
    new SyncStore(a.core).remove()
    const old = start(a.core, '맥', a.config)
    expect(old.sync.state()).toMatchObject({ status: 'off', resume: null })
    await old.sync.enable(shared)
    await both(old, b)
    expect(old.core.entries.list()).toHaveLength(5)
    expect(devices(shared)).toHaveLength(2)
    await old.sync.disable()
    writeFileSync(a.config, JSON.stringify({ ...cfg, token: '다른 것' }))
    start(a.core, '맥', a.config)
    expect(a.core.db.all("SELECT name FROM sqlite_master WHERE name GLOB 'sync_*'")).toEqual([])
  })
})

describe('첨부를 앱에서 열고 고칠 때', () => {
  const file = (p: Pc, id: string): string => p.core.attachments.resolvePath(p.core.attachments.get(id)!.filePath, p.core.attachments.get(id)!.entryId)!
  const save = (f: string, text: string, seconds: number): void => { writeFileSync(f, text); const t = Date.now() / 1000 - seconds; utimesSync(f, t, t) }
  const list = (p: Pc, entry: string): string[] => p.core.attachments.list(entry).map((a) => `${a.fileName}=${readFileSync(file(p, a.id), 'utf8')}`).sort()
  async function pair(): Promise<{ a: Pc; b: Pc; entry: string; id: string }> {
    const shared = tempDir()
    const [a, b] = [start(await openCore(), '맥'), start(await openCore(), '회사')]
    const entry = a.core.entries.create({ title: '회의' }).id
    const { id } = a.core.attachments.addBytes(entry, Buffer.from('처음'), '표.xlsx', '')
    await a.sync.enable(shared)
    await b.sync.enable(shared)
    await a.sync.runNow()
    for (const p of [a, b]) save(file(p, id), '처음', 3600)
    return { a, b, entry, id }
  }
  it.each([['앱을 다시 켜도', false], ['새 폴더로 바꾸어도', true]])('연 뒤에 받은 파일을 덮어 저장하면 받은 파일을 사본으로 남긴다: %s 잊지 않는다', async (_n, anew) => {
    const { a, b, entry, id } = await pair()
    // 본문의 링크로 열든 첨부 목록에서 열든 같다
    b.sync.noteOpened(anew ? id : b.core.attachments.get(id)!.ref)
    save(file(a, id), '맥에서 고침', 60)
    await a.sync.runNow()
    await b.sync.runNow()
    expect(list(b, entry)).toEqual(['표.xlsx=맥에서 고침'])
    const next = tempDir()
    if (anew) for (const p of [a, b]) await p.sync.enable(next)
    const again = start(b.core, '회사', b.config)
    save(file(again, again.core.attachments.list(entry)[0]!.id), '회사에서 처음 것을 고침', 30)
    await again.sync.runNow()
    expect(again.conflicts).toEqual([{ id: entry, title: '표 (충돌 사본).xlsx (회의)' }])
    await a.sync.runNow()
    for (const p of [a, again]) expect(list(p, entry)).toEqual(['표 (충돌 사본).xlsx=맥에서 고침', '표.xlsx=회사에서 처음 것을 고침'])
  })
  it('받은 파일을 덮어 저장한 뒤 맞추기 전에 앱에서 다시 열어도, 받은 파일을 사본으로 남긴다', async () => {
    const { a, b, entry, id } = await pair()
    b.sync.noteOpened(id)
    save(file(a, id), '맥에서 고침', 60)
    await a.sync.runNow()
    await b.sync.runNow()
    const cur = b.core.attachments.list(entry)[0]!.id
    save(file(b, cur), '회사에서 처음 것을 고침', 30)
    b.sync.noteOpened(cur)
    save(file(b, cur), '다시 열어 또 고침', 20)
    await b.sync.runNow()
    expect(b.conflicts).toEqual([{ id: entry, title: '표 (충돌 사본).xlsx (회의)' }])
    await a.sync.runNow()
    for (const p of [a, b]) expect(list(p, entry)).toEqual(['표 (충돌 사본).xlsx=맥에서 고침', '표.xlsx=다시 열어 또 고침'])
  })
  it.each([['앱에서 가리면 사본을 남기지 않고', true], ['다른 프로그램으로 저장하면 사본을 남긴다', false]])('열어 본 그림이 다른 컴퓨터의 것으로 바뀐 뒤 고친다: %s', async (_n, inApp) => {
    const { a, b, entry } = await pair()
    const png = (text: string): Buffer => Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.from(text)])
    const past = (f: string): void => utimesSync(f, new Date(Date.now() - 60_000), new Date(Date.now() - 60_000))
    const { ref } = a.core.attachments.addBytes(entry, png('원래'), '화면.png', '')
    const at = (p: typeof a): string => p.core.attachments.resolvePath(ref, entry)!
    past(at(a))
    await a.sync.runNow()
    await b.sync.runNow()
    b.sync.noteOpened(ref)
    const cover = async (p: typeof a, text: string): Promise<void> => replaceImage(p.core, ref, entry, png(text), (await readImage(p.core, ref, entry)).stamp, null, (x) => p.sync.noteOpened(x))
    await cover(a, '한 곳 가림')
    past(at(a))
    await a.sync.runNow()
    await b.sync.runNow()
    expect(readFileSync(at(b)).equals(png('한 곳 가림'))).toBe(true)
    if (inApp) await cover(b, '두 곳 가림')
    else writeFileSync(at(b), png('두 곳 가림'))
    past(at(b))
    await b.sync.runNow()
    await a.sync.runNow()
    for (const p of [a, b]) expect(p.core.attachments.list(entry).filter((x) => x.fileName.startsWith('화면'))).toHaveLength(inApp ? 1 : 2)
    expect(readFileSync(at(a)).equals(png('두 곳 가림'))).toBe(true)
  })
  it('연 지 이레가 지난 것은 잊고, 맞추기를 켜지 않았으면 적지 않는다', async () => {
    const { b, id } = await pair()
    b.sync.noteOpened(id)
    const opened = (): [string, { at: string }][] => (JSON.parse(readFileSync(b.config, 'utf8')) as { opened: [string, { at: string }][] }).opened
    expect(opened()).toHaveLength(1)
    const other = b.core.attachments.addBytes(b.core.attachments.get(id)!.entryId, Buffer.from('둘'), '둘.xlsx', '').id
    const now = Date.now()
    vi.spyOn(Date, 'now').mockReturnValue(now + 8 * 86_400_000)
    b.sync.noteOpened(other)
    vi.restoreAllMocks()
    expect(opened().map(([name]) => name.split('/').at(-1))).toEqual(['둘.xlsx'])
    const off = start(await openCore(), '혼자')
    off.sync.noteOpened(off.core.attachments.addBytes(off.core.entries.create({ title: '글' }).id, Buffer.from('하나'), '하나.txt', '').id)
    expect(existsSync(off.config)).toBe(false)
  })
  it('자주 바뀌어 미룬 첨부는 앱을 끝낼 때 보낸다', async () => {
    const { a, b, entry } = await pair()
    for (let i = 0; i <= 21; i++) {
      save(file(a, a.core.attachments.list(entry)[0]!.id), `${i}번째`, 100 - i)
      await a.sync.runNow()
    }
    expect(a.sync.state()).toMatchObject({ waiting: false, held: expect.stringContaining('하루에 20번 넘게 바뀌어') })
    await b.sync.runNow()
    expect(list(b, entry)).toEqual(['표.xlsx=20번째'])
    await a.sync.shutdown()
    await b.sync.runNow()
    expect(list(b, entry)).toEqual(['표.xlsx=21번째'])
  })
})

it('기록 1만 개도 화면을 멈추지 않고 맞춘다', async () => {
  const shared = tempDir()
  const [a, b] = [start(await openCore(), '맥'), start(await openCore(), '회사')]
  const body = `# 회의\n\n${Array.from({ length: 30 }, (_, i) => `- [ ] 할 일 ${i} 내용을 적습니다`).join('\n')}`
  a.core.db.tx(() => { for (let i = 0; i < 10_000; i++) a.core.db.run("INSERT INTO entries (id,title,content,entry_date,created_at,updated_at) VALUES (?,?,?,'2026-01-01','2026-01-01T00:00:00Z','2026-01-01T00:00:00Z')", [randomUUID(), `기록 ${i}`, `${body}\n${i}`]) })
  mkdirSync(shared, { recursive: true })
  let longest = 0
  let last = performance.now()
  const tick = setInterval(() => { longest = Math.max(longest, performance.now() - last); last = performance.now() }, 1)
  const t = performance.now()
  await a.sync.enable(shared)
  const up = performance.now() - t
  await b.sync.enable(shared)
  const down = performance.now() - t - up
  const idle = performance.now()
  await b.sync.runNow()
  const quiet = performance.now() - idle
  clearInterval(tick)
  console.log({ up: Math.round(up), down: Math.round(down), quiet: Math.round(quiet), longest: Math.round(longest) })
  expect(b.core.entries.list({ limit: 20_000 }).length).toBe(10_000)
  expect(quiet).toBeLessThan(500)
}, 60_000)
