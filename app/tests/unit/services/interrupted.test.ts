/** 복원하거나 가져오다 꺼진 때를 흉내 낸다. 멈춘 약속을 버려두고 같은 폴더를 새로 연다 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DataPaths } from '../../../src/main/db/paths'
import { rescueFiles } from '../../../src/main/services/data/recover'
import { importFiles } from '../../../src/main/services/import-files'
import { inlineRunner } from '../../../src/main/services/jobs'
import { createLegacyData, IDS } from '../../legacy-fixture'
import { fill, openCore, PNG, put, service, tempDir } from './helpers'

/** 이 이름의 파일을 다루다가 꺼진다 */
const crash = vi.hoisted(() => ({ at: '', reached: (): void => {} }))
vi.mock('node:fs/promises', async (original) => {
  const real = await original<typeof import('node:fs/promises')>()
  const never = (): Promise<never> => { crash.at = ''; crash.reached(); return new Promise(() => {}) }
  const hit = (...paths: unknown[]): boolean => !!crash.at && paths.some((p) => String(p).normalize('NFC').endsWith(crash.at))
  return {
    ...real,
    rm: (p: string, o: object) => (hit(p) ? never() : real.rm(p, o)),
    // 절반만 쓰고 꺼진다
    copyFile: async (from: string, to: string, mode?: number) => {
      if (!hit(from)) return real.copyFile(from, to, mode)
      const all = await real.readFile(from)
      await real.writeFile(to, all.subarray(0, all.length / 2))
      return never()
    }
  }
})
vi.mock('node:fs', async (original) => {
  const real = await original<typeof import('node:fs')>()
  return {
    ...real,
    writeFileSync: (p: string, data: string, o?: object) => {
      if (!crash.at || !String(p).includes(crash.at)) return real.writeFileSync(p, data, o)
      crash.at = ''
      real.writeFileSync(p, data.slice(0, data.length / 2))
      throw new Error('꺼짐')
    }
  }
})
const crashAt = (name: string): Promise<void> => new Promise((r) => { crash.at = name; crash.reached = r })
beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => {}))
afterEach(() => {
  crash.at = ''
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('도중에 꺼졌을 때', () => {
  it('첨부를 복사하다 꺼진 뒤 다시 가져와도 본문의 그림이 원본과 같다', async () => {
    const from = tempDir()
    createLegacyData(from)
    const image = Buffer.concat([PNG, Buffer.alloc(5000, 7)])
    put(join(from, 'attachments', IDS.e1, '그림 1.png'), image)
    const c = await openCore()
    const reached = crashAt('그림 1.png')
    void service(c).importLegacy(from, 'merge')
    await reached
    c.db.close()
    const again = await openCore(c.paths.dataDir)
    const s = service(again)
    await s.recover()
    await s.importLegacy(from, 'merge')
    const ref = /\]\((.+그림 1\.png)\)/.exec(again.entries.require(IDS.e1).content)![1]!
    expect(readFileSync(again.attachments.resolvePath(ref, IDS.e1)!).equals(image)).toBe(true)
    expect(again.attachments.list(IDS.e1).map((a) => a.ref)).toEqual([`${IDS.e1}/그림 1.png`])
  })

  it('복원하고 옛 파일을 치우다 꺼져도 자동 백업 설정은 지금 값이다', async () => {
    const c = await openCore()
    fill(c)
    const s = service(c)
    const zip = join(tempDir(), 'a.zip')
    await s.create(zip)
    c.settings.setMany({ auto_backup_enabled: 'true', auto_backup_max_count: '20' })
    const reached = crashAt('.snotion-rollback')
    void s.restore(zip)
    await reached
    c.db.close()
    const again = await openCore(c.paths.dataDir)
    await service(again).recover()
    expect([again.settings.get('auto_backup_enabled'), again.settings.get('auto_backup_max_count')]).toEqual(['true', '20'])
  })

  it('데이터 폴더를 적다 꺼져도 고른 폴더를 잊지 않는다', () => {
    const [home, first, second] = [tempDir(), tempDir(), tempDir()]
    new DataPaths('', home).writeCustom(first)
    void crashAt('datapath.config')
    expect(() => new DataPaths('', home).writeCustom(second)).toThrow('꺼짐')
    expect(new DataPaths('', home).dataDir).toBe(first)
  })
})

it('백업을 차례로 여섯 번 복원해 보아도 처음 데이터가 백업에 남는다', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-24T09:00:00') })
  const c = await openCore()
  const s = service(c)
  const zips = Array.from({ length: 6 }, (_, i) => join(tempDir(), `${i}.zip`))
  for (const z of zips) await s.create(z)
  c.entries.create({ title: '오늘 쓴 글', content: '하나뿐인 글' })
  for (const z of zips) {
    vi.advanceTimersByTime(60_000)
    await s.restore(z)
  }
  const kept: string[] = []
  for (const b of rescueFiles(c.paths.dataDir)) {
    kept.push(...(await s.entries(b.path)).map((e) => e.title))
    await s.closeEntries()
  }
  expect(kept).toEqual(['오늘 쓴 글'])
})

