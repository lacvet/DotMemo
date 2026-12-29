/** 암호를 건 백업 */
import { randomBytes } from 'node:crypto'
import { copyFileSync, createWriteStream, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { describe, expect, it } from 'vitest'
import { findRescue } from '../../../src/main/services/data/recover'
import { WORK_DIR } from '../../../src/main/services/data/files'
import { sealedHeader, sealStream, unseal } from '../../../src/main/services/data/seal'
import { ZipReader } from '../../../src/main/services/data/zip'
import { NEED_PASSWORD, WRONG_PASSWORD } from '../../../src/shared/backup-password'
import { dump, fill, openCore, service, tempDir, tree } from './helpers'

const PASSWORD = '가을 바다 2026!'
const SETTINGS = ['app_settings']
const CHUNK = 256 * 1024
const HEADER = 80

/** 조각이 여러 개가 되도록 큰 첨부를 더한 데이터 */
async function big(bytes = 900_000) {
  const c = await openCore()
  const ids = fill(c)
  c.attachments.addBytes(ids.a, randomBytes(bytes), '큰 파일.zip', 'application/zip')
  return { c, ids, s: service(c) }
}

describe('잠근 파일', () => {
  it('어떤 길이든 그대로 풀리고, 중간부터 읽어도 같다', async () => {
    const dir = tempDir()
    for (const n of [0, 1, CHUNK - 1, CHUNK, CHUNK + 1, 2 * CHUNK, 2 * CHUNK + 7]) {
      const path = join(dir, `${n}`)
      const data = randomBytes(n)
      const pieces = Array.from({ length: Math.ceil(n / 65_000) }, (_, i) => data.subarray(i * 65_000, (i + 1) * 65_000))
      await pipeline(Readable.from(pieces), await sealStream(PASSWORD, new Date('2026-12-23T01:02:03.000Z')), createWriteStream(path))
      expect(await sealedHeader(path)).toEqual({ createdAt: '2026-12-23T01:02:03.000Z' })
      const u = (await unseal(path, PASSWORD))!
      expect(u.size).toBe(n)
      const read = (at: number, length: number) => new Promise<Buffer>((res, rej) => { const b = Buffer.alloc(length); u.reader.read(b, 0, length, at, (e) => (e ? rej(e) : res(b))) })
      expect((await read(0, n)).equals(data)).toBe(true)
      if (n > CHUNK) expect((await read(CHUNK - 5, n - CHUNK + 5)).equals(data.subarray(CHUNK - 5))).toBe(true)
      await u.close()
    }
  }, 30_000)

  it('같은 내용을 같은 암호로 잠가도 파일이 다르고, 자모가 나뉜 암호로도 열린다', async () => {
    const dir = tempDir()
    for (const n of ['a', 'b']) await pipeline(Readable.from([Buffer.from('같은 내용')]), await sealStream(PASSWORD, new Date(0)), createWriteStream(join(dir, n)))
    expect(readFileSync(join(dir, 'a')).subarray(HEADER).equals(readFileSync(join(dir, 'b')).subarray(HEADER))).toBe(false)
    const u = await unseal(join(dir, 'a'), PASSWORD.normalize('NFD'))
    expect(u?.size).toBe(Buffer.byteLength('같은 내용'))
    await u?.close()
  })
})

describe('암호를 건 백업', () => {
  it('암호가 있어야 열리고, 되살리면 모든 표와 첨부가 같다', async () => {
    const { c, s } = await big()
    const out = join(tempDir(), 'SNotion_Backup_20261223_120000.snbackup')
    const before = dump(c, SETTINGS)
    expect(await s.create(out, PASSWORD)).toMatchObject({ path: out, kind: 'manual', format: 'v5', sealed: true })
    const raw = readFileSync(out)
    for (const word of ['PK\u0003\u0004', 'snotion', '주간 회의', '그림 1']) expect(raw.includes(Buffer.from(word))).toBe(false)
    expect((await s.list()).find((b) => b.path === out)).toMatchObject({ sealed: true, kind: 'manual' })
    expect((await s.list()).find((b) => b.path === out)!.broken).toBeUndefined()

    const dst = await openCore()
    const t = service(dst)
    dst.entries.create({ title: '교체될 기록', content: 'x', entryDate: '2026-01-01' })
    const now = dump(dst)
    for (const run of [t.preview.bind(t), t.check.bind(t), t.entries.bind(t), t.inspect.bind(t), t.restore.bind(t)] as ((p: string, w?: string) => Promise<unknown>)[]) {
      await expect(run(out)).rejects.toThrow(NEED_PASSWORD)
      await expect(run(out, `${PASSWORD} `)).rejects.toThrow(WRONG_PASSWORD)
    }
    expect(dump(dst)).toEqual(now)
    expect((await t.list()).filter((b) => b.kind === 'safety')).toEqual([])

    expect((await t.preview(out, PASSWORD)).backup).toMatchObject({ entries: 3, includesAttachments: true })
    await t.check(out, PASSWORD)
    await t.restore(out, PASSWORD)
    expect(dump(dst, SETTINGS)).toEqual(before)
    expect(tree(dst.paths.attachments)).toEqual(tree(c.paths.attachments))
    // 되살리기 전에 남긴 안전 백업은 암호 없이 열린다
    const safety = (await t.list()).find((b) => b.kind === 'safety')!
    expect(safety.sealed).toBeUndefined()
    await t.restore(safety.path)
    expect(dst.entries.list().map((e) => e.title)).toEqual(['교체될 기록'])
  }, 60_000)

  it('짧거나 빈 암호면 만들지 않는다. 암호 없는 파일도 남기지 않는다', async () => {
    const { s } = await big(10)
    const dir = tempDir()
    for (const p of ['', '1234567']) await expect(s.create(join(dir, 'a.snbackup'), p)).rejects.toThrow('8자 이상')
    expect(readdirSync(dir)).toEqual([])
  })

  it('잘리거나 바뀌거나 순서가 바뀐 파일은 거부하고 지금 데이터를 그대로 둔다', async () => {
    const { s } = await big()
    const dir = tempDir()
    const good = join(dir, 'good.snbackup')
    await s.create(good, PASSWORD)
    const bytes = readFileSync(good)
    const at = (i: number): number => HEADER + i * (CHUNK + 16)
    const flip = (i: number): Buffer => { const b = Buffer.from(bytes); b[i]! ^= 1; return b }
    const cases: Record<string, Buffer> = {
      '중간에서 잘림': bytes.subarray(0, Math.floor(bytes.length / 2)),
      '조각 끝에서 잘림': bytes.subarray(0, at(2)),
      '머리글만 남음': bytes.subarray(0, HEADER),
      '머리글도 잘림': bytes.subarray(0, 40),
      '첫 조각의 바이트': flip(at(0) + 100),
      '가운데 조각의 바이트': flip(at(1) + 5000),
      '마지막 바이트': flip(bytes.length - 1),
      '만든 시각': flip(16),
      '계산량을 부풀림': (() => { const b = Buffer.from(bytes); b[9] = 30; return b })(),
      '순서가 바뀜': Buffer.concat([bytes.subarray(0, HEADER), bytes.subarray(at(1), at(2)), bytes.subarray(at(0), at(1)), bytes.subarray(at(2))])
    }
    const dst = await openCore()
    fill(dst)
    const t = service(dst)
    const now = dump(dst)
    const bad = join(dir, 'bad.snbackup')
    for (const [name, b] of Object.entries(cases)) {
      writeFileSync(bad, b)
      await expect(t.restore(bad, PASSWORD), name).rejects.toThrow()
      await expect(t.check(bad, PASSWORD), name).rejects.toThrow()
    }
    expect(dump(dst)).toEqual(now)
    writeFileSync(bad, bytes.subarray(0, at(2)))
    await expect(t.check(bad, PASSWORD)).rejects.toThrow('손상되었습니다')
  }, 60_000)

  it('여러 조각으로 나눈 백업도 암호로 연다', async () => {
    const { c, s } = await big(2_500_000)
    c.settings.setMany({ backup_split_enabled: 'true', backup_split_size_mb: '1' })
    const dir = tempDir()
    c.settings.setMany({ backup_default_path: dir })
    const out = join(dir, 'SNotion_Backup_20261223_120000.snbackup')
    const made = await s.create(out, PASSWORD)
    expect(readdirSync(dir).length).toBeGreaterThan(3)
    const [found] = (await s.list()).filter((b) => b.kind === 'manual')
    expect(found).toMatchObject({ sealed: true, fileName: basename(out), size: made.size })
    const dst = await openCore()
    const t = service(dst)
    await expect(t.preview(made.path)).rejects.toThrow(NEED_PASSWORD)
    await t.restore(`${out}.manifest`, PASSWORD)
    expect(tree(dst.paths.attachments)).toEqual(tree(c.paths.attachments))
    await s.remove(made.path)
    expect(readdirSync(dir)).toEqual([])
  }, 60_000)

  it('기록만 골라 되살리고, 암호를 디스크에 적지 않는다', async () => {
    const { c, ids, s } = await big()
    const out = join(tempDir(), 'a.snbackup')
    await s.create(out, PASSWORD)
    c.entries.remove([ids.a])
    c.entries.purge([ids.a])
    expect(c.entries.get(ids.a)).toBeNull()
    expect((await s.entries(out, PASSWORD)).find((e) => e.id === ids.a)).toMatchObject({ state: 'missing' })
    const work = join(c.paths.dataDir, WORK_DIR)
    for (const [dir] of readdirSync(work).map((d) => [join(work, d)])) for (const f of readdirSync(dir!).filter((n) => n.endsWith('.json'))) expect(readFileSync(join(dir!, f), 'utf8')).not.toContain(PASSWORD)
    expect(await s.entryText(out, ids.a)).toContain('두 번째 문단')
    expect(await s.restoreEntries(out, [ids.a])).toMatchObject({ ids: [ids.a], lostFiles: 0 })
    expect(c.attachments.list(ids.a).map((x) => x.fileName).sort()).toEqual(['그림 1.png', '큰 파일.zip'])
    await s.closeEntries()
    await expect(s.entryText(out, ids.a)).rejects.toThrow('다시 열어')
    expect(existsSync(work) ? readdirSync(work) : []).toEqual([])
  }, 60_000)

  it('가져오기로 합치거나 모두 바꾼다', async () => {
    const { c, s } = await big()
    const out = join(tempDir(), 'a.snbackup')
    await s.create(out, PASSWORD)
    for (const mode of ['merge', 'replace'] as const) {
      const dst = await openCore()
      dst.entries.create({ title: '원래 있던 기록', content: '', entryDate: '2026-01-01' })
      const t = service(dst)
      expect(await t.inspect(out, PASSWORD)).toMatchObject({ kind: 'backup-zip', entries: 3 })
      await expect(t.importLegacy(out, mode)).rejects.toThrow(NEED_PASSWORD)
      await t.importLegacy(out, mode, PASSWORD)
      const titles = dst.entries.list().map((e) => e.title)
      expect(titles).toContain('주간 회의')
      expect(titles.includes('원래 있던 기록')).toBe(mode === 'merge')
    }
    expect(c.entries.list().length).toBe(2)
  }, 60_000)

  it('자동·안전 백업은 암호 없이 만들고, DB가 깨졌을 때 앱이 스스로 찾는다', async () => {
    const { c, s } = await big(10)
    const second = tempDir()
    await s.setSecondDir(second)
    c.settings.setMany({ auto_backup_enabled: 'true' })
    // 가장 최근 백업이 암호를 건 것이어도 열 수 있는 백업을 고른다
    const sealed = join(c.paths.autoBackups, 'SNotion_Backup_20991231_235959.snbackup')
    mkdirSync(c.paths.autoBackups, { recursive: true })
    await s.create(sealed, PASSWORD)
    copyFileSync(sealed, sealed.replace('.snbackup', '.zip'))
    const auto = (await s.runScheduled())!
    const safety = (await s.startupSafety())!
    for (const p of [auto, safety]) {
      expect(await sealedHeader(p)).toBeNull()
      ;(await ZipReader.open(p)).close()
    }
    expect((await findRescue({ dataDir: c.paths.dataDir, extra: [], skip: [] }))?.entries).toBe(3)
    await s.copied()
    const other = service(await openCore())
    await other.setSecondDir(second)
    expect((await other.list()).filter((b) => b.sealed).map((b) => [b.fileName, b.second])).toEqual([[basename(sealed), true]])
  }, 60_000)
})
