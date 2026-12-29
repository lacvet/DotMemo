import { mkdtempSync, rmSync, statSync } from 'node:fs'
import { open } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { DiskWait } from '../../src/main/db/disk-wait'
import { Sqlite } from '../../src/main/db/sqlite'
import { Checkpoint } from '../../src/main/services/checkpoint'

vi.mock('node:fs/promises', async (real) => { const fs = await real<typeof import('node:fs/promises')>(); return { ...fs, open: vi.fn(fs.open) } })

let dir: string
let db: Sqlite
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-soft-'))
  db = new Sqlite(join(dir, 'a.db'))
  db.exec('PRAGMA journal_mode = WAL; CREATE TABLE t(x); PRAGMA synchronous = FULL')
})
afterEach(() => { db.close(); rmSync(dir, { recursive: true, force: true }) })
const level = (): unknown => db.get<{ synchronous: number }>('PRAGMA synchronous')!.synchronous

describe('디스크를 따로 기다리는 저장', () => {
  test('하는 동안만 기다리지 않고, 끝나거나 던지면 되돌린다', async () => {
    db.soft(() => { expect(level()).toBe(1); db.run('INSERT INTO t VALUES(1)') })
    expect(level()).toBe(2)
    expect(() => db.soft(() => { throw new Error('x') })).toThrow('x')
    expect(level()).toBe(2)
    await db.settle()
    expect(db.all('SELECT x FROM t')).toHaveLength(1)
  })
  test('트랜잭션 안에서 불러도 던지지 않고 바깥을 따른다', () => {
    db.tx(() => db.soft(() => { expect(level()).toBe(2); db.run('INSERT INTO t VALUES(2)') }))
    expect(db.all('SELECT x FROM t')).toHaveLength(1)
  })
  test('쓰는 사이에 닫아도 기다리는 쪽이 멈추지 않는다', async () => {
    db.soft(() => db.run('INSERT INTO t VALUES(3)'))
    db.close()
    await db.settle()
    db = new Sqlite(join(dir, 'a.db'))
    expect(db.all('SELECT x FROM t')).toHaveLength(1)
  })
})

test('WAL을 따로 쓰지 못하면, 다른 곳이 옮기는 중이어도 디스크까지 쓰는 저장을 하나 더 한다', async () => {
  const wal = join(dir, 'a.db-wal')
  db.exec('PRAGMA user_version = 7')
  // 옮기기를 막는 것: 앞의 모습을 읽고 있는 다른 연결
  const reader = new Sqlite(join(dir, 'a.db'))
  reader.exec('BEGIN; SELECT * FROM t')
  vi.mocked(open).mockRejectedValueOnce(Object.assign(new Error('EPERM'), { code: 'EPERM' }))
  db.soft(() => db.run('INSERT INTO t VALUES(9)'))
  const before = statSync(wal).size
  await db.settle()
  expect(statSync(wal).size).toBeGreaterThan(before)
  expect([level(), db.get<{ user_version: number }>('PRAGMA user_version')!.user_version, db.inTx]).toEqual([2, 7, false])
  reader.close()
})

describe('DiskWait', () => {
  test('저장이 없으면 디스크에 쓰지 않고, 함께 기다리면 한 번만 쓴다', async () => {
    const flush = vi.fn(async () => {})
    const w = new DiskWait(flush, () => {})
    await w.settle()
    expect(flush).not.toHaveBeenCalled()
    w.note(); w.note()
    await Promise.all([w.settle(), w.settle()])
    expect(flush).toHaveBeenCalledTimes(1)
  })
  test('쓰는 사이에 더 저장한 것은 다시 쓴 뒤에 끝난다', async () => {
    const go: (() => void)[] = []
    const w = new DiskWait(() => new Promise<void>((r) => go.push(r)), () => {})
    w.note()
    const first = w.settle()
    w.note()
    let done = false
    const second = w.settle().then(() => { done = true })
    go[0]!()
    await first
    await Promise.resolve()
    expect(done).toBe(false)
    await vi.waitFor(() => expect(go).toHaveLength(2))
    go[1]!()
    await second
  })
  test('따로 쓰지 못하면 그 자리에서 쓰고, 그것도 안 되면 알린다', async () => {
    const last = vi.fn()
    const w = new DiskWait(() => Promise.reject(new Error('EPERM')), last)
    w.note()
    await w.settle()
    expect(last).toHaveBeenCalledTimes(1)
    last.mockImplementation(() => { throw new Error('디스크가 찼습니다') })
    w.note()
    await expect(w.settle()).rejects.toThrow('디스크가 찼습니다')
    // 다음에 다시 하면 그때 쓴다
    last.mockImplementation(() => {})
    await w.settle()
  })
})

test('WAL이 커졌을 때만 조용해진 뒤 한 번 옮기고, 멈추라고 하면 끝날 때까지 기다린다', async () => {
  const run = vi.fn(async () => { await new Promise((r) => setTimeout(r, 20)) })
  let isOpen = true
  const make = (big: number): Checkpoint => new Checkpoint({ file: () => join(dir, 'a.db-wal'), open: () => isOpen, run, onError: (e) => { throw e } }, 5, big)
  const small = make(1e9)
  small.poke()
  await new Promise((r) => setTimeout(r, 30))
  expect(run).not.toHaveBeenCalled()
  const big = make(1)
  big.poke(); big.poke()
  await vi.waitFor(() => expect(run).toHaveBeenCalledTimes(1))
  await big.halt()
  expect(run).toHaveBeenCalledTimes(1)
  // 파일을 바꾸는 동안에는 자료가 바뀌었다고 해도 옮기지 않는다
  isOpen = false
  big.poke()
  await new Promise((r) => setTimeout(r, 30))
  expect(run).toHaveBeenCalledTimes(1)
})
