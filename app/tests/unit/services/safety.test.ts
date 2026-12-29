import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, truncateSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Core } from '../../../src/main/core'
import { Sqlite } from '../../../src/main/db/sqlite'
import { BackupLog, isFailing, reasonOf } from '../../../src/main/services/backup-status'
import { snapshotDb } from '../../../src/main/services/data/backup'
import { oldSafety, shrunk } from '../../../src/main/services/data/retention'
import { splitFile, findParts } from '../../../src/main/services/data/split'
import { ROLLBACK_DIR } from '../../../src/main/services/data/swap'
import { inlineRunner, type Runner } from '../../../src/main/services/jobs'
import type { BackupStatus } from '../../../src/shared/types'
import { damagePages, fill, openCore, PNG, put, service, tempDir } from './helpers'

const day = (n: number, h = 9): Date => new Date(2026, 0, n, h)
const safetyDir = (c: Core): string => join(c.paths.autoBackups, 'Safety')
const add = (c: Core, n: number): void => c.db.tx(() => { for (let i = 0; i < n; i++) c.entries.create({ title: `기록 ${i}`, content: '', entryDate: '2026-01-01' }) })
/** 백업 작업만 실패하는 실행기 */
const failing = (message: string): Runner => ({ ...inlineRunner, run: (name, args, p) => (name === 'backup' ? Promise.reject(new Error(message)) : inlineRunner.run(name, args, p)) })
afterEach(() => vi.useRealTimers())

