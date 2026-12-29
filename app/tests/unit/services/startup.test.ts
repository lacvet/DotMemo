import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { Core } from '../../../src/main/core'
import { DataPaths } from '../../../src/main/db/paths'
import { BackupLog, knownBackupDirs } from '../../../src/main/services/backup-status'
import { isDamaged } from '../../../src/main/services/data/backup'
import { rescueFiles } from '../../../src/main/services/data/recover'
import { ROLLBACK_DIR } from '../../../src/main/services/data/swap'
import { RECENT_KEY } from '../../../src/main/services/backup-service'
import { inlineRunner } from '../../../src/main/services/jobs'
import { askRescue, chooseFolder, type DataState, judge, openData, type Question } from '../../../src/main/services/startup'
import { damagePages, dump, fill, openCore, put, service, tempDir, tree } from './helpers'

/** 단추 이름으로 차례로 답하고, 물어본 것을 모은다 */
function answers(...labels: string[]): { asked: Question[]; opened: string[]; picked: string[][]; host: Parameters<typeof openData>[2] } {
  const asked: Question[] = []
  const picked: string[][] = []
  const opened: string[] = []
  const ask = async (q: Question): Promise<number> => {
    asked.push(q)
    const want = labels.shift()
    const i = q.buttons.indexOf(want ?? '끝내기')
    if (i < 0) throw new Error(`'${want}' 단추가 없습니다: ${q.buttons.join(', ')}`)
    return i
  }
  return { asked, opened, picked, host: { ask, openFolder: (p) => opened.push(p), runner: inlineRunner, backupDirs: [], pickBackup: (files) => picked.push(files) } }
}
const start = async (dir: string, host: Parameters<typeof openData>[2]): Promise<Core | null> => {
  const paths = new DataPaths('', dir)
  return openData(paths, () => openCore(dir), host)
}
/** 기록과 첨부, 안전 백업이 있는 폴더. DB는 닫아 둔다 */
async function used(): Promise<{ dir: string; before: Record<string, unknown[]>; files: Record<string, string> }> {
  const c = await openCore()
  fill(c)
  const before = dump(c, ['app_settings'])
  await service(c).startupSafety(new Date(2026, 0, 1, 9))
  const files = tree(c.paths.attachments)
  c.db.close()
  return { dir: c.paths.dataDir, before, files }
}

describe('시작할 때의 판단', () => {
  it('쓰던 흔적이 있는데 DB가 없거나 비었을 때만 멈춘다', () => {
    const s = (o: Partial<DataState>): DataState => ({ size: null, wal: 0, isCustom: false, hasBackups: false, hasAttachments: false, ...o })
    expect(judge(s({}))).toBe('new')
    expect(judge(s({ size: 0 }))).toBe('new')
    expect(judge(s({ size: 4096, hasBackups: true }))).toBe('open')
    for (const o of [{ hasBackups: true }, { hasAttachments: true }, { isCustom: true }, { wal: 100 }, { size: 0, hasBackups: true }]) expect(judge(s(o)), JSON.stringify(o)).toBe('lost')
  })

  it('무엇이 잘못되었는지와 백업에 따라 단추가 달라진다', () => {
    const found = { path: '/b/Safety_1.zip', createdAt: '2026-01-02T00:00:00.000Z', entries: 1180 }
    expect(askRescue('damaged', found, '/d').buttons).toEqual(['이 백업으로 복원', '백업 폴더 열기', '빈 수첩으로 시작하고 백업 고르기', '끝내기'])
    expect(askRescue('lost', found, '/d').buttons).toEqual(['이 백업으로 복원', '빈 수첩으로 시작', '백업 폴더 열기', '끝내기'])
    expect(askRescue('damaged', null, '/d').buttons).toEqual(['백업 폴더 열기', '빈 수첩으로 시작하고 백업 고르기', '끝내기'])
    const sealed = { path: '/usb/내 백업.snbackup', createdAt: '2026-01-05T00:00:00.000Z' }
    expect(askRescue('lost', null, '/d', sealed).buttons).toEqual(['백업 폴더 열기', '빈 수첩으로 시작하고 백업 고르기', '끝내기'])
    const newer = askRescue('damaged', found, '/d', sealed).detail
    expect(newer).toContain('더 최근 백업이 있습니다: 2026년 1월 5일')
    expect(newer).toContain(sealed.path)
    expect(askRescue('damaged', found, '/d', { ...sealed, createdAt: '2025-12-01T00:00:00.000Z' }).detail).toContain('암호를 건 백업이 있습니다')
    expect(askRescue('damaged', found, '/d').detail).toMatch(/2026년 1월 2일.*기록 1,180개/)
  })
})

