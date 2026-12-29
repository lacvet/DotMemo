/** 첨부 읽기를 언제 돌리고 멈추는지. 작업자는 가짜이고 시계도 가짜다 */
import { PictureReader } from '../../../src/main/services/file-search/ocr'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DataPaths } from '../../../src/main/db/paths'
import { type FileSearchDeps, FileSearchService } from '../../../src/main/services/file-search'
import { CHORE, FILE, type FileTextArgs, type FileTextResult } from '../../../src/main/services/file-search/batch'
import { LazyFileSearch, START_AFTER } from '../../../src/main/services/file-search/lazy'
import { release, Store } from '../../../src/main/services/file-search/store'
import type { FileSearchMode, FileSearchState } from '../../../src/shared/types'
import { openCore, tempDir } from './helpers'

interface Call { args: FileTextArgs; progress(phase: number, ref: string): void; done(r?: Partial<FileTextResult>): void; fail(e: Error): void }
const RESULT: FileTextResult = { docsLeft: 0, imagesLeft: 0, removed: 0, bytes: 0, dirty: false }

function fake(more: Partial<FileSearchDeps> = {}) {
  const calls: Call[] = []
  let current: Call | null = null
  let stops = 0
  const runner = {
    run: ((_name: string, args: FileTextArgs, progress: (p: number, m: string) => void) => new Promise<FileTextResult>((resolve, reject) => {
      current = { args, progress, done: (r) => { current = null; resolve({ ...RESULT, ...r }) }, fail: (e) => { current = null; reject(e) } }
      calls.push(current)
    })) as never,
    stop: async () => { stops++; current?.fail(new Error('stopped')) }
  }
  const paths = new DataPaths('', tempDir())
  const at = { mode: 'all' as FileSearchMode, busy: false, battery: false, free: 10 * 1024 ** 3, missing: null as string | null }
  const sent: FileSearchState[] = []
  const errors: unknown[] = []
  const deps: FileSearchDeps = {
    paths: () => ({ dataDir: paths.dataDir, searchText: paths.searchText, strayText: null, missing: at.missing }),
    mode: () => at.mode,
    // 첨부가 없는 데이터
    data: () => ({ all: () => [] }) as never,
    runner,
    busy: () => at.busy,
    onBattery: () => at.battery,
    freeBytes: () => at.free,
    // 그림 읽기는 pictures.test.ts가 본다
    idleSeconds: () => 0,
    room: () => 8 * 1024 ** 3,
    pictures: () => false,
    reader: new PictureReader(async () => { throw new Error('no reading window') }),
    broadcast: (s) => sent.push(s),
    onError: (e) => errors.push(e),
    ...more
  }
  return { deps, at, calls, sent, errors, paths, stops: () => stops, last: () => calls.at(-1)! }
}
const tick = (ms = 0): Promise<unknown> => vi.advanceTimersByTimeAsync(ms)
const index = (dir: string): void => {
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'files.db'), 'x')
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

async function started(more?: Partial<FileSearchDeps>) {
  const f = fake(more)
  const s = new FileSearchService(f.deps)
  await s.start()
  await tick()
  return { ...f, s }
}

