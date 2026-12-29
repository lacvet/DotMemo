import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { copyFile, truncate } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Core } from '../../../src/main/core'
import { DataPaths } from '../../../src/main/db/paths'
import { changeDataDir, type MoveRequest } from '../../../src/main/platform/data-dir'
import { EXISTING_DATA, SHARED_FOLDER, type ExistingData } from '../../../src/main/platform/info'
import { createLegacyData, IDS } from '../../legacy-fixture'

/** 백신이 새 폴더의 파일을 잠깐 잡고 있는 것을 흉내 낸다. 이름마다 이만큼 이름 바꾸기가 실패한다 */
const busy = vi.hoisted(() => ({ times: 0, seen: new Map<string, number>() }))
vi.mock('node:fs/promises', async (original) => {
  const real = await original<typeof import('node:fs/promises')>()
  return {
    ...real,
    rename: async (a: string, b: string) => {
      const n = busy.seen.get(a) ?? 0
      busy.seen.set(a, n + 1)
      if (n < busy.times) throw Object.assign(new Error(`EPERM: operation not permitted, rename '${a}'`), { code: 'EPERM' })
      return real.rename(a, b)
    }
  }
})
afterEach(() => { busy.times = 0; busy.seen.clear() })

let root: string
let base: string
let core: Core
const target = (): string => join(root, '새 폴더')
const move = (o: Partial<MoveRequest> = {}): Promise<string> =>
  changeDataDir({ paths: core.paths, picked: target(), withClosedDb: (f) => core.withClosedDb(f), flush: async () => {}, ...o })
const reopen = async (): Promise<Core> => {
  core.close()
  core = await Core.open(new DataPaths('', base))
  return core
}
const attachment = (dir: string): string => join(dir, 'attachments', IDS.e1, '그림 1.png')

beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), 'snotion-dir-'))
  base = join(root, 'SNotion')
  createLegacyData(base)
  writeFileSync(join(base, 'encryption.dat'), 'x'.repeat(48))
  mkdirSync(join(base, '.profile'), { recursive: true })
  core = await Core.open(new DataPaths('', base))
})
afterEach(() => { core.close(); rmSync(root, { recursive: true, force: true }) })

describe('데이터 폴더 변경', () => {
  it('모두 복사하고 전환하며 원본은 그대로 둔다', async () => {
    core.entries.create({ title: 'WAL에만 있는 최근 기록' })
    const steps: number[] = []
    expect(await move({ progress: (p) => steps.push(p) })).toBe(target())
    expect(existsSync(join(base, 'snotion.db'))).toBe(true)
    expect(readFileSync(attachment(base))).toEqual(readFileSync(attachment(target())))
    expect(readdirSync(target()).sort()).toEqual(['AutoBackups', 'attachments', 'encryption.dat', 'snippets.json', 'snotion.db'])
    expect(steps.at(-1)).toBe(98)
    const c = await reopen()
    expect(c.paths.dataDir).toBe(target())
    expect(c.entries.findByTitle('WAL에만 있는 최근 기록')).not.toBeNull()
    expect(c.attachments.list(IDS.e1)[0]!.url).not.toBeNull()
  })
  it('그림 편집의 이어 하기 파일은 가리기 전의 그림이 들어 있어 옮기지 않고, 그 자리에서 이어서 쓴다', async () => {
    const id = await core.pictureDrafts.start('가리기 전')
    await core.pictureDrafts.state(id, '{}')
    await core.pictureDrafts.letGo()
    await move()
    expect(readdirSync(target())).not.toContain('PictureDrafts')
    const c = await reopen()
    expect(c.paths.dataDir).toBe(target())
    expect((await c.pictureDrafts.list()).map((d) => d.id)).toEqual([id])
  })
  it('DB를 복사하기 직전에 저장한 편집 내용까지 옮긴다', async () => {
    await move({ flush: async () => { core.entries.update(IDS.e2, { content: '마지막 편집' }); writeFileSync(join(base, 'attachments', IDS.e1, '새 파일.txt'), '추가') } })
    const c = await reopen()
    expect(c.entries.require(IDS.e2).content).toBe('마지막 편집')
    expect(existsSync(join(target(), 'attachments', IDS.e1, '새 파일.txt'))).toBe(true)
  })
  it('동기화 폴더는 알고도 고른 경우에만 옮긴다', async () => {
    const shared = async (): Promise<string> => 'Dropbox'
    await expect(move({ shared })).rejects.toThrow(SHARED_FOLDER + JSON.stringify({ dir: target(), service: 'Dropbox' }))
    expect(existsSync(target())).toBe(false)
    expect(await move({ shared, allowShared: true })).toBe(target())
  })
  it('다른 파일이 있는 폴더를 고르면 그 안에 SNotion 폴더를 만든다', async () => {
    mkdirSync(target())
    writeFileSync(join(target(), '사진.jpg'), '1')
    expect(await move()).toBe(join(target(), 'SNotion'))
    expect(readdirSync(target()).sort()).toEqual(['SNotion', '사진.jpg'])
  })
  it.each([
    ['복사 오류', async () => { throw new Error('디스크 오류') }],
    ['잘린 파일', async (a: string, b: string) => { await copyFile(a, b); await truncate(b, 1) }]
  ])('%s가 나면 원래 폴더를 유지하고 흔적을 남기지 않는다', async (_n, copy) => {
    mkdirSync(target())
    await expect(move({ copy })).rejects.toThrow()
    expect(readdirSync(target())).toEqual([])
    expect(existsSync(join(base, 'datapath.config'))).toBe(false)
    const c = await reopen()
    expect(c.paths.dataDir).toBe(base)
    expect(c.entries.counts().all).toBe(2)
  })
  it('전환한 뒤에 실패하면 새 폴더의 데이터를 지우지 않는다', async () => {
    const withClosedDb = async <R,>(f: () => Promise<R>): Promise<R> => { await core.withClosedDb(f); throw new Error('DB 다시 열기 실패') }
    await expect(move({ withClosedDb })).rejects.toThrow('DB 다시 열기 실패')
    const c = await reopen()
    expect(c.paths.dataDir).toBe(target())
    expect(c.entries.counts().all).toBe(2)
    expect(existsSync(attachment(target()))).toBe(true)
  })
  it('편집 내용을 저장하지 못하면 전환하지 않는다', async () => {
    await expect(move({ flush: async () => { throw new Error('저장 실패') } })).rejects.toThrow('저장 실패')
    expect(existsSync(target())).toBe(false)
    expect(core.entries.counts().all).toBe(2)
  })
  it('지금 폴더와 그 안쪽 폴더는 거부한다', async () => {
    await expect(move({ picked: base })).rejects.toThrow('이미 사용 중')
    await expect(move({ picked: join(base, 'attachments', 'x') })).rejects.toThrow('안으로는')
  })
})