describe('데이터 폴더가 연결되지 않았을 때', () => {
  it('묻고, 다시 연결하면 그 폴더를 연다', async () => {
    const app = tempDir()
    const usb = join(tempDir(), 'USB')
    mkdirSync(usb)
    new DataPaths(app).writeCustom(usb)
    expect(new DataPaths(app)).toMatchObject({ dataDir: usb, missing: null, isCustom: true })
    renameSync(usb, `${usb}-off`)
    const paths = new DataPaths(app)
    expect(paths.missing).toBe(usb)
    const asked: Question[] = []
    // 두 번째에 연결했다
    expect(await chooseFolder(paths, { ask: async (q) => { if (asked.push(q) === 2) renameSync(`${usb}-off`, usb); return 0 } })).toBe(true)
    expect(asked).toHaveLength(2)
    expect(asked[0]!.detail).toContain(usb)
    expect(paths).toMatchObject({ dataDir: usb, missing: null })
    renameSync(usb, `${usb}-off`)
    expect(await chooseFolder(new DataPaths(app), { ask: async () => 2 })).toBe(false)
    const fallback = new DataPaths(app)
    expect(await chooseFolder(fallback, { ask: async () => 1 })).toBe(true)
    expect(fallback).toMatchObject({ dataDir: join(app, 'SNotion'), isCustom: false })
    // 고른 폴더는 잊지 않는다
    renameSync(`${usb}-off`, usb)
    expect(new DataPaths(app).dataDir).toBe(usb)
  })
})

