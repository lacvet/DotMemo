import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, truncateSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { tmpOf } from '../../../src/main/services/data/backup'
import { writeZip, ZipReader } from '../../../src/main/services/data/zip'
import { ROLLBACK_DIR } from '../../../src/main/services/data/swap'
import { WORK_DIR } from '../../../src/main/services/data/files'
import { copyTree, dump, fill, fts, openCore, service, tempDir, tree } from './helpers'

const SETTINGS = ['app_settings']
const leftovers = (dir: string): string[] => readdirSync(dir).filter((f) => f === ROLLBACK_DIR || f.endsWith('.tmp') || (f === WORK_DIR && readdirSync(join(dir, f)).length > 0))

describe('백업과 복원', () => {
  it('다른 폴더에 복원하면 모든 표의 행과 첨부가 같다', async () => {
    const src = await openCore()
    fill(src)
    writeFileSync(src.paths.encryption, Buffer.alloc(48, 7))
    const out = join(tempDir(), '백업.zip')
    const before = dump(src, SETTINGS)
    const info = await service(src).create(out)
    expect(info).toMatchObject({ path: out, kind: 'manual', format: 'v5' })
    for (const rows of Object.values(before)) expect(rows.length).toBeGreaterThan(0)

    const dst = await openCore()
    dst.entries.create({ title: '교체될 기록', content: 'x', entryDate: '2026-01-01' })
    const s = service(dst)
    const r = await s.restore(out)
    expect(dump(dst, SETTINGS)).toEqual(before)
    expect(dst.settings.get('theme')).toBe('Nord')
    expect(tree(dst.paths.attachments)).toEqual(tree(src.paths.attachments))
    expect(readFileSync(dst.paths.snippets)).toEqual(readFileSync(src.paths.snippets))
    expect(readFileSync(dst.paths.encryption)).toEqual(readFileSync(src.paths.encryption))
    expect(r.entries).toBe(3)
    expect(fts(dst, '참고')).toEqual(['설계 문서'])
    expect(s.events.at(-1)).toEqual({ task: 'restore', percent: 100 })
    expect(leftovers(dst.paths.dataDir)).toEqual([])
    // 교체 전 데이터가 안전 백업에 남아 다시 되돌릴 수 있다
    const safety = (await s.list()).find((b) => b.kind === 'safety')!
    await s.restore(safety.path)
    expect(dst.entries.list().map((e) => e.title)).toEqual(['교체될 기록'])
  })

  it('저장하지 않은 그림은 백업에 넣지 않고, 복원해도 그대로 둔다', async () => {
    const c = await openCore()
    fill(c)
    const id = await c.pictureDrafts.start('가리기 전')
    await c.pictureDrafts.state(id, '{}')
    await c.pictureDrafts.letGo()
    const out = join(tempDir(), 'a.zip')
    await service(c).create(out)
    const zip = await ZipReader.open(out)
    expect(zip.entries.map((e) => e.name).filter((n) => /draft/i.test(n))).toEqual([])
    zip.close()
    await service(c).restore(out)
    expect((await c.pictureDrafts.list()).map((d) => d.id)).toEqual([id])
  })

  it('백업한 뒤 WAL에만 있던 내용도 들어 있다', async () => {
    const c = await openCore()
    c.db.exec('PRAGMA wal_autocheckpoint = 0; PRAGMA wal_checkpoint(TRUNCATE)')
    c.entries.create({ title: 'WAL 기록', content: '', entryDate: '2026-01-01' })
    const out = join(tempDir(), 'a.zip')
    await service(c).create(out)
    const d = await openCore()
    await service(d).restore(out)
    expect(d.entries.list().map((e) => e.title)).toEqual(['WAL 기록'])
  })

  it('손상된 백업은 거부하고 현재 데이터를 그대로 둔다', async () => {
    const src = await openCore()
    fill(src)
    const dir = tempDir()
    const good = join(dir, 'good.zip')
    await service(src).create(good)
    const bytes = readFileSync(good)

    const dst = await openCore()
    fill(dst)
    const s = service(dst)
    const data = dump(dst)
    const files = tree(dst.paths.attachments)
    const cases: Record<string, () => void | Promise<void>> = {
      '잘린 파일': () => { writeFileSync(join(dir, 'bad.zip'), bytes); truncateSync(join(dir, 'bad.zip'), Math.floor(bytes.length / 2)) },
      // 한 바이트만 바꾸면 압축을 풀었을 때 같은 내용이 나오는 때가 드물게 있다
      '바뀐 바이트': () => { const b = Buffer.from(bytes); for (let i = 2000; i < 2032; i++) b[i]! ^= 0xff; writeFileSync(join(dir, 'bad.zip'), b) },
      '빈 파일': () => writeFileSync(join(dir, 'bad.zip'), ''),
      '해시가 다른 목록': async () => {
        await writeZip(join(dir, 'bad.zip'), [{ name: 'data/snotion.db', file: src.paths.db }], (f) => ({ name: 'snotion-backup.json', data: JSON.stringify({ format: 'snotion-backup', version: 1, files: f.map((x) => ({ ...x, sha256: '0'.repeat(64) })) }) }))
      },
      'DB가 아닌 파일': async () => {
        await writeZip(join(dir, 'bad.zip'), [{ name: 'data/snotion.db', data: 'not a database, just text'.repeat(100) }], (files) => ({ name: 'snotion-backup.json', data: JSON.stringify({ format: 'snotion-backup', version: 1, files, includesAttachments: true }) }))
      },
      '더 새로운 버전': async () => {
        await writeZip(join(dir, 'bad.zip'), [{ name: 'data/snotion.db', file: src.paths.db }], (files) => ({ name: 'snotion-backup.json', data: JSON.stringify({ format: 'snotion-backup', version: 99, files }) }))
      }
    }
    for (const [name, make] of Object.entries(cases)) {
      await make()
      await expect(s.restore(join(dir, 'bad.zip')), name).rejects.toThrow()
      expect(dump(dst), name).toEqual(data)
      expect(tree(dst.paths.attachments), name).toEqual(files)
      expect(leftovers(dst.paths.dataDir), name).toEqual([])
    }
  })

  it('교체 도중 어느 단계에서 실패해도 원래대로 되돌린다', async () => {
    const src = await openCore()
    fill(src)
    const out = join(tempDir(), 'a.zip')
    await service(src).create(out)
    const dst = await openCore()
    dst.entries.create({ title: '지킬 기록', content: '내용', entryDate: '2026-01-01' })
    dst.snippets.save('keep', '지킴')
    const s = service(dst)
    const steps: string[] = []
    s.onSwapStep = (x) => void steps.push(x)
    // 한 번은 끝까지 실행해 단계 이름을 모은 뒤 처음 상태로 되돌린다
    const base = join(tempDir(), 'base.zip')
    await s.create(base)
    await s.restore(out)
    const all = steps.splice(0)
    expect(all.length).toBeGreaterThan(6)
    await s.restore(base)
    const data = dump(dst)
    const files = tree(dst.paths.attachments)
    const snippets = readFileSync(dst.paths.snippets, 'utf8')
    for (const at of all) {
      s.onSwapStep = (x) => { if (x === at) throw new Error('디스크 오류') }
      await expect(s.restore(out), at).rejects.toThrow('원래 상태로 되돌렸습니다')
      expect(dump(dst), at).toEqual(data)
      expect(tree(dst.paths.attachments), at).toEqual(files)
      expect(readFileSync(dst.paths.snippets, 'utf8'), at).toBe(snippets)
      expect(leftovers(dst.paths.dataDir), at).toEqual([])
    }
  })

  it('교체 도중 앱이 꺼졌으면 다음 실행에서 되돌린다', async () => {
    const src = await openCore()
    fill(src)
    const out = join(tempDir(), 'a.zip')
    await service(src).create(out)
    const dir = tempDir()
    const dst = await openCore(dir)
    dst.entries.create({ title: '지킬 기록', content: '내용', entryDate: '2026-01-01' })
    const s = service(dst)
    // 되돌림 폴더와 옮기는 중이던 파일을 그 순간의 모습으로 복사해 둔다
    const crash = join(tempDir(), 'crash')
    s.onSwapStep = (x) => { if (x === 'in:attachments') copyTree(dir, crash) }
    await s.restore(out)
    expect(existsSync(join(crash, ROLLBACK_DIR, 'journal.json'))).toBe(true)
    const again = await openCore(crash)
    await service(again).recover()
    expect(again.entries.list().map((e) => e.title)).toEqual(['지킬 기록'])
    expect(leftovers(crash)).toEqual([])
  })

  it('큰 백업은 나누고, 조각 하나만 골라도 복원한다', async () => {
    const src = await openCore()
    const { a } = fill(src)
    src.attachments.addBytes(a, Buffer.from(Array.from({ length: 3_000_000 }, (_, i) => (i * 7919) % 251)), 'big.zip', 'application/zip')
    src.settings.setMany({ backup_split_size_mb: '1' })
    const dir = tempDir()
    const s = service(src)
    const info = await s.create(join(dir, '분할.zip'))
    const parts = readdirSync(dir).sort()
    expect(parts).toEqual(['분할.zip.manifest', '분할.zip.part001', '분할.zip.part002', '분할.zip.part003'].map((x) => x))
    expect((await s.list()).find((b) => b.path === info.path)).toMatchObject({ fileName: '분할.zip', format: 'v5', size: info.size })
    const dst = await openCore()
    await service(dst).restore(join(dir, '분할.zip.part002'))
    expect(dump(dst, SETTINGS)).toEqual(dump(src, SETTINGS))
    expect(tree(dst.paths.attachments)).toEqual(tree(src.paths.attachments))
    rmSync(join(dir, '분할.zip.part002'))
    await expect(service(dst).restore(info.path)).rejects.toThrow('2번째 조각이 없습니다')
  })

  it('DB 파일 백업은 첨부를 건드리지 않고 복원한다', async () => {
    const c = await openCore()
    fill(c)
    const dir = join(c.paths.dataDir, 'backups')
    mkdirSync(dir)
    c.db.run('VACUUM INTO ?', [join(dir, 'snotion_manual_20260401_120000.db')])
    c.entries.create({ title: '나중 기록', content: '', entryDate: '2026-01-01' })
    const files = tree(c.paths.attachments)
    const s = service(c)
    const item = (await s.list()).find((b) => b.format === 'db')!
    expect(new Date(item.createdAt).getHours()).toBe(12)
    await s.restore(item.path)
    expect(c.entries.list().some((e) => e.title === '나중 기록')).toBe(false)
    expect(tree(c.paths.attachments)).toEqual(files)
  })

  it('목록에 없는 파일은 지우지 않는다', async () => {
    const c = await openCore()
    const s = service(c)
    const other = join(tempDir(), 'other.zip')
    writeFileSync(other, 'x')
    await expect(s.remove(other)).rejects.toThrow('목록에 있는')
    expect(existsSync(other)).toBe(true)
    const out = join(tempDir(), 'mine.zip')
    await s.create(out)
    await s.remove(out)
    expect(existsSync(out)).toBe(false)
    expect(await s.list()).toEqual([])
  })
})

