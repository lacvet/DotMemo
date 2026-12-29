import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { inlineRunner } from '../../../src/main/services/jobs'
import { fill, openCore, service, tempDir } from './helpers'

describe('복원하기 전의 보관', () => {
  // 앱은 열리지만 기록을 세다가 오류가 나는 손상이다. 백업이 가장 필요한 때라 복원이 막히면 안 된다
  it.each(['idx_entries_updated', 'idx_entries_deleted', 'attachments'])('%s 쪽이 깨진 데이터에서도 복원한다', async (name) => {
    const c = await openCore()
    fill(c)
    const zip = join(tempDir(), 'a.zip')
    await service(c).create(zip)
    const count = c.entries.counts().all
    const root = Number(c.db.get('SELECT rootpage AS r FROM sqlite_master WHERE name = ?', [name])!['r'])
    const size = Number(c.db.get('PRAGMA page_size')!['page_size'])
    c.db.exec('PRAGMA wal_checkpoint(TRUNCATE)')
    c.db.close()
    const bytes = readFileSync(c.paths.db)
    writeFileSync(c.paths.db, bytes.fill(0x5a, size * (root - 1), size * root))
    const broken = await openCore(c.paths.dataDir)
    await service(broken).restore(zip)
    expect(broken.entries.counts().all).toBe(count)
  })
  it('시각이 앞선 기록이 있어도 보관하는 동안 고친 글을 알아채 다시 보관한다', async () => {
    const c = await openCore()
    fill(c)
    const zip = join(tempDir(), 'a.zip')
    await service(c).create(zip)
    const ahead = c.entries.create({ title: '앞선 시계', content: 'x' }).id
    c.db.run("UPDATE entries SET updated_at = '2099-01-01T00:00:00.000Z' WHERE id = ?", [ahead])
    const id = c.entries.create({ title: '글', content: '처음' }).id
    let done = false
    const s = service(c, inlineRunner, { progress: (_t: string, p: number) => {
      if (done || p < 80) return
      done = true
      c.entries.update(id, { content: '보관하는 동안 고친 글' })
    } })
    const report = await s.restore(zip)
    const kept = join(c.paths.autoBackups, 'Safety', /PreRestore_\d+_\d+\.zip/.exec(report.warnings.join(' '))![0])
    await s.entries(kept)
    expect(await s.entryText(kept, id)).toBe('보관하는 동안 고친 글')
    await s.closeEntries()
  })
})
