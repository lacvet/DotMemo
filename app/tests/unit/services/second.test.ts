import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Core } from '../../../src/main/core'
import { DataPaths } from '../../../src/main/db/paths'
import { knownBackupDirs } from '../../../src/main/services/backup-status'
import { inlineRunner } from '../../../src/main/services/jobs'
import { openData } from '../../../src/main/services/startup'
import type { BackupStatus } from '../../../src/shared/types'
import { fill, openCore, put, service, tempDir } from './helpers'

const day = (n: number, h = 9): Date => new Date(2026, 0, n, h)
const OWN = '회사 PC_abc123'
const add = (c: Core, n: number): void => c.db.tx(() => { for (let i = 0; i < n; i++) c.entries.create({ title: `기록 ${i}`, content: '', entryDate: '2026-01-01' }) })
async function setup(o: { statusFile?: string } = {}): Promise<{ c: Core; s: ReturnType<typeof service>; usb: string; own: string; errors: string[]; seen: BackupStatus[] }> {
  const c = await openCore()
  fill(c)
  const usb = join(tempDir(), 'USB')
  mkdirSync(usb)
  const errors: string[] = []
  const seen: BackupStatus[] = []
  const s = service(c, inlineRunner, { statusFile: o.statusFile ?? null, onError: (w, e) => void errors.push(`${w}: ${(e as Error).message}`), statusChanged: (x) => void seen.push(x) })
  return { c, s, usb, own: join(usb, OWN), errors, seen }
}