describe('DB가 없거나 깨졌을 때', () => {
  it('처음 쓰는 폴더와 멀쩡한 폴더는 묻지 않고 연다', async () => {
    const a = answers()
    expect((await start(tempDir(), a.host))!.entries.counts().all).toBe(0)
    const { dir, before } = await used()
    expect(dump((await start(dir, a.host))!, ['app_settings'])).toEqual(before)
    expect(a.asked).toEqual([])
  })

  for (const how of ['없음', '0바이트', '앞부분 손상'] as const)
    it(`${how}: 최근 백업으로 복원하고 첨부는 그대로 둔다`, async () => {
      const { dir, before, files } = await used()
      const db = join(dir, 'snotion.db')
      if (how === '없음') rmSync(db)
      else if (how === '0바이트') writeFileSync(db, '')
      else writeFileSync(db, Buffer.concat([Buffer.alloc(4096, 7), readFileSync(db).subarray(4096)]))
      const a = answers('이 백업으로 복원')
      const c = (await start(dir, a.host))!
      expect(dump(c, ['app_settings'])).toEqual(before)
      expect(tree(c.paths.attachments)).toEqual(files)
      expect(a.asked).toHaveLength(1)
      expect(a.asked[0]!.detail).toContain('기록 3개')
      const aside = readdirSync(c.paths.autoBackups).filter((f) => f.startsWith('Damaged_'))
      expect(aside).toHaveLength(how === '앞부분 손상' ? 1 : 0)
      if (aside.length) expect(readFileSync(join(c.paths.autoBackups, aside[0]!, 'snotion.db')).subarray(0, 8)).toEqual(Buffer.alloc(8, 7))
    })

  it('끝내기를 고르면 아무것도 바꾸지 않는다', async () => {
    const { dir } = await used()
    writeFileSync(join(dir, 'snotion.db'), 'not a database'.repeat(500))
    const before = tree(dir)
    const a = answers('백업 폴더 열기', '끝내기')
    expect(await start(dir, a.host)).toBeNull()
    expect(a.opened).toEqual([join(dir, 'AutoBackups', 'Safety')])
    const after = tree(dir)
    // 열어 보는 것만으로 생기는 빈 -wal, -shm은 뺀다
    for (const k of Object.keys(after)) if (/-(wal|shm)$/.test(k)) delete after[k]
    expect(after).toEqual(before)
  })

  it('빈 수첩으로 시작해도 남은 파일과 백업은 지우지 않는다', async () => {
    const { dir, files } = await used()
    rmSync(join(dir, 'snotion.db'))
    writeFileSync(join(dir, 'snotion.db-wal'), '합쳐지지 않은 변경')
    const c = (await start(dir, answers('빈 수첩으로 시작').host))!
    expect(c.entries.counts().all).toBe(0)
    expect(tree(c.paths.attachments)).toEqual(files)
    const aside = readdirSync(c.paths.autoBackups).find((f) => f.startsWith('Damaged_'))!
    expect(readFileSync(join(c.paths.autoBackups, aside, 'snotion.db-wal'), 'utf8')).toBe('합쳐지지 않은 변경')
    expect(readdirSync(join(c.paths.autoBackups, 'Safety'))).toHaveLength(1)
  })

  it('암호를 건 백업만 있으면 빈 수첩으로 열고 그 백업을 골라 복원할 수 있다', async () => {
    const c = await openCore()
    const { a } = fill(c)
    const before = dump(c, ['app_settings'])
    const files = tree(c.paths.attachments)
    const usb = tempDir()
    const kept = join(usb, '내 백업.snbackup')
    const status = join(tempDir(), 'status.json')
    await service(c, inlineRunner, { statusFile: status }).create(kept, '가을 바다 2026!')
    // 나눈 파일은 첫 조각만 센다
    put(join(usb, 'SNotion_Backup_20200101_090000.snbackup.part001'), 'x')
    put(join(usb, 'SNotion_Backup_20200101_090000.snbackup.part002'), 'x')
    put(join(usb, '가족 사진.zip'), 'x')
    c.db.close()
    const broken = Buffer.concat([Buffer.alloc(4096, 7), readFileSync(c.paths.db).subarray(4096)])
    writeFileSync(c.paths.db, broken)

    const x = answers('빈 수첩으로 시작하고 백업 고르기')
    const again = (await start(c.paths.dataDir, { ...x.host, backupDirs: knownBackupDirs(status, c.paths.dataDir) }))!
    expect(x.asked[0]!.detail).toContain(kept)
    expect(x.asked[0]!.detail).toContain('암호를 입력하세요')
    expect(x.picked).toEqual([[kept, join(usb, 'SNotion_Backup_20200101_090000.snbackup.part001')]])
    expect(again.entries.counts().all).toBe(0)
    const aside = readdirSync(again.paths.autoBackups).find((f) => f.startsWith('Damaged_'))!
    expect(readFileSync(join(again.paths.autoBackups, aside, 'snotion.db')).equals(broken)).toBe(true)

    // 찾은 백업이 백업 창의 목록에 보이고, 암호를 넣으면 모두 돌아온다
    again.settings.setMany({ [RECENT_KEY]: JSON.stringify(x.picked[0]) })
    const s = service(again)
    expect((await s.list()).find((b) => b.path === kept)).toMatchObject({ sealed: true, fileName: '내 백업.snbackup' })
    await expect(s.restore(kept, '틀린 암호')).rejects.toThrow()
    await s.restore(kept, '가을 바다 2026!')
    expect(dump(again, ['app_settings'])).toEqual(before)
    expect(tree(again.paths.attachments)).toEqual(files)
    expect(again.entries.get(a)).not.toBeNull()
    expect(existsSync(join(again.paths.autoBackups, aside, 'snotion.db'))).toBe(true)
  })

  it('깨진 백업과 빈 백업은 건너뛰고, 사라진 첨부는 백업에서 채운다', async () => {
    const c = await openCore()
    fill(c)
    c.settings.setMany({ auto_backup_enabled: 'true' })
    const s = service(c)
    await s.runScheduled(new Date(2026, 0, 1, 9))
    const files = tree(c.paths.attachments)
    const bad = (await s.startupSafety(new Date(2026, 0, 3, 9)))!
    writeFileSync(bad, readFileSync(bad).subarray(0, 2000))
    c.db.exec('DELETE FROM entries')
    await s.startupSafety(new Date(2026, 0, 2, 9))
    c.db.close()
    writeFileSync(c.paths.db, '')
    rmSync(c.paths.attachments, { recursive: true })
    const again = (await start(c.paths.dataDir, answers('이 백업으로 복원').host))!
    expect(again.entries.list()).toHaveLength(2)
    expect(tree(again.paths.attachments)).toEqual(files)
  })

  it('복원이 안 되면 다른 백업을 찾는다', async () => {
    const { dir, before } = await used()
    const good = rescueFiles(dir)[0]!.path
    const newer = join(dir, 'AutoBackups', 'Safety', 'Safety_20260105_090000.zip')
    writeFileSync(newer, readFileSync(good))
    rmSync(join(dir, 'snotion.db'))
    let n = 0
    const a = answers('이 백업으로 복원', '다른 백업 찾기', '이 백업으로 복원')
    const run: typeof inlineRunner.run = (name, args, p) => (name === 'rescue' && n++ === 0 ? Promise.reject(new Error('EACCES: permission denied')) : inlineRunner.run(name, args, p))
    const c = (await start(dir, { ...a.host, runner: { run } }))!
    expect(a.asked.map((q) => q.message)).toEqual(['기록이 든 파일을 찾을 수 없습니다', '이 백업으로 복원하지 못했습니다', '기록이 든 파일을 찾을 수 없습니다'])
    expect(a.asked[1]!.detail).toContain('폴더에 쓸 수 없습니다')
    expect(dump(c, ['app_settings'])).toEqual(before)
  })

  it('복원하다 꺼졌으면 묻지 않고 되돌린 뒤 연다', async () => {
    const { dir, before } = await used()
    const back = join(dir, ROLLBACK_DIR)
    mkdirSync(back)
    put(join(back, 'journal.json'), JSON.stringify({ steps: [{ name: 'snotion.db', action: 'replace', existed: true }] }))
    renameSync(join(dir, 'snotion.db'), join(back, 'snotion.db'))
    const a = answers()
    expect(dump((await start(dir, a.host))!, ['app_settings'])).toEqual(before)
    expect(a.asked).toEqual([])
    expect(existsSync(back)).toBe(false)
  })

  it('잠겨 있거나 다른 이유로 못 열면 복원을 권하지 않는다', async () => {
    const { dir } = await used()
    const a = answers()
    await expect(openData(new DataPaths('', dir), () => Promise.reject(Object.assign(new Error('database is locked'), { errcode: 5 })), a.host)).rejects.toThrow('locked')
    expect(a.asked).toEqual([])
    const c = await openCore()
    damagePages(c)
    const again = await openCore(c.paths.dataDir)
    let e: unknown
    try { again.db.all('SELECT content FROM entries') } catch (x) { e = x }
    expect(isDamaged(e)).toBe(true)
  })

  it('데이터 폴더 밖에 저장한 자동 백업도 찾는다', async () => {
    const { dir } = await used()
    const nas = tempDir()
    const file = join(tempDir(), 'status.json')
    new BackupLog(file, dir).succeeded('auto', join(nas, '회사 PC_abc123', 'AutoBackup_20260110_090000.zip'), new Date())
    expect(knownBackupDirs(file, dir)).toEqual([join(nas, '회사 PC_abc123')])
    expect(knownBackupDirs(file, nas)).toEqual([])
    put(join(nas, '회사 PC_abc123', 'AutoBackup_20260110_090000.zip'), 'x')
    put(join(dir, 'AutoBackups', 'Safety', 'PreRestore_20260201_090000.zip'), 'x')
    expect(rescueFiles(dir, knownBackupDirs(file, dir)).map((f) => f.path.split('/').at(-1))).toEqual(['AutoBackup_20260110_090000.zip', 'Safety_20260101_090000.zip', 'PreRestore_20260201_090000.zip'])
  })
})