it('복원하는 동안 적은 메모는 복원 전 백업에 남는다', async () => {
  const c = await openCore()
  fill(c)
  let write = false
  const s = service(c, inlineRunner, {
    progress: (_task, percent) => {
      if (!write || percent < 60) return
      write = false
      c.entries.create({ title: '빠른 메모', content: '복원 중에 적은 글' })
    }
  })
  const zip = join(tempDir(), 'a.zip')
  await s.create(zip)
  write = true
  await s.restore(zip)
  const [last] = rescueFiles(c.paths.dataDir)
  expect((await s.entries(last!.path)).map((e) => e.title)).toContain('빠른 메모')
  await s.closeEntries()
})

it('보관하는 동안 설정만 바뀌면 복원하고, 기록이 계속 바뀌면 데이터를 그대로 두고 알린다', async () => {
  const c = await openCore()
  fill(c)
  let write = (): void => {}
  const s = service(c, inlineRunner, { progress: () => write() })
  const zip = join(tempDir(), 'a.zip')
  await s.create(zip)
  let n = 0
  // 맞추기도 이렇게 쓴다
  write = () => c.settings.setMany({ zoom: String(++n) })
  await s.restore(zip)
  expect(n).toBeGreaterThan(0)
  const id = c.entries.create({ title: '계속 쓰는 글' }).id
  write = () => void c.entries.update(id, { content: `글 ${++n}` })
  await expect(s.restore(zip)).rejects.toThrow('데이터는 그대로입니다')
  expect(c.entries.require(id).content).toBe(`글 ${n}`)
})

describe('제목과 날짜가 같은 파일 가져오기', () => {
  const files = (dir: string): string[] => ['오전 글', '오후 글'].map((t, i) => put(join(dir, `2026-12-01_품질 회의${i ? ' (2)' : ''}.md`), `---\ntitle: 품질 회의\ndate: 2026-12-01\n---\n${t}\n![그림](a.png)`))
  const texts = (c: Awaited<ReturnType<typeof openCore>>): string[] => c.entries.list({}).map((e) => c.entries.require(e.id).content.split('\n')[0]!).sort()
  it('함께 고른 파일은 본문이 다르면 모두 가져오고, 같으면 한 번만 가져온다', async () => {
    const c = await openCore()
    const dir = tempDir()
    put(join(dir, 'a.png'), PNG)
    const list = files(dir)
    const copy = put(join(dir, '2026-12-01_품질 회의 (3).md'), readFileSync(list[0]!))
    expect(await importFiles(c, [...list, copy], null)).toMatchObject({ entries: 2, skipped: 1, warnings: [expect.stringContaining('이미 같은 기록이 있어')] })
    expect(texts(c)).toEqual(['오전 글', '오후 글'])
    // 다시 가져와도 늘지 않는다
    expect(await importFiles(c, list, null)).toMatchObject({ entries: 0, skipped: 2 })
  })
  it('본문이 같아도 날짜가 다르면 모두 가져온다', async () => {
    const c = await openCore()
    const dir = tempDir()
    const list = ['2026-12-10', '2026-12-17'].map((d) => put(join(dir, `${d}_주간 회의.md`), `---\ntitle: 주간 회의\ndate: ${d}\n---\n## 안건`))
    expect(await importFiles(c, list, null)).toMatchObject({ entries: 2, skipped: 0 })
    expect(c.entries.list({}).map((e) => e.entryDate).sort()).toEqual(['2026-12-10', '2026-12-17'])
  })
  it('전부터 있던 기록과 본문이 다르면 같은 기록이라고 하지 않는다', async () => {
    const c = await openCore()
    c.entries.create({ title: '품질 회의', content: '전에 적은 글', entryDate: '2026-12-01' })
    const { entries, warnings } = await importFiles(c, files(tempDir()).slice(0, 1), null)
    expect(entries).toBe(0)
    expect(warnings[0]).toContain('제목과 날짜가 같은 기록이 이미 있어 건너뛰었습니다. 내용은 다를 수 있습니다.')
  })
})