describe('읽기를 돌리기', () => {
  it('남은 문서가 있으면 이어서 띄우고, 다 읽으면 멈춘다', async () => {
    const f = await started()
    expect(f.calls).toHaveLength(1)
    expect(f.last().args).toMatchObject({ mode: 'all', rest: 1, tidy: true, limitMs: 20_000 })
    f.last().done({ docsLeft: 3 })
    await tick(1000)
    expect(f.calls).toHaveLength(2)
    expect(f.last().args.tidy).toBe(false)
    f.last().done()
    await tick(60 * 60_000)
    expect(f.calls).toHaveLength(2)
    expect(f.errors).toEqual([])
  })

  it('첨부가 바뀌면 3초 뒤, 기록만 바뀌면 60초 뒤에 다시 맞춘다', async () => {
    const f = await started()
    f.last().done()
    await tick()
    f.s.changed('tags')
    await tick(120_000)
    expect(f.calls).toHaveLength(1)
    f.s.changed('entries')
    await tick(59_000)
    expect(f.calls).toHaveLength(1)
    f.s.changed('attachments')
    await tick(3000)
    expect(f.calls).toHaveLength(2)
  })

  it('지운 글이 남아 있으면 10분 뒤에 한 번 더 돈다', async () => {
    const f = await started()
    f.last().done({ dirty: true })
    await tick(10 * 60_000 - 1000)
    expect(f.calls).toHaveLength(1)
    await tick(1000)
    expect(f.calls).toHaveLength(2)
  })

  it('도구 창이 열려 있거나 디스크가 모자라면 띄우지 않고 까닭을 알린다', async () => {
    const f = fake()
    f.at.busy = true
    const s = new FileSearchService(f.deps)
    await s.start()
    await tick()
    expect(f.calls).toHaveLength(0)
    expect(s.state().wait).toBe('busy')
    f.at.busy = false
    f.at.free = 1024 ** 3 - 1
    await tick(30_000)
    expect(f.calls).toHaveLength(0)
    expect(s.state().wait).toBe('disk')
    f.at.free = 1024 ** 3
    await tick(5 * 60_000)
    expect(f.calls).toHaveLength(1)
    expect(s.state().wait).toBeNull()
  })

  it('고른 데이터 폴더가 연결되지 않으면 읽지도 맞추지도 않고 색인을 그대로 둔다', async () => {
    const f = fake()
    f.at.missing = '/Volumes/away'
    index(f.paths.searchText)
    const s = new FileSearchService(f.deps)
    await s.start()
    s.changed('all')
    await tick(60 * 60_000)
    await s.read()
    await tick(60_000)
    expect(f.calls).toHaveLength(0)
    expect(s.state().wait).toBe('folder')
    expect(existsSync(join(f.paths.searchText, 'files.db'))).toBe(true)
  })

  it('배터리에서는 천천히 읽고, 지금 읽기를 누르면 쉬지 않는다', async () => {
    const f = fake()
    f.at.battery = true
    const s = new FileSearchService(f.deps)
    await s.start()
    await tick()
    expect(f.last().args.rest).toBe(3)
    f.last().done({ docsLeft: 5 })
    await tick()
    await s.read()
    await tick()
    expect(f.last().args.rest).toBe(0)
    f.last().done({ docsLeft: 1 })
    await tick(1000)
    expect(f.last().args.rest).toBe(0)
    f.last().done()
    await tick()
    s.changed('attachments')
    await tick(3000)
    expect(f.last().args.rest).toBe(3)
  })

  it('켠 뒤 기다리는 동안 온 알림은 읽기를 앞당기지 않고, 지금 읽기는 바로 읽는다', async () => {
    const f = fake()
    const s = new FileSearchService(f.deps)
    await s.start(30_000)
    s.changed('attachments')
    await tick(29_000)
    expect(f.calls).toHaveLength(0)
    await s.read()
    await tick()
    expect(f.calls).toHaveLength(1)
  })
})

describe('시간 제한과 실패', () => {
  it('파일 하나가 60초 동안 끝나지 않으면 멈추고, 다음 묶음에 slow로 알린다', async () => {
    const f = await started()
    f.last().progress(FILE, 'e/big.pdf')
    await tick(59_000)
    expect(f.stops()).toBe(0)
    await tick(1000)
    expect(f.stops()).toBe(1)
    await tick(1000)
    expect(f.calls).toHaveLength(2)
    expect(f.last().args.slow).toBe('e/big.pdf')
    f.last().done()
    f.s.changed('attachments')
    await tick(3000)
    expect(f.last().args.slow).toBeUndefined()
  })

  it('맞추기와 정리는 파일의 한도를 걸지 않고, 10분을 넘겨 멈춰도 파일을 탓하지 않는다', async () => {
    const f = await started()
    f.last().progress(FILE, 'e/a.docx')
    f.last().progress(CHORE, '')
    await tick(9 * 60_000)
    expect(f.stops()).toBe(0)
    await tick(60_000)
    expect(f.stops()).toBe(1)
    await tick(5 * 60_000)
    expect(f.last().args.slow).toBeUndefined()
  })

  it('파일을 시작하지 못하고 세 번 실패하면 그만두고, 처음부터 다시를 누르면 새로 만든다', async () => {
    const f = await started()
    for (let i = 0; i < 3; i++) {
      f.last().fail(new Error('disk'))
      await tick(60_000)
    }
    expect(f.calls).toHaveLength(3)
    expect(f.s.state().wait).toBe('error')
    await tick(60 * 60_000)
    expect(f.calls).toHaveLength(3)
    index(f.paths.searchText)
    await f.s.read(true)
    await tick()
    expect(existsSync(f.paths.searchText)).toBe(false)
    expect(f.calls).toHaveLength(4)
    expect(f.s.state().wait).toBeNull()
  })

  it('색인이 깨졌으면 한 번 새로 만들고, 또 깨지면 그만둔다', async () => {
    const f = await started()
    f.last().done({ corrupt: true })
    await tick(1000)
    expect(f.calls).toHaveLength(2)
    f.last().done({ corrupt: true })
    await tick(60 * 60_000)
    expect(f.calls).toHaveLength(2)
    expect(f.s.state().wait).toBe('error')
    f.s.changed('attachments')
    await tick(60_000)
    expect(f.calls).toHaveLength(2)
  })
})