describe('대상 폴더에 데이터가 있을 때', () => {
  beforeEach(async () => {
    const other = await Core.open(new DataPaths('', target()))
    other.entries.create({ title: '저쪽 기록' })
    other.close()
    writeFileSync(join(target(), 'encryption.dat'), 'other')
  })
  it('묻기 전에는 아무것도 바꾸지 않고 요약을 알린다', async () => {
    const before = readFileSync(join(target(), 'snotion.db'))
    const e = await move().then(() => null, (x: Error) => x)
    expect(e!.message.startsWith(EXISTING_DATA)).toBe(true)
    expect(JSON.parse(e!.message.slice(EXISTING_DATA.length)) as ExistingData).toMatchObject({ dir: target(), entries: 1 })
    expect(readFileSync(join(target(), 'snotion.db'))).toEqual(before)
    expect(existsSync(join(base, 'datapath.config'))).toBe(false)
  })
  it('그 데이터를 쓰기로 하면 전환만 한다', async () => {
    await move({ mode: 'use' })
    expect((await reopen()).entries.list().map((e) => e.title)).toEqual(['저쪽 기록'])
  })
  it('현재 데이터로 바꾸면 기존 것은 따로 보관한다', async () => {
    await move({ mode: 'replace' })
    const kept = readdirSync(target()).find((n) => n.startsWith('Replaced_'))!
    expect(readFileSync(join(target(), kept, 'encryption.dat'), 'utf8')).toBe('other')
    expect(existsSync(join(target(), kept, 'snotion.db'))).toBe(true)
    expect((await reopen()).entries.counts().all).toBe(2)
  })
  it('백신이 파일을 잠깐 잡고 있어도 다시 시도해 옮긴다', async () => {
    busy.times = 2
    await move({ mode: 'replace' })
    expect(Math.max(...busy.seen.values())).toBe(3)
    expect((await reopen()).entries.counts().all).toBe(2)
  })
  it('교체에 실패하면 기존 데이터를 제자리에 둔다', async () => {
    const paths = core.paths
    paths.writeCustom = () => { throw new Error('설정 파일을 쓸 수 없음') }
    await expect(move({ mode: 'replace' })).rejects.toThrow('설정 파일')
    expect(readFileSync(join(target(), 'encryption.dat'), 'utf8')).toBe('other')
    expect(readdirSync(target()).some((n) => /^(Replaced_|\.snotion-move)/.test(n))).toBe(false)
    const other = await Core.open(new DataPaths('', target()))
    expect(other.entries.list().map((e) => e.title)).toEqual(['저쪽 기록'])
    other.close()
  })
})

it('기본 폴더로 되돌리면 최신 데이터를 가져오고 설정 파일을 지운다', async () => {
  await move()
  await reopen()
  core.entries.create({ title: '옮긴 뒤 작성' })
  await expect(move({ picked: core.paths.defaultDir })).rejects.toThrow(EXISTING_DATA)
  await move({ picked: core.paths.defaultDir, mode: 'replace' })
  expect(existsSync(join(base, 'datapath.config'))).toBe(false)
  expect(existsSync(join(base, '.profile'))).toBe(true)
  const c = await reopen()
  expect(c.paths.isCustom).toBe(false)
  expect(c.entries.findByTitle('옮긴 뒤 작성')).not.toBeNull()
})