describe('자동 백업', () => {
  it('간격이 지나야 만들고 개수와 보관일에 맞춰 정리한다', async () => {
    const c = await openCore()
    fill(c)
    const s = service(c)
    const dir = tempDir()
    c.settings.setMany({ auto_backup_enabled: 'false', auto_backup_path: dir, auto_backup_interval_hours: '24', auto_backup_max_count: '3' })
    const day = (d: number, h = 9): Date => new Date(2026, 3, d, h)
    expect(await s.runScheduled(day(1))).toBeNull()
    c.settings.setMany({ auto_backup_enabled: 'true' })
    writeFileSync(join(dir, '사용자 파일.zip'), 'x')
    for (let d = 1; d <= 5; d++) {
      expect(await s.runScheduled(day(d))).toContain(`AutoBackup_2026040${d}_090000.zip`)
      expect(await s.runScheduled(day(d, 20))).toBeNull()
    }
    const mine = join(dir, '회사 PC_abc123')
    expect(readdirSync(dir).sort()).toEqual(['사용자 파일.zip', '회사 PC_abc123'])
    expect(readdirSync(mine).sort()).toEqual(['AutoBackup_20260403_090000.zip', 'AutoBackup_20260404_090000.zip', 'AutoBackup_20260405_090000.zip'])
    // 보관일이 지나도 가장 최근 것은 남는다
    c.settings.setMany({ backup_retention_days: '10' })
    await s.runScheduled(day(25))
    expect(readdirSync(mine)).toEqual(['AutoBackup_20260425_090000.zip'])
    expect(s.events).toEqual([])
  })

  it('지정한 폴더를 쓸 수 없으면 기본 위치에 만든다', async () => {
    const c = await openCore()
    const file = join(tempDir(), 'file')
    writeFileSync(file, '')
    c.settings.setMany({ auto_backup_enabled: 'true', auto_backup_path: join(file, 'sub') })
    expect(await service(c).runScheduled()).toContain(c.paths.autoBackups)
  })

  it('안전 백업은 하루 한 번이고 데이터베이스만 담는다', async () => {
    const c = await openCore()
    fill(c)
    const s = service(c)
    for (let d = 1; d <= 5; d++) {
      expect(await s.startupSafety(new Date(2026, 3, d, 9))).not.toBeNull()
      expect(await s.startupSafety(new Date(2026, 3, d, 10))).toBeNull()
    }
    const list = (await s.list()).filter((b) => b.kind === 'safety')
    expect(list).toHaveLength(5)
    const zip = await ZipReader.open(list[0]!.path)
    expect(zip.entries.some((e) => e.name.includes('attachments'))).toBe(false)
    zip.close()
    // DB만 든 안전 백업을 복원해도 첨부는 그대로다
    const files = tree(c.paths.attachments)
    await s.restore(list[0]!.path)
    expect(tree(c.paths.attachments)).toEqual(files)
  })
})