describe('두 번째 백업 위치', () => {
  it('직접, 자동, 안전 백업을 그대로 복사하고 첫 번째와 같은 규칙으로 정리한다', async () => {
    const { c, s, usb, own, seen, errors } = await setup()
    expect(s.status().second).toBeNull()
    c.settings.setMany({ auto_backup_enabled: 'true', auto_backup_max_count: '3' })
    expect((await s.setSecondDir(usb)).second).toEqual({ dir: usb, at: null, reason: null })
    await s.copied()
    expect(s.status().second!.at).not.toBeNull()
    const manual = await s.create(join(tempDir(), '내 백업.zip'))
    for (let d = 1; d <= 12; d++) {
      await s.dailySafety(day(d))
      await s.runScheduled(day(d))
      await s.copied()
    }
    const first = (dir: string): string[] => readdirSync(join(c.paths.autoBackups, dir))
    expect(first(OWN)).toHaveLength(3)
    expect(readdirSync(own).sort()).toEqual([...first(OWN), ...first('Safety'), '내 백업.zip'].sort())
    for (const f of first(OWN)) expect(readFileSync(join(own, f))).toEqual(readFileSync(join(c.paths.autoBackups, OWN, f)))
    expect(seen.at(-1)!.second).toEqual({ dir: usb, at: day(12).toISOString(), reason: null })
    // 같은 이름으로 다시 만든 백업은 새것으로 바꾼다
    add(c, 5)
    await s.create(manual.path)
    await s.copied()
    expect(readFileSync(join(own, '내 백업.zip'))).toEqual(readFileSync(manual.path))
    // 끄면 더 복사하지 않고, 있던 것은 남긴다
    const n = readdirSync(own).length
    expect((await s.setSecondDir(null)).second).toBeNull()
    await s.dailySafety(day(13))
    await s.copied()
    expect(readdirSync(own)).toHaveLength(n)
    expect(errors).toEqual([])
  })

  it('연결이 끊겨도 첫 백업은 성공이고, 다시 연결하면 최신 것을 채운다', async () => {
    const statusFile = join(tempDir(), 'status.json')
    const { c, s, usb, own, seen, errors } = await setup({ statusFile })
    await s.setSecondDir(usb)
    await s.dailySafety(day(1))
    await s.copied()
    renameSync(usb, `${usb}-off`)
    for (let d = 2; d <= 4; d++) {
      expect(await s.dailySafety(day(d))).not.toBeNull()
      await s.copied()
    }
    // 없는 폴더를 만들지 않는다
    expect(existsSync(usb)).toBe(false)
    expect(s.status()).toMatchObject({ lastAt: day(4).toISOString(), second: { at: day(1).toISOString(), reason: '폴더가 연결되어 있지 않습니다.' } })
    // 같은 이유는 한 번만 적는다
    expect(errors).toEqual(['second-backup: 폴더가 연결되어 있지 않습니다.'])
    // 꺼 두었다 켜도 이어지고, 사흘이 넘어야 띠로 알린다
    const { BackupLog } = await import('../../../src/main/services/backup-status')
    const at = (d: number, h: number): BackupStatus['warning'] => new BackupLog(statusFile, c.paths.dataDir).state({ auto: false, hasAttachments: false, second: usb }, day(d, h).getTime()).warning
    expect([at(4, 8), at(4, 10)]).toEqual([null, 'second'])
    renameSync(`${usb}-off`, usb)
    await s.dailySafety(day(5))
    await s.copied()
    expect(readdirSync(own)).toEqual(['Safety_20260101_090000.zip', 'Safety_20260105_090000.zip'])
    expect(seen.at(-1)).toMatchObject({ warning: null, second: { at: day(5).toISOString(), reason: null } })
  })

  it('새 백업이 없어도 빠진 최신 백업을 채우고, 쓰다 만 파일은 치운다', async () => {
    const { s, usb, own, c } = await setup()
    await s.startupSafety(day(1))
    const manual = await s.create(join(tempDir(), 'm.zip'))
    await s.setSecondDir(usb)
    await s.copied()
    expect(readdirSync(own).sort()).toEqual(['Safety_20260101_090000.zip', 'm.zip'])
    writeFileSync(join(own, '.m.zip.123.tmp'), 'x')
    rmSync(join(own, 'm.zip'))
    await s.setSecondDir(usb)
    await s.copied()
    expect(readdirSync(own).sort()).toEqual(['Safety_20260101_090000.zip', 'm.zip'])
    // 나눈 백업은 조각을 모두 복사한다
    c.attachments.addBytes(c.entries.list()[0]!.id, randomBytes(2_500_000), 'big.bin', '')
    c.settings.setMany({ backup_split_size_mb: '1' })
    const split = await s.create(join(manual.path, '..', 'big.zip'))
    await s.copied()
    expect(readdirSync(own).filter((f) => f.startsWith('big'))).toEqual(['big.zip.manifest', 'big.zip.part001', 'big.zip.part002', 'big.zip.part003'])
    const hit = (await s.list()).find((b) => b.path === split.path)!
    expect(hit.copy).toBe(join(own, 'big.zip.part001'))
    await expect(s.check(hit.copy!)).resolves.toBeUndefined()
  })

  it('복사하는 동안 복원해도 서로 방해하지 않는다', async () => {
    const { s, usb, own, errors } = await setup()
    await s.setSecondDir(usb)
    const { path } = await s.create(join(tempDir(), 'm.zip'))
    await s.restore(path)
    await s.copied()
    expect(errors).toEqual([])
    expect(s.status().second!.reason).toBeNull()
    expect(readFileSync(join(own, 'm.zip'))).toEqual(readFileSync(path))
  })

  it('데이터 폴더나 첫 번째 위치는 고를 수 없다', async () => {
    const { c, s, usb } = await setup()
    const nas = tempDir()
    c.settings.setMany({ auto_backup_path: nas, auto_backup_enabled: 'true' })
    await s.runScheduled(day(1))
    const link = join(tempDir(), 'link')
    symlinkSync(c.paths.dataDir, link)
    mkdirSync(c.paths.autoBackups, { recursive: true })
    for (const d of [c.paths.dataDir, c.paths.autoBackups, link]) await expect(s.setSecondDir(d), d).rejects.toThrow('기록을 보관하는 폴더 안')
    for (const d of [nas, join(nas, OWN)]) await expect(s.setSecondDir(d), d).rejects.toThrow('자동 백업 폴더와 같은 곳')
    await expect(s.setSecondDir(join(nas, '없음'))).rejects.toThrow('연결되어 있지 않습니다')
    expect(c.settings.get('v5_backup_second_dir')).toBe('')
    // 나중에 자동 백업 폴더를 같은 곳으로 바꾸면 이유를 알린다
    await s.setSecondDir(usb)
    c.settings.setMany({ auto_backup_path: usb })
    await s.runScheduled(day(2))
    await s.copied()
    expect(s.status().second!.reason).toContain('자동 백업 폴더와 같은 곳')
  })

  it('목록에는 같은 백업을 하나로 보이고, 지우면 두 곳에서 지운다', async () => {
    const { s, usb, own, c } = await setup()
    await s.setSecondDir(usb)
    const a = (await s.startupSafety(day(1)))!
    const b = (await s.startupSafety(day(2)))!
    await s.copied()
    rmSync(a)
    put(join(usb, '집 맥북_ffee00', 'AutoBackup_20260103_090000.zip'), readFileSync(b))
    const list = await s.list()
    const at = (f: string): unknown => list.find((x) => x.path.endsWith(f))
    expect(list).toHaveLength(3)
    expect(at('Safety_20260101_090000.zip')).toMatchObject({ second: true, kind: 'safety', path: join(own, 'Safety_20260101_090000.zip') })
    expect(at('Safety_20260102_090000.zip')).toMatchObject({ path: b, copy: join(own, 'Safety_20260102_090000.zip') })
    expect(at('AutoBackup_20260103_090000.zip')).toMatchObject({ second: true, kind: 'auto', computer: '집 맥북' })
    await s.remove(b)
    expect([existsSync(b), existsSync(join(own, 'Safety_20260102_090000.zip'))]).toEqual([false, false])
    // 두 번째 위치에만 남은 백업으로도 복원하고, 고른 폴더는 그대로 둔다
    c.entries.remove(c.entries.list().map((e) => e.id))
    c.settings.setMany({ v5_backup_second_dir: usb })
    await s.restore(join(own, 'Safety_20260101_090000.zip'))
    expect(c.entries.list()).toHaveLength(2)
    expect(c.settings.get('v5_backup_second_dir')).toBe(usb)
  })

  it('데이터 폴더의 백업까지 사라져도 두 번째 위치에서 찾아 되살린다', async () => {
    const statusFile = join(tempDir(), 'status.json')
    const { c, s, usb, own } = await setup({ statusFile })
    await s.setSecondDir(usb)
    await s.startupSafety(day(1))
    await s.copied()
    c.db.close()
    writeFileSync(c.paths.db, '깨진 파일'.repeat(500))
    rmSync(c.paths.autoBackups, { recursive: true })
    const backupDirs = knownBackupDirs(statusFile, c.paths.dataDir)
    expect(backupDirs).toContain(own)
    const details: string[] = []
    const again = await openData(new DataPaths('', c.paths.dataDir), () => openCore(c.paths.dataDir), { ask: async (q) => { details.push(q.detail); return q.buttons.indexOf('이 백업으로 복원') }, openFolder: () => {}, runner: inlineRunner, backupDirs, pickBackup: () => {} })
    expect(details[0]).toContain('기록 3개')
    expect(again!.entries.list()).toHaveLength(2)
  })
})