describe('안전 백업 남기기', () => {
  it('최근 7일은 하루 하나, 그 전은 한 주에 하나씩 4주를 남긴다', () => {
    // 하루에 하나씩 만들고 그때마다 정리한 60일 뒤의 모습
    let files: { path: string; time: number }[] = []
    for (let d = 1; d <= 60; d++) {
      files.push({ path: `d${d}`, time: day(d).getTime() })
      const old = new Set(oldSafety(files, day(d)).map((f) => f.path))
      files = files.filter((f) => !old.has(f.path))
    }
    // 2026-01-01은 목요일이다. 60일째는 3월 1일(일), 주별로 남은 것은 모두 일요일이거나 마지막 날이다
    expect(files.map((f) => f.path)).toEqual(['d32', 'd39', 'd46', 'd53', 'd54', 'd55', 'd56', 'd57', 'd58', 'd59', 'd60'])
    // 며칠씩 건너뛰어 써도 최근 일곱 번은 남는다
    const sparse = [1, 20, 40, 60, 80, 100, 120, 140].map((d) => ({ path: `d${d}`, time: day(d).getTime() }))
    expect(oldSafety(sparse, day(140))).toEqual([])
  })

  it('시계가 앞서 있을 때 만든 파일은 가장 오래된 것으로 본다', () => {
    const files = [1, 2, 3, 4, 5, 6, 7].map((d) => ({ path: `d${d}`, time: day(d).getTime() }))
    const future = [2031, 2032, 2033, 2034, 2035].map((y) => ({ path: `y${y}`, time: new Date(y, 0, 1).getTime() }))
    expect(oldSafety([...future, ...files], day(7)).map((f) => f.path)).toHaveLength(1)
    expect(oldSafety([...future, ...files], day(7))[0]!.path).toMatch(/^y/)
  })

  it('앱을 이레 동안 켜 두면 날마다 하나씩 만든다', async () => {
    const c = await openCore()
    add(c, 2)
    vi.useFakeTimers({ toFake: ['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'Date'], now: day(1, 9) })
    const s = service(c)
    s.startBackground()
    const wait = (): Promise<unknown> => s.list()
    const made = (): number => (existsSync(safetyDir(c)) ? readdirSync(safetyDir(c)).filter((f) => f.endsWith('.zip')).length : 0)
    // 백업은 진짜 파일을 쓴다. 바쁜 컴퓨터에서도 그날 것이 생긴 뒤에 다음 날로 넘어간다
    const settle = async (count: number): Promise<void> => {
      for (let i = 0; i < 20_000 && made() < count; i++) await new Promise((r) => setImmediate(r))
      for (let i = 0; i < 40; i++) await wait()
    }
    await vi.advanceTimersByTimeAsync(60_000)
    await settle(1)
    expect(readdirSync(safetyDir(c))).toHaveLength(1)
    for (let d = 2; d <= 7; d++) {
      vi.setSystemTime(day(d, 9))
      await vi.advanceTimersByTimeAsync(10 * 60_000)
      await settle(d)
    }
    expect(readdirSync(safetyDir(c))).toHaveLength(7)
    await s.shutdown()
  })

  it('기록이 크게 줄었으면 그 전 백업을 지우지 않는다', async () => {
    expect([shrunk(50, 0), shrunk(50, 24), shrunk(50, 25), shrunk(9, 0), shrunk(0, 0)]).toEqual([true, true, false, false, false])
    const c = await openCore()
    add(c, 50)
    const s = service(c)
    await s.startupSafety(day(1))
    c.db.exec('DELETE FROM entries')
    for (let d = 2; d <= 70; d += 1) if (d < 12 || d > 60) await s.startupSafety(day(d))
    const kept = readdirSync(safetyDir(c))
    expect(kept.some((f) => f.includes('20260101'))).toBe(true)
    expect(kept.length).toBeLessThan(14)
    // 자동 백업도 마지막으로 멀쩡했던 것 하나는 남긴다
    c.settings.setMany({ auto_backup_enabled: 'true', auto_backup_max_count: '3' })
    add(c, 40)
    await s.runScheduled(day(1))
    await s.runScheduled(day(2))
    c.db.exec('DELETE FROM entries')
    for (let d = 3; d <= 9; d++) await s.runScheduled(day(d))
    expect(readdirSync(join(c.paths.autoBackups, '회사 PC_abc123')).map((f) => f.slice(11, 19))).toEqual(['20260102', '20260107', '20260108', '20260109'])
  })
})

describe('자동 백업 폴더', () => {
  it('두 컴퓨터가 같은 폴더를 써도 각자 백업하고 자기 것만 정리한다', async () => {
    const nas = tempDir()
    const old = put(join(nas, 'AutoBackup_20251201_090000.zip'), readFileSync(await (async () => { const c = await openCore(); add(c, 1); const p = join(tempDir(), 'x.zip'); await service(c).create(p); return p })()))
    const [a, b] = [await openCore(), await openCore()]
    for (const c of [a, b]) c.settings.setMany({ auto_backup_enabled: 'true', auto_backup_path: nas, auto_backup_max_count: '3' })
    const sa = service(a)
    const sb = service(b, inlineRunner, { computer: { id: 'ffee00aa-0000-4000-8000-000000000000', name: '집:맥/북' } })
    for (let d = 1; d <= 5; d++) {
      expect(await sa.runScheduled(day(d, 9))).not.toBeNull()
      expect(await sb.runScheduled(day(d, 10))).not.toBeNull()
    }
    expect(readdirSync(nas).sort()).toEqual(['AutoBackup_20251201_090000.zip', '집_맥_북_ffee00', '회사 PC_abc123'])
    expect(readdirSync(join(nas, '회사 PC_abc123'))).toHaveLength(3)
    expect(readdirSync(join(nas, '집_맥_북_ffee00'))).toHaveLength(3)
    const list = await sa.list()
    expect(list.map((x) => x.computer ?? '')).toEqual(['집_맥_북', '', '집_맥_북', '', '집_맥_북', '', ''])
    expect(list.at(-1)!.path).toBe(old)
    // 컴퓨터 이름이 바뀌어도 쓰던 폴더를 계속 쓴다
    const renamed = service(a, inlineRunner, { computer: { id: 'abc123de-0000-4000-8000-000000000000', name: '새 이름' } })
    expect(await renamed.runScheduled(day(6))).toContain('회사 PC_abc123')
  })

  it('앞선 시각의 백업이 있어도 멈추지 않는다', async () => {
    const c = await openCore()
    c.settings.setMany({ auto_backup_enabled: 'true' })
    const s = service(c)
    await s.runScheduled(new Date(2031, 0, 1))
    expect(await s.runScheduled(day(1))).not.toBeNull()
    expect(await s.runScheduled(day(1, 20))).toBeNull()
  })
})

describe('백업 상태', () => {
  it('이어서 실패하면 알리고 성공하면 거둔다. 상태는 데이터 폴더 밖에 남는다', async () => {
    const c = await openCore()
    fill(c)
    const file = join(tempDir(), 'backup-status.json')
    const seen: BackupStatus[] = []
    const host = { statusFile: file, statusChanged: (s: BackupStatus) => void seen.push(s) }
    const bad = service(c, failing("ENOSPC: no space left on device, write"), host)
    await expect(bad.dailySafety(day(1, 9))).rejects.toThrow()
    expect(bad.status()).toMatchObject({ warning: null, lastAt: null, reason: '디스크에 남은 공간이 없습니다.', attachmentsUnsaved: true })
    // 한 시간 안에는 다시 하지 않는다
    expect(await bad.dailySafety(day(1, 9))).toBeNull()
    // 앱을 다시 켜도 이어서 센다
    const again = service(c, failing('ENOSPC'), host)
    await expect(again.dailySafety(day(1, 11))).rejects.toThrow()
    expect(seen.at(-1)).toMatchObject({ warning: 'failing', failedAt: day(1, 11).toISOString() })
    const good = service(c, inlineRunner, host)
    await good.dailySafety(day(1, 13))
    expect(seen.at(-1)).toMatchObject({ warning: null, reason: null, lastAt: day(1, 13).toISOString(), lastKind: 'safety', dir: safetyDir(c) })
    // 다른 데이터 폴더의 상태는 이어받지 않는다
    expect(new BackupLog(file, tempDir()).state({ auto: false, hasAttachments: false }).lastAt).toBeNull()
  })

  it('백업에 넣지 못한 동영상 프로젝트를 적고, 사흘이 넘으면 알린다', () => {
    const file = join(tempDir(), 'backup-status.json')
    const dir = tempDir()
    const log = new BackupLog(file, dir)
    const now = (n: number): BackupStatus => new BackupLog(file, dir).state({ auto: false, hasAttachments: false }, day(n).getTime())
    log.succeeded('safety', join(dir, 'a.zip'), day(1), { missedVideos: 1 })
    expect(now(1)).toMatchObject({ missedVideos: 1, warning: null })
    for (const n of [2, 3, 4, 5]) log.succeeded('safety', join(dir, 'a.zip'), day(n), { missedVideos: 2 })
    expect(now(5)).toMatchObject({ missedVideos: 2, warning: 'videos' })
    // 꺼 둔 자동 백업이 앞서 넣지 못한 것은 알리지 않는다
    log.succeeded('auto', join(dir, 'b.zip'), day(1), { missedVideos: 9 })
    log.succeeded('safety', join(dir, 'a.zip'), day(6))
    expect(now(9)).toMatchObject({ missedVideos: 0, warning: null })
  })

  it('자동 백업 폴더를 쓸 수 없으면 대신 저장한 것을 적는다', async () => {
    const c = await openCore()
    c.settings.setMany({ auto_backup_enabled: 'true', auto_backup_path: join(put(join(tempDir(), 'file'), ''), 'sub') })
    const s = service(c)
    await s.runScheduled(day(1))
    expect(s.status()).toMatchObject({ fallback: true, lastKind: 'auto', attachmentsUnsaved: false, dir: join(c.paths.autoBackups, '회사 PC_abc123') })
    // 자동 백업을 끄면 더 알리지 않는다
    c.settings.setMany({ auto_backup_enabled: 'false' })
    expect(s.status().fallback).toBe(false)
  })

  it('한 번 실패는 마지막 성공에서 사흘이 지났을 때만 알린다', () => {
    const run = (failures: number, at: string | null): Parameters<typeof isFailing>[0] => ({ at, dir: null, fallback: false, failedAt: null, reason: null, failures })
    const now = day(10).getTime()
    expect([isFailing(run(0, day(1).toISOString()), now), isFailing(run(1, day(9).toISOString()), now), isFailing(run(1, day(5).toISOString()), now), isFailing(run(1, null), now), isFailing(run(2, day(10).toISOString()), now)]).toEqual([false, false, true, false, true])
    expect(reasonOf(new Error('database disk image is malformed'))).toBe('데이터베이스가 손상되었습니다.')
  })

  it('일부가 깨진 데이터베이스를 찾아 알리고, 복원하면 거둔다', async () => {
    const c = await openCore()
    add(c, 20)
    const s0 = service(c)
    const good = (await s0.startupSafety(day(1)))!
    await s0.checkHealth()
    expect(s0.status().warning).toBeNull()
    damagePages(c)
    const again = await openCore(c.paths.dataDir)
    const errors: string[] = []
    const s = service(again, inlineRunner, { onError: (w) => void errors.push(w) })
    await s.checkHealth()
    expect(s.status()).toMatchObject({ warning: 'damaged', reason: '데이터베이스가 손상되었습니다.' })
    expect(errors).toEqual(['quick-check'])
    await expect(s.dailySafety(day(2))).rejects.toThrow('손상이 발견되어')
    await s.restore(good)
    expect(again.entries.counts().all).toBe(20)
    expect(s.status().warning).toBeNull()
  })
})

describe('복원', () => {
  it('자동 백업 설정과 최근 백업 목록은 지금 값을 지킨다', async () => {
    const c = await openCore()
    const s = service(c)
    const out = tempDir()
    await s.create(join(out, 'A.zip'))
    c.settings.setMany({ auto_backup_enabled: 'true', auto_backup_path: out, theme: 'Nord', v5_company_mode: 'true' })
    await s.create(join(out, 'B.zip'))
    await s.restore(join(out, 'A.zip'))
    // 예전 백업으로 되돌린다고 사내 모드가 풀리지 않는다
    expect(c.settings.get('v5_company_mode')).toBe('true')
    expect(c.settings.get('auto_backup_enabled')).toBe('true')
    expect(c.settings.get('auto_backup_path')).toBe(out)
    expect(c.settings.get('theme')).not.toBe('Nord')
    expect((await s.list()).filter((b) => b.kind === 'manual').map((b) => b.fileName).sort()).toEqual(['A.zip', 'B.zip'])
    // 지금 값이 없는 새 컴퓨터에서는 백업의 값을 쓴다
    const fresh = await openCore()
    await service(fresh).restore(join(out, 'B.zip'))
    expect(fresh.settings.get('auto_backup_enabled')).toBe('true')
  })

  it('파일이 없는 첨부를 알린다', async () => {
    const c = await openCore()
    const e = c.entries.create({ title: '그림 기록', content: '', entryDate: '2026-01-01' })
    c.attachments.addBytes(e.id, PNG, 'p.png', 'image/png')
    const s = service(c)
    const zip = (await s.startupSafety(day(1)))!
    c.entries.remove([e.id])
    c.purge([e.id])
    expect((await s.restore(zip)).warnings.join()).toContain('첨부 1개는 파일이 없어 열 수 없습니다. 첨부가 든 백업이 있으면 ‘가져오기’에서 합치세요: ‘그림 기록’')
  })

  it('복원하기 전에 기록 수를 견준다', async () => {
    const c = await openCore()
    fill(c)
    const s = service(c)
    const full = join(tempDir(), 'full.zip')
    await s.create(full)
    const light = (await s.startupSafety(day(1)))!
    c.entries.create({ title: '새 기록', content: '', entryDate: '2026-01-01' })
    expect(await s.preview(full)).toEqual({ now: { entries: 4, attachments: 2 }, backup: { entries: 3, attachments: 2, includesAttachments: true, merges: false } })
    expect((await s.preview(light)).backup).toEqual({ entries: 3, attachments: 0, includesAttachments: false, merges: false })
    const db = join(c.paths.dataDir, 'backups', 'old.db')
    mkdirSync(join(db, '..'))
    c.db.run('VACUUM INTO ?', [db])
    expect((await s.preview(db)).backup).toEqual({ entries: 4, attachments: 2, includesAttachments: false, merges: false })
  })

  it('복원 기록이 빈 채로 꺼졌어도 다음 복원이 된다', async () => {
    const c = await openCore()
    add(c, 3)
    const s = service(c)
    const zip = (await s.startupSafety(day(1)))!
    put(join(c.paths.dataDir, ROLLBACK_DIR, 'journal.json'), '')
    await s.recover()
    expect(existsSync(join(c.paths.dataDir, ROLLBACK_DIR))).toBe(false)
    expect(c.entries.counts().all).toBe(3)
    await s.restore(zip)
    // 옮기던 파일이 남아 있으면 제자리로 돌려놓는다
    const back = join(c.paths.dataDir, ROLLBACK_DIR)
    mkdirSync(back)
    writeFileSync(join(back, 'journal.json'), '{"steps":')
    writeFileSync(join(back, 'snippets.json'), '{"원래":"것"}')
    await s.recover()
    expect(c.snippets.all()).toEqual({ 원래: '것' })
  })
})

describe('깨진 백업', () => {
  it('목록에 표시하고, 검사하면 한국어로 이유를 알린다', async () => {
    const c = await openCore()
    fill(c)
    const s = service(c)
    const [cut, mid, ok] = [(await s.startupSafety(day(1)))!, (await s.startupSafety(day(2)))!, (await s.startupSafety(day(3)))!]
    truncateSync(cut, 3000)
    const b = readFileSync(mid)
    b.fill(0, 2000, 2100)
    writeFileSync(mid, b)
    const list = await s.list()
    expect(list.map((x) => [x.path, !!x.broken])).toEqual([[ok, false], [mid, false], [cut, true]].sort((x, y) => String(y[0]).localeCompare(String(x[0]))))
    await expect(s.check(ok)).resolves.toBeUndefined()
    for (const bad of [cut, mid]) {
      await expect(s.check(bad)).rejects.toThrow(/손상/)
      await expect(s.restore(bad)).rejects.toThrow(/손상/)
    }
    await s.remove(cut)
    expect(existsSync(cut)).toBe(false)
  })

  it('조각이 모자란 분할 백업도 보이고 지울 수 있다', async () => {
    const dir = tempDir()
    const src = put(join(dir, 'src'), Buffer.alloc(4000, 1))
    const base = join(dir, 'SNotion_Backup_20260101_090000.zip')
    await splitFile(src, base, 1000)
    // 같은 이름으로 더 적게 나눠도 예전 조각이 섞이지 않는다
    writeFileSync(src, Buffer.alloc(2000, 2))
    await splitFile(src, base, 1000)
    expect((await findParts(`${base}.part001`)).parts).toHaveLength(2)
    rmSync(`${base}.part001`)
    copyFileSync(`${base}.part002`, `${base}.part003`)
    const c = await openCore()
    const s = service(c)
    c.settings.setMany({ v5_recent_backups: JSON.stringify([`${base}.part002`]) })
    const [hit] = await s.list()
    expect(hit).toMatchObject({ broken: true, fileName: 'SNotion_Backup_20260101_090000.zip' })
    await s.remove(hit!.path)
    expect(readdirSync(dir)).toEqual(['src'])
  })

  it('두 컴퓨터 맞추기 직전의 사본도 목록에 보인다', async () => {
    const c = await openCore()
    const dir = join(c.paths.autoBackups, 'Sync')
    mkdirSync(dir, { recursive: true })
    c.db.run('VACUUM INTO ?', [join(dir, 'pre_sync_20260101_090000.db')])
    expect((await service(c).list()).map((b) => [b.fileName, b.kind, b.format])).toEqual([['pre_sync_20260101_090000.db', 'safety', 'db']])
  })
})

describe('스니펫 파일', () => {
  it('읽을 수 없으면 덮어쓰지 않고 이름을 바꿔 남긴다', async () => {
    const c = await openCore()
    c.snippets.save('mine', '내용')
    const text = readFileSync(c.paths.snippets, 'utf8')
    writeFileSync(c.paths.snippets, text.slice(0, -3))
    c.snippets.save('new', '새것')
    expect(c.snippets.all()['new']).toBe('새것')
    const kept = readdirSync(c.paths.dataDir).filter((f) => f.startsWith('snippets.'))
    expect(kept).toHaveLength(2)
    expect(readFileSync(join(c.paths.dataDir, kept.find((f) => f.includes('broken'))!), 'utf8')).toContain('"mine"')
  })
})

describe('복사하는 동안의 저장', () => {
  it('다른 연결이 계속 저장해도 시작할 때의 내용을 한 번에 복사한다', async () => {
    const c = await openCore()
    add(c, 10)
    // 여러 번에 나눠 복사할 만큼 키운다
    for (let i = 0; i < 60; i++) c.db.run('INSERT INTO app_settings(key,value) VALUES(?, hex(randomblob(500000)))', [`v5_test_${i}`])
    const dest = join(tempDir(), 'copy.db')
    const steps: number[] = []
    let writes = 0
    let copying = true
    const write = (): void => {
      if (!copying) return
      c.entries.create({ title: `쓰는 중 ${writes++}`, content: '', entryDate: '2026-01-01' })
      setImmediate(write)
    }
    setImmediate(write)
    const counts = await snapshotDb(c.paths.db, dest, (n) => steps.push(n)).finally(() => { copying = false })
    expect(writes).toBeGreaterThan(0)
    expect(steps.length).toBeGreaterThan(1)
    expect(steps).toEqual([...steps].sort((a, b) => a - b))
    expect(counts['entries']).toBe(10)
    const copy = new Sqlite(dest, { readOnly: true })
    expect(copy.get('PRAGMA quick_check')).toEqual({ quick_check: 'ok' })
    expect(copy.get('SELECT COUNT(*) AS n FROM entries')).toEqual({ n: 10 })
    copy.close()
    expect(c.entries.counts().all).toBe(10 + writes)
  })
})