describe('끄기와 멈추기', () => {
  it('도는 중에 끄면 작업자를 멈추고 뽑은 글을 지운다', async () => {
    const f = await started()
    index(f.paths.searchText)
    f.at.mode = 'off'
    f.s.changed('settings')
    await tick()
    expect(f.stops()).toBe(1)
    expect(existsSync(f.paths.searchText)).toBe(false)
    expect(f.s.state()).toMatchObject({ mode: 'off', wait: null, kept: false })
    f.s.changed('attachments')
    await tick(60_000)
    expect(f.calls).toHaveLength(1)
    f.at.mode = 'docs'
    f.s.changed('settings')
    await tick()
    expect(f.last().args.mode).toBe('docs')
  })

  it('켤 때 꺼짐인데 색인이 남아 있으면 지운다', async () => {
    const f = fake()
    f.at.mode = 'off'
    index(f.paths.searchText)
    await new FileSearchService(f.deps).start()
    expect(existsSync(f.paths.searchText)).toBe(false)
    expect(f.calls).toHaveLength(0)
  })

  it('지우지 못하면 알리고, 다시 누르면 지운다', async () => {
    const f = fake()
    f.at.mode = 'off'
    // 색인 파일 자리에 폴더가 있으면 지울 수 없다
    mkdirSync(join(f.paths.searchText, 'files.db', 'x'), { recursive: true })
    const s = new FileSearchService(f.deps)
    await s.start()
    expect(s.state().kept).toBe(true)
    expect(f.errors).toHaveLength(1)
    const { rmSync } = await import('node:fs')
    rmSync(join(f.paths.searchText, 'files.db'), { recursive: true })
    await s.read()
    expect(s.state().kept).toBe(false)
  })

  it('데이터를 닫기 전에 멈추고, 다시 열리면 이어 읽는다', async () => {
    const f = await started()
    await f.s.halt()
    expect(f.stops()).toBe(1)
    f.s.changed('attachments')
    await tick(60 * 60_000)
    expect(f.calls).toHaveLength(1)
    expect(f.errors).toEqual([])
    f.s.changed('all')
    await tick(3000)
    expect(f.calls).toHaveLength(2)
  })

  it('우리가 멈추면 읽던 파일을 다시 기다리게 하고 센 횟수를 뺀다. 색인이 없으면 만들지 않는다', () => {
    const dir = join(tempDir(), 'SearchText')
    release(dir)
    expect(existsSync(dir)).toBe(false)
    const store = Store.open(dir)
    store.db.run("INSERT INTO files (ref, size, mtime, kind, state, tries, ver, born) VALUES ('e/a', 1, 1, 'text', 'work', 2, 1, ''), ('e/b', 1, 1, 'text', 'broken', 3, 1, '')")
    store.close()
    release(dir)
    const after = Store.open(dir)
    expect(after.db.all('SELECT ref, state, tries FROM files ORDER BY ref')).toEqual([{ ref: 'e/a', state: 'wait', tries: 1 }, { ref: 'e/b', state: 'broken', tries: 3 }])
    after.close()
  })

  it('상태 알림은 1초에 한 번까지 보낸다', async () => {
    const f = await started()
    await tick(1000)
    const before = f.sent.length
    for (let i = 0; i < 20; i++) f.last().progress(FILE, `e/${i}`)
    await tick(1000)
    expect(f.sent.length - before).toBe(1)
  })
})

describe('불러오는 때', () => {
  it('첫 창이 뜨고 30초 뒤에 시작하고, 그 전에 데이터를 닫으면 다시 열릴 때까지 읽지 않는다', async () => {
    const f = fake()
    const lazy = new LazyFileSearch(f.deps)
    lazy.changed('attachments')
    await tick(60_000)
    expect(f.calls).toHaveLength(0)
    lazy.watch()
    await lazy.halt()
    await tick(START_AFTER)
    await tick(1000)
    expect(f.calls).toHaveLength(0)
    lazy.changed('all')
    await tick()
    await tick(3000)
    expect(f.calls).toHaveLength(1)
    await lazy.shutdown()
  })

  it('끄면 30초를 기다리지 않고 바로 지운다', async () => {
    const f = fake()
    index(f.paths.searchText)
    const lazy = new LazyFileSearch(f.deps)
    lazy.watch()
    f.at.mode = 'off'
    lazy.changed('settings')
    await vi.waitFor(() => expect(existsSync(f.paths.searchText)).toBe(false))
    await lazy.shutdown()
  })

  it('첨부 표에서 읽을 것을 센다. 색인이 아직 없어도 남은 수가 보인다', async () => {
    const core = await openCore()
    const entry = core.entries.create({ title: '기록', content: '', entryDate: '2026-12-26' }).id
    for (const name of ['a.docx', 'b.png', 'c.zip']) core.attachments.addBytes(entry, Buffer.from(name), name, 'application/octet-stream')
    const f = fake({ data: () => core.db })
    expect(new FileSearchService(f.deps).state()).toMatchObject({ docs: { total: 1, left: 1 }, images: { total: 0, left: 0 }, bytes: 0 })
  })
})