describe('백업 도중 강제 종료', () => {
  it('다음 실행에서 쓰다 만 파일만 지우고 기존 백업은 그대로 둔다', async () => {
    const c = await openCore()
    fill(c)
    const dir = tempDir()
    const target = join(dir, '백업.zip')
    await service(c).create(target)
    const before = tree(dir)
    // 프로세스가 사라진 것처럼, 임시 파일만 쓰고 끝나지 않는 실행기
    let started = (): void => {}
    const writing = new Promise<void>((r) => (started = r))
    void service(c, { run: () => { writeFileSync(tmpOf(target), '쓰다 만 백업'); started(); return new Promise(() => {}) }, stop: async () => {} }).create(target)
    await writing
    writeFileSync(join(dir, '.다른 프로그램.123.tmp'), '남의 파일')
    expect(readdirSync(dir)).toHaveLength(3)
    await service(c).recover()
    expect(tree(dir)).toEqual({ ...before, '.다른 프로그램.123.tmp': expect.any(String) })
    expect(leftovers(c.paths.dataDir)).toEqual([])
  })
})

describe('유지보수', () => {
  it('최적화한 뒤에도 검색 색인이 본문과 맞는다', async () => {
    const c = await openCore()
    for (let i = 0; i < 300; i++) c.entries.create({ title: `기록 ${i}`, content: `고유단어${i} 본문`, entryDate: '2026-01-01' })
    // rowid에 빈자리를 만들어 VACUUM이 번호를 다시 매기게 한다
    c.purge(c.entries.list().filter((_, i) => i % 3 === 0).map((e) => e.id))
    const left = c.entries.list()
    const s = service(c)
    const r = await s.maintenance()
    expect(r.map((x) => [x.step, x.ok])).toEqual([['데이터베이스 무결성 검사', true], ['연결 정보 검사', true], ['첨부 파일 확인', true], ['저장 공간 최적화', true], ['검색 색인 다시 만들기', true]])
    for (const e of left) expect(fts(c, `고유단어${e.title.slice(3)}`)).toEqual([e.title])
    expect(s.events.at(-1)!.percent).toBe(100)
  })

  it('구버전이 어긋나게 남긴 색인을 처음 열 때 바로잡는다', async () => {
    const c = await openCore()
    c.entries.create({ title: '가', content: '사과', entryDate: '2026-01-01' })
    c.db.exec("INSERT INTO entries_fts(entries_fts) VALUES('delete-all')")
    expect(fts(c, '사과')).toEqual([])
    await service(c).recover()
    expect(fts(c, '사과')).toEqual(['가'])
  })

  it('고아 첨부와 사라진 파일을 알리되 지우지 않는다', async () => {
    const c = await openCore()
    const { a } = fill(c)
    const orphan = join(c.paths.attachments, 'no-such-entry')
    mkdirSync(orphan)
    writeFileSync(join(orphan, 'x.txt'), 'x')
    for (const id of ['cover-folder', 'template-folder']) {
      mkdirSync(join(c.paths.attachments, id))
      writeFileSync(join(c.paths.attachments, id, 'x.png'), 'x')
    }
    c.entries.update(a, { cover: 'cover-folder/x.png' })
    c.templates.save({ name: '그림 서식', content: '![](template-folder/x.png)' })
    rmSync(c.attachments.resolvePath(c.attachments.list(a)[0]!.filePath, a)!)
    const step = (await service(c).maintenance()).find((x) => x.step === '첨부 파일 확인')!
    expect(step.ok).toBe(false)
    expect(step.message).toContain('찾을 수 없는 첨부가 1건')
    expect(step.message).toContain('폴더가 1개')
    expect(existsSync(join(orphan, 'x.txt'))).toBe(true)
  })
})
